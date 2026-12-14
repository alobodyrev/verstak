// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import { ReactiveTreeNode, ReactiveTreeNodeDecl, Mode, RxObject, derivative, transaction } from "reactronic"
import { El, Horizontal, Vertical } from "../../core/El.js"
import { Block, rowBreak } from "../../core/Elements.js"
import { Input as HtmlInput, Section } from "../../html/HtmlElements.js"
import { OnFocus } from "../../core/sensors/Handlers.js"
import type { FocusModel } from "../../core/sensors/FocusSensor.js"
import { OnClick } from "../dom-handlers/OnClick.js"
import { OnKeyDown, OnKeyUp } from "../dom-handlers/OnKey.js"
import { OnScroll } from "../dom-handlers/OnScroll.js"
import { Icon } from "../../components/Icon.v.js"
import { Theme, type InputStyling } from "./Theme.js"

/**
 * View model of {@link Input}.
 *
 * Focus (`isEditMode`) stays on {@link FocusModel} / FocusSensor + {@link OnFocus}.
 * Callbacks `onFocusIn` / `onFocusOut` stay on the shared {@link FocusModel}, not here.
 * {@link InputModelBase.select} writes {@link selected}; {@link multiSelected} is for heirs.
 */
export type InputModel<T = string> =
  Pick<FocusModel, "isEditMode"> & {
    icon?: string
    text: string
    options: Array<T>
    selected: T | undefined
    multiSelected: Set<T>
    position: number
    isMultiLineText: boolean
    isHotText: boolean
    inputStyle: string
  }

/**
 * Default {@link InputModel}. Subclass it when a field needs extra edit behavior.
 *
 * {@link applyText} writes {@link text}. {@link select} writes {@link selected}.
 * An override should call `super` and should not add its own `@transaction`.
 */
export class InputModelBase<T = string> extends RxObject implements InputModel<T> {
  icon: string | undefined
  text: string
  options: Array<T>
  selected: T | undefined
  multiSelected: Set<T>
  position: number
  isMultiLineText: boolean
  isEditMode: boolean
  isHotText: boolean
  inputStyle: string

  constructor(props?: Partial<InputModel<T>>) {
    super()
    this.icon = props?.icon
    this.text = props?.text ?? ""
    this.options = props?.options ?? []
    this.selected = props?.selected
    this.multiSelected = props?.multiSelected ?? new Set<T>()
    this.position = props?.position ?? 0
    this.isMultiLineText = props?.isMultiLineText ?? false
    this.isEditMode = props?.isEditMode ?? false
    this.isHotText = props?.isHotText ?? false
    this.inputStyle = props?.inputStyle ?? ""
  }

  /** Commits field text (Enter, or every key when {@link isHotText}). */
  @transaction
  applyText(text: string): void {
    this.text = text
  }

  /** Selects one popup option. Heirs that need a multi-set should override this. */
  @transaction
  select(option: T): void {
    this.selected = option
  }
}

/** Creates a default {@link InputModelBase}. */
export function composeInputModel<T = string>(
  props?: Partial<InputModel<T>>,
): InputModelBase<T> {
  return new InputModelBase(props)
}

/** Resolves a reactive {@link InputModelBase} from an element that may hold adapted props. */
export type InputModelResolver<
  P,
  M extends InputModelBase = InputModelBase,
> = (element: El<HTMLElement, P>) => M

/**
 * Native HTML input presentation for heirs that keep a real {@link HTMLInputElement}.
 * Does not apply {@link Theme.input} styling; focus comes from {@link resolveFocus}.
 */
export interface NativeInputOptions<
  M extends InputModelBase = InputModelBase,
> {
  native: true
  inputBuilder?: ReactiveTreeNodeDecl<El<HTMLInputElement>>
  resolveFocus: (model: M) => FocusModel | undefined
  renderBefore?: (model: M) => void
  renderAfter?: (model: M) => void
  configureField?: (
    element: El<HTMLInputElement>,
    model: M,
  ) => void
}

/**
 * Text field with DOM keyboard/scroll handling and FocusSensor for edit mode.
 *
 * Uses DOM {@link OnKeyDown} / {@link OnKeyUp} / {@link OnClick} / {@link OnScroll}.
 * Keyboard listeners live for the field element lifetime, not only while focused.
 * Extend via the usual verstak basis chain. Call `base()` from `body` to keep
 * the default UI. Custom models should extend {@link InputModelBase}.
 * Importing this module does not switch the active sensor implementation.
 *
 * Pass {@link NativeInputOptions} + {@link resolveModel} for a native
 * {@link HTMLInputElement} under a {@link Section} container (no Theme.input / popup).
 */
export function Input<T = string, M extends InputModelBase<T> = InputModelBase<T>>(
  declaration?: ReactiveTreeNodeDecl<El<HTMLElement, M>>,
): ReactiveTreeNode<El<HTMLElement, M>>
export function Input<P, M extends InputModelBase>(
  declaration: ReactiveTreeNodeDecl<El<HTMLElement, P>>,
  options: NativeInputOptions<M>,
  resolveModel: InputModelResolver<P, M>,
): ReactiveTreeNode<El<HTMLElement, P>>
export function Input<P, M extends InputModelBase = InputModelBase>(
  declaration?: ReactiveTreeNodeDecl<El<HTMLElement, P>>,
  options?: NativeInputOptions<M>,
  resolveModel?: InputModelResolver<P, M>,
): ReactiveTreeNode<El<HTMLElement, P>> {
  if (options?.native === true) {
    return Section<P>(appendBasis(declaration, {
      mode: Mode.autonomous,
      body() {
        const m = resolveInputModel(this, resolveModel)
        options.renderBefore?.(m)
        InputField(m, Theme.input, options)
        options.renderAfter?.(m)
      },
    }))
  }
  return Block<P>(appendBasis(declaration, {
    mode: Mode.autonomous,
    preparation() {
      this.model ??= composeInputModel() as P
      this.native.dataForSensor.focus = this.model
    },
    body() {
      const m = resolveInputModel(this, resolveModel) as InputModelBase
      const theme = Theme.input
      this.useStylingPreset(theme.main)
      if (m.icon) {
        Icon(m.icon, {
          key: "icon",
          body(el, base) {
            base()
            this.useStylingPreset(theme.icon)
          },
        })
      }
      InputField(m, theme)
      InputPopup(m, theme)
    },
  }))
}

function InputField<T>(
  model: InputModelBase<T>,
  styling: InputStyling,
): ReactiveTreeNode<El<HTMLElement>>
function InputField<M extends InputModelBase>(
  model: M,
  styling: InputStyling,
  options: NativeInputOptions<M>,
): ReactiveTreeNode<El<HTMLInputElement>>
function InputField<M extends InputModelBase>(
  model: M,
  styling: InputStyling,
  options?: NativeInputOptions<M>,
): ReactiveTreeNode<El<HTMLElement>> | ReactiveTreeNode<El<HTMLInputElement>> {
  if (options !== undefined) {
    return HtmlInput(derivative(options.inputBuilder, {
      key: InputField.name,
      body(el, base) {
        const e = el.native
        const focus = options.resolveFocus(model)
        e.dataForSensor.focus = focus
        if (focus !== undefined) {
          OnFocus(e, focus, undefined, "InputFocus")
        }
        options.configureField?.(el, model)
        base()
      },
    }))
  }
  return Block({
    key: InputField.name,
    preparation() {
      this.useStylingPreset(styling.field)
      this.horizontally = Horizontal.stretch
      this.vertically = Vertical.stretch
      this.textIsEditable = true
      if (model.inputStyle) {
        this.useStylingPreset(model.inputStyle)
      }
      this.native.tabIndex = 0
    },
    body() {
      const e = this.native
      const focus = model
      e.dataForSensor.focus = focus
      if (!model.isEditMode) {
        this.text = model.text
      }
      OnKeyDown((event) => {
        handleFieldKey(model, e, event, "down")
      }, { key: "field-keydown", nativeTarget: e })
      OnKeyUp((event) => {
        handleFieldKey(model, e, event, "up")
      }, { key: "field-keyup", nativeTarget: e })
      OnFocus(e, focus, undefined, "InputFocus")
    },
  })
}

function InputPopup<T>(
  model: InputModelBase<T>,
  styling: InputStyling,
): ReactiveTreeNode<El<HTMLElement>> {
  return Block({
    key: InputPopup.name,
    preparation() {
      this.useStylingPreset(styling.popup)
      this.style.overflow = "auto"
      this.style.height = "auto"
      this.style.maxHeight = "12rem"
    },
    body() {
      const e = this.native
      OnScroll(() => {
        model.position = e.scrollTop
      }, { key: "popup-scroll", nativeTarget: e })
      const visible = this.overlayVisible = model.isEditMode
      if (visible) {
        for (const x of model.options) {
          rowBreak()
          const optionKey = String(x)
          Block({
            key: optionKey,
            preparation() {
              this.text = optionKey
              this.contentWrapping = false
            },
            body() {
              OnClick(() => {
                model.select(x)
              }, { key: "select", nativeTarget: this.native })
            },
          })
        }
      }
    },
  })
}

/**
 * Like {@link derivative}, but appends `basis` under an existing basis chain
 * so nested `derivative(outer, middle)` + `Input(...)` keeps the middle layer.
 */
function appendBasis<E>(
  declaration: ReactiveTreeNodeDecl<E> | undefined,
  basis: ReactiveTreeNodeDecl<E>,
): ReactiveTreeNodeDecl<E> {
  if (declaration === undefined) {
    return basis
  }
  let tail: ReactiveTreeNodeDecl<E> = declaration
  while (tail.basis !== undefined) {
    tail = tail.basis
  }
  tail.basis = basis
  return declaration
}

function resolveInputModel<P, M extends InputModelBase>(
  element: El<HTMLElement, P>,
  resolveModel: InputModelResolver<P, M> | undefined,
): M {
  if (resolveModel !== undefined) {
    return resolveModel(element)
  }
  return element.model as unknown as M
}

function handleFieldKey<T>(
  model: InputModelBase<T>,
  e: HTMLElement,
  event: KeyboardEvent,
  phase: "down" | "up",
): void {
  if (phase === "down") {
    if (isApplyKeyEvent(model, event)) {
      selectAllAndPreventDefault(e, event)
    }
    return
  }
  if (isApplyKeyEvent(model, event)) {
    selectAllAndPreventDefault(e, event)
    model.applyText(e.innerText)
  }
  else if (model.isHotText) {
    model.applyText(e.innerText)
  }
}

function isApplyKeyEvent(model: { isMultiLineText: boolean }, event: KeyboardEvent): boolean {
  return event.key === "Enter" && (
    !model.isMultiLineText || event.ctrlKey || event.shiftKey || event.metaKey)
}

function selectAllAndPreventDefault(e: HTMLElement, event: KeyboardEvent): void {
  const range = document.createRange()
  range.selectNodeContents(e)
  const sel = window.getSelection()
  sel?.removeAllRanges()
  sel?.addRange(range)
  event.preventDefault()
}
