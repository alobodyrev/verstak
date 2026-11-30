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

export type ButtonModel = {
  icon?: string
  label?: string
  /** Invoked on click inside a reactronic transaction. */
  action?(): void
}

// Button

/** Button with a local DOM `click` listener (no PointerSensor / OnClick). */
export function Button<D = unknown>(
  conf?: ConfOrScript<El<HTMLElement, ButtonModel, D>>): RtNode<El<HTMLElement, ButtonModel, D>> {
  return Element<ButtonModel, D>(inherit(conf, {
    caption: Button.name,
    creation() {
      this.model ??= rxModel({
        icon: "fa-solid fa-square",
        label: RtNode.current.key,
      })
      const el = this
      const scope = createDomListenerScope()
      setDomListenerScope(el, scope)
      on(el.native, "click", () => {
        runInTransaction(() => el.model.action?.())
      }, { signal: scope.signal })
    },
    destruction() {
      disposeDomListenerScope(this)
    },
    setup() {
      const m = this.model
      const theme = Theme.current.button
      this.useStylingPreset(theme.main)
      if (m.icon) {
        Icon(m.icon, {
          setup(el, base) {
            base()
            this.useStylingPreset(theme.icon)
          },
        })
      }
      if (m.label) {
        Element({
          mode: Mode.primitive,
          setup(el, base) {
            base()
            this.textIsFormatted = false
            this.text = m.label
            this.useStylingPreset(theme.label)
          },
        })
      }
    },
  }))
}
