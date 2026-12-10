// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import { ReactiveTreeNode, ReactiveTreeNodeDecl, Mode, Transaction, derivative } from "reactronic"
import { El, Horizontal, Vertical } from "../../core/El.js"
import { Block, rowBreak } from "../../core/Elements.js"
import { OnFocus } from "../../core/sensors/Handlers.js"
import { FocusModel } from "../../core/sensors/FocusSensor.js"
import { OnClick } from "../dom-handlers/OnClick.js"
import { OnScroll } from "../dom-handlers/OnScroll.js"
import { Icon } from "../../components/Icon.v.js"
import { Theme, InputStyling } from "../../components/Theme.js"
import { rxModel, ValuesOrRefs } from "../../components/common/Utils.js"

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
  position: number
  isMultiLineText: boolean
  isHotText: boolean
  inputStyle: string
}

type FieldListeners = {
  onKeyDown: (event: Event) => void
  onKeyUp: (event: Event) => void
}

const fieldListenersByNative = new WeakMap<HTMLElement, FieldListeners>()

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
 * Uses DOM {@link OnClick} / {@link OnScroll} for chrome actions.
 * Field `keydown` / `keyup` write `text` inside `Transaction.run`.
 * Importing this module does not switch the active sensor implementation.
 */
export function Input<M extends InputModel = InputModel>(
  declaration?: ReactiveTreeNodeDecl<El<HTMLElement, M>>,
): ReactiveTreeNode<El<HTMLElement, M>> {
  return Block<M>(derivative(declaration, {
    mode: Mode.autonomous,
    preparation() {
      this.model ??= composeInputModel() as unknown as M
      this.native.dataForSensor.focus = this.model
    },
    body() {
      const m = this.model
      const theme = Theme.current.input
      this.useStylingPreset(theme.main)
      if (m.icon) {
        Icon(m.icon, {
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

function InputField(model: InputModel, styling: InputStyling): ReactiveTreeNode<El<HTMLElement>> {
  return Block({
    key: InputField.name,
    preparation(el, base) {
      const e = this.native
      this.useStylingPreset(styling.field)
      this.horizontally = Horizontal.stretch
      this.vertically = Vertical.stretch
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
    body() {
      const e = this.native
      if (!model.isEditMode) {
        this.text = model.text
      }
      OnFocus(e, model)
    },
    finalization() {
      const e = this.native
      const bag = fieldListenersByNative.get(e)
      if (bag !== undefined) {
        e.removeEventListener("keydown", bag.onKeyDown)
        e.removeEventListener("keyup", bag.onKeyUp)
        fieldListenersByNative.delete(e)
      }
    },
  })
}

function InputPopup(model: InputModel, styling: InputStyling): ReactiveTreeNode<El<HTMLElement>> {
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
                model.selected = x
              }, { key: "select" })
            },
          })
        }
      }
    },
  })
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
