// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import { ReactiveTreeNode, ReactiveTreeNodeDesc, Script, Mode, ScriptTask, Transaction, args2desc } from "reactronic"
import { El, H, V } from "../../core/El.js"
import { Element } from "../../core/elements/Element.js"
import { rowBreak } from "../../core/elements/Partition.js"
import { OnFocus } from "../../core/sensors/Handlers.js"
import { FocusModel } from "../../core/sensors/FocusSensor.js"
import { Icon } from "../../components/Icon.v.js"
import { Theme, InputStyling } from "../../components/Theme.js"
import { rxModel, ValuesOrRefs } from "../../components/common/Utils.js"
import { OnClick } from "../core/handlers/OnClick.js"

/**
 * View model of {@link Input}.
 *
 * Focus (`isEditMode`) stays on {@link FocusModel} / FocusSensor + {@link OnFocus}.
 * Base wires single {@link selected} on option click; {@link multiSelected} is for heirs.
 */
export type InputModel<T = string> = FocusModel & {
  icon?: string
  text: string
  options: Array<T>
  selected: T | undefined
  multiSelected: Set<T>
  position: number // scroll
  isMultiLineText: boolean
  isHotText: boolean
  inputStyle: string
}

type FieldListeners = {
  onKeyDown: (event: Event) => void
  onKeyUp: (event: Event) => void
}

type PopupListeners = {
  onScroll: (event: Event) => void
}

const fieldListenersByNative = new WeakMap<HTMLElement, FieldListeners>()
const popupListenersByNative = new WeakMap<HTMLElement, PopupListeners>()

/** Creates a default {@link InputModel}. */
export function composeInputModel<T>(props?: Partial<ValuesOrRefs<InputModel<T>>>): InputModel<T> {
  return rxModel({
    icon: props?.icon,
    text: props?.text ?? "",
    options: props?.options ?? [],
    selected: props?.selected,
    multiSelected: props?.multiSelected ?? new Set<T>(),
    position: props?.position ?? 0,
    isMultiLineText: props?.isMultiLineText ?? false,
    isEditMode: props?.isEditMode ?? false,
    isHotText: props?.isHotText ?? false,
    inputStyle: props?.inputStyle ?? "",
  })
}

/**
 * Text field with DOM keyboard/scroll handling and FocusSensor for edit mode.
 *
 * Import from `verstak/dom-listeners`. The classic `verstak` Input is unchanged.
 *
 * - Field: native `keydown` / `keyup` write `text` inside `Transaction.run`
 *   (apply-key uses `event.key`, not KeyboardSensor).
 * - Popup: native `scroll` updates `position`; option click sets `selected`.
 * - Focus: `dataForSensor.focus` + {@link OnFocus} (FocusSensor remains the owner).
 *
 * Extend via `setup(el, base) { ...; base() }` like other `verstak/dom-listeners`
 * factories; do not attach a second key/scroll listener on the same hosts.
 */
export function Input<M extends InputModel = InputModel, D = unknown>(
  setup: Script<El<HTMLElement, M, D>>,
  setupTask?: ScriptTask<El<HTMLElement, M, D>>,
  basis?: ReactiveTreeNodeDesc<El<HTMLElement, M, D>>): ReactiveTreeNode<El<HTMLElement, M, D>>

export function Input<M extends InputModel = InputModel, D = unknown>(
  key: string,
  setup: Script<El<HTMLElement, M, D>>,
  setupTask?: ScriptTask<El<HTMLElement, M, D>>,
  basis?: ReactiveTreeNodeDesc<El<HTMLElement, M, D>>): ReactiveTreeNode<El<HTMLElement, M, D>>

export function Input<M extends InputModel = InputModel, D = unknown>(
  mode: Mode,
  setup: Script<El<HTMLElement, M, D>>,
  setupTask?: ScriptTask<El<HTMLElement, M, D>>,
  basis?: ReactiveTreeNodeDesc<El<HTMLElement, M, D>>): ReactiveTreeNode<El<HTMLElement, M, D>>

export function Input<M extends InputModel = InputModel, D = unknown>(
  key: string,
  mode: Mode,
  setup: Script<El<HTMLElement, M, D>>,
  setupTask?: ScriptTask<El<HTMLElement, M, D>>,
  basis?: ReactiveTreeNodeDesc<El<HTMLElement, M, D>>): ReactiveTreeNode<El<HTMLElement, M, D>>

export function Input<M extends InputModel = InputModel, D = unknown>(
  description?: ReactiveTreeNodeDesc<El<HTMLElement, M, D>>,
  basis?: ReactiveTreeNodeDesc<El<HTMLElement, M, D>>): ReactiveTreeNode<El<HTMLElement, M, D>>

export function Input<M extends InputModel = InputModel, D = unknown>(
  p1?: Script<El<HTMLElement, M, D>> | string | Mode | ReactiveTreeNodeDesc<El<HTMLElement, M, D>>,
  p2?: Script<El<HTMLElement, M, D>> | ScriptTask<El<HTMLElement, M, D>> | Mode | ReactiveTreeNodeDesc<El<HTMLElement, M, D>>,
  p3?: Script<El<HTMLElement, M, D>> | ScriptTask<El<HTMLElement, M, D>> | ReactiveTreeNodeDesc<El<HTMLElement, M, D>>,
  p4?: ScriptTask<El<HTMLElement, M, D>> | ReactiveTreeNodeDesc<El<HTMLElement, M, D>>,
  p5?: ReactiveTreeNodeDesc<El<HTMLElement, M, D>>): ReactiveTreeNode<El<HTMLElement, M, D>> {
  //
  const description = args2desc(Input.name, p1, p2, p3, p4, p5)
  return (
    Element<M, D>(description, {
      creation() {
        this.model ??= composeInputModel() as unknown as M
        this.native.dataForSensor.focus = this.model
      },
      setup() {
        const m = this.model
        const theme = Theme.current.input
        this.useStylingPreset(theme.main)
        if (m.icon) {
          Icon(m.icon, {
            setup(el, base) {
              base()
              this.useStylingPreset(theme.icon)
            },
          })
        }
        InputField(m, theme)
        InputPopup(m, theme)
      },
    })
  )
}

function InputField(model: InputModel, styling: InputStyling): ReactiveTreeNode<El<HTMLElement>> {
  return (
    Element({
      key: InputField.name,
      mode: Mode.primitive,
      creation(el, base) {
        const e = this.native
        this.useStylingPreset(styling.field)
        this.selfAlignmentHorizontal = H.stretch
        this.selfAlignmentVertical = V.stretch
        this.textIsEditable = true
        this.style.cursor = "text"
        if (model.inputStyle) {
          this.useStylingPreset(model.inputStyle)
        }
        e.tabIndex = 0
        e.dataForSensor.focus = model
        const onKeyDown = (event: Event): void => {
          handleFieldKey(model, e, event as KeyboardEvent, "down")
        }
        const onKeyUp = (event: Event): void => {
          handleFieldKey(model, e, event as KeyboardEvent, "up")
        }
        e.addEventListener("keydown", onKeyDown)
        e.addEventListener("keyup", onKeyUp)
        fieldListenersByNative.set(e, { onKeyDown, onKeyUp })
        base()
      },
      setup() {
        const e = this.native
        if (!model.isEditMode) {
          this.text = model.text
        }
        OnFocus(e, model)
      },
      destruction(el, base) {
        const e = this.native
        const bag = fieldListenersByNative.get(e)
        if (bag !== undefined) {
          e.removeEventListener("keydown", bag.onKeyDown)
          e.removeEventListener("keyup", bag.onKeyUp)
          fieldListenersByNative.delete(e)
        }
        base()
      },
    })
  )
}

function InputPopup(model: InputModel, styling: InputStyling): ReactiveTreeNode<El<HTMLElement>> {
  return (
    Element({
      key: InputPopup.name,
      mode: Mode.primitive,
      creation(el, base) {
        const e = this.native
        this.useStylingPreset(styling.popup)
        // Prefer auto sizing over the shared theme's fixed product height.
        this.style.overflow = "auto"
        this.style.height = "auto"
        this.style.maxHeight = "12rem"
        const onScroll = (): void => {
          Transaction.run(null, () => {
            model.position = e.scrollTop
          })
        }
        e.addEventListener("scroll", onScroll)
        popupListenersByNative.set(e, { onScroll })
        base()
      },
      setup() {
        const visible = this.overlayVisible = model.isEditMode
        if (visible) {
          const options = model.options
          for (const x of options) {
            rowBreak()
            const optionKey = String(x)
            Element({
              key: optionKey,
              mode: Mode.primitive,
              creation() {
                this.text = optionKey
                this.contentWrapping = false
                OnClick(() => {
                  model.selected = x
                }, { key: "select" })
              },
            })
          }
        }
      },
      destruction(el, base) {
        const e = this.native
        const bag = popupListenersByNative.get(e)
        if (bag !== undefined) {
          e.removeEventListener("scroll", bag.onScroll)
          popupListenersByNative.delete(e)
        }
        base()
      },
    })
  )
}

function handleFieldKey(
  model: InputModel,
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
  Transaction.run(null, () => {
    if (isApplyKeyEvent(model, event)) {
      selectAllAndPreventDefault(e, event)
      model.text = e.innerText
    }
    else if (model.isHotText) {
      model.text = e.innerText
    }
  })
}

function isApplyKeyEvent(m: InputModel, event: KeyboardEvent): boolean {
  return event.key === "Enter" && (
    !m.isMultiLineText || event.ctrlKey || event.shiftKey || event.metaKey)
}

function selectAllAndPreventDefault(e: HTMLElement, event: KeyboardEvent): void {
  const range = document.createRange()
  range.selectNodeContents(e)
  const sel = window.getSelection()
  sel?.removeAllRanges()
  sel?.addRange(range)
  event.preventDefault()
}
