// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2022-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import { inherit, Mode, RtNode, ConfOrScript } from "reactronic"
import { Element } from "../core/elements/api.js"
import { El } from "../core/El.js"
import { rxModel } from "../components/common/Utils.js"
import { Theme } from "../components/Theme.js"
import { Icon } from "./Icon.v.js"
import { createDomListenerScope, disposeDomListenerScope, on, runInTransaction, setDomListenerScope } from "./common/DomListeners.js"

export type ToggleModel = {
  label?: string
  checked?: boolean
  color?: string
}

// Toggle

/** Toggle with a local DOM `click` listener (no PointerSensor / OnClick). */
export function Toggle<D = unknown>(
  conf?: ConfOrScript<El<HTMLElement, ToggleModel, D>>): RtNode<El<HTMLElement, ToggleModel, D>> {
  return Element<ToggleModel, D>(inherit(conf, {
    caption: Toggle.name,
    creation() {
      // model is either taken from parameter or created internally
      this.model ??= rxModel({
        label: RtNode.current.key,
        checked: true,
        color: "green" })
      const el = this
      const scope = createDomListenerScope()
      setDomListenerScope(el, scope)
      on(el.native, "click", () => {
        runInTransaction(() => {
          el.model.checked = !el.model.checked
        })
      }, { signal: scope.signal })
    },
    destruction() {
      disposeDomListenerScope(this)
    },
    setup() {
      const m = this.model
      const theme = Theme.current
      const toggleTheme = theme.toggle
      this.useStylingPreset(toggleTheme.main)
      Icon(`fa-solid fa-toggle-${m.checked ? "on" : "off"}`, {
        setup(el, base) {
          base()
          this.useStylingPreset(toggleTheme.icon)
          this.style.color = m.checked ? (theme.positiveColor ?? "") : "" // subscribe to ToggleModel.checked
        },
      })
      if (m.label) {
        Element({
          mode: Mode.primitive,
          setup(el, base) {
            base()
            this.text = m.label
            this.useStylingPreset(toggleTheme.label)
          },
        })
      }
    },
  }))
}
