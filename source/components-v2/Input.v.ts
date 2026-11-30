// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2022-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import { inherit, Mode, ConfOrScript, RtNode } from "reactronic"
import { Element, rowBreak } from "../core/elements/api.js"
import { El, H, V } from "../core/El.js"
import { FocusModel } from "../core/sensors/FocusSensor.js"
import { OnFocus } from "../core/sensors/Handlers.js"
import { rxModel, ValuesOrRefs } from "../components/common/Utils.js"
import { Theme, InputStyling } from "../components/Theme.js"
import { Icon } from "./Icon.v.js"
import { createDomListenerScope, disposeDomListenerScope, on, runInTransaction, setDomListenerScope } from "./common/DomListeners.js"

export type { FocusModel }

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

// Input

/**
 * Text input. Focus stays on the global FocusSensor (`dataForSensor.focus` + OnFocus);
 * keydown/keyup and popup scroll use local DOM listeners.
 */
export function Input<D = unknown>(
  conf?: ConfOrScript<El<HTMLElement, InputModel, D>>): RtNode<El<HTMLElement, InputModel, D>> {
  return Element<InputModel, D>(inherit(conf, {
    caption: Input.name,
    creation() {
      this.model ??= composeInputModel()
      this.native.dataForSensor.focus = this.model
    },
    setup() {
      const m = this.model
      const theme = Theme.current.input
      this.useStylingPreset(theme.main)
      if (m.icon)
        Icon(m.icon, {
          setup(el, base) {
            base()
            this.useStylingPreset(theme.icon)
          },
        })
      InputField(m, theme)
      InputPopup(m, theme)
    },
  }))
}

/** Builds a reactive {@link InputModel}, optionally seeded from `props`. */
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

function InputField(model: InputModel, styling: InputStyling) {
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
        e.tabIndex = 0
        e.dataForSensor.focus = model
        const scope = createDomListenerScope()
        setDomListenerScope(this, scope)
        on(e, "keydown", (event: KeyboardEvent) => {
          if (isApplyKey(model, event)) {
            selectAll(e)
            event.preventDefault()
          }
        }, { signal: scope.signal })
        on(e, "keyup", (event: KeyboardEvent) => {
          if (isApplyKey(model, event)) {
            selectAll(e)
            event.preventDefault()
            runInTransaction(() => { model.text = e.innerText })
          }
          else if (model.isHotText) {
            runInTransaction(() => { model.text = e.innerText })
          }
        }, { signal: scope.signal })
        base()
      },
      destruction() {
        disposeDomListenerScope(this)
      },
      setup() {
        const e = this.native
        if (!model.isEditMode)
          this.text = model.text
        OnFocus(e, model)
      },
    })
  )
}

function InputPopup(model: InputModel, styling: InputStyling) {
  return (
    Element({
      key: InputPopup.name,
      mode: Mode.primitive,
      creation() {
        const el = this
        const scope = createDomListenerScope()
        setDomListenerScope(el, scope)
        on(el.native, "scroll", () => {
          runInTransaction(() => {
            model.position = el.native.scrollTop
          })
        }, { signal: scope.signal, capture: true, passive: true })
      },
      destruction() {
        disposeDomListenerScope(this)
      },
      setup() {
        this.useStylingPreset(styling.popup)
        const visible = this.overlayVisible = model.isEditMode
        if (visible) {
          const options = model.options
          if (options.length > 0) {
            for (const x of model.options) {
              rowBreak()
              Element({
                key: x,
                mode: Mode.primitive,
                creation() {
                  this.text = x
                  this.contentWrapping = false
                },
              })
            }
          }
          else
            Element({
              key: "(nothing)",
              mode: Mode.primitive,
              setup() {
                this.text = "(nothing)"
              },
            })
        }
      },
    })
  )
}

function isApplyKey(m: InputModel, event: KeyboardEvent): boolean {
  return event.key === "Enter" && (
    !m.isMultiLineText || event.ctrlKey || event.shiftKey || event.metaKey)
}

function selectAll(e: HTMLElement): void {
  const range = document.createRange()
  range.selectNodeContents(e)
  const sel = window.getSelection()
  sel?.removeAllRanges()
  sel?.addRange(range)
}
