// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import { ReactiveTreeNode, ReactiveTreeNodeDecl, Mode, derivative } from "reactronic"
import { El } from "../../core/El.js"
import { Block } from "../../core/Elements.js"
import { OnClick } from "../dom-handlers/OnClick.js"
import { Theme } from "../../components/Theme.js"
import { rxModel } from "../../components/common/Utils.js"

/**
 * View model of {@link Toggle}.
 *
 * - `checked` — toggled on every click (default `false` from {@link composeToggleModel}).
 * - `color` — applied to the checked indicator when set; unchecked clears the color.
 * - `action` — optional; runs after flipping `checked`.
 */
export type ToggleModel = {
  label?: string
  checked: boolean
  color?: string
  action?(): void
}

/** Creates a default {@link ToggleModel} (`checked: false`, no baked-in color). */
export function composeToggleModel(
  props?: Partial<ToggleModel>,
): ToggleModel {
  return rxModel({
    label: props?.label,
    checked: props?.checked ?? false,
    color: props?.color,
    action: props?.action,
  })
}

/**
 * Toggle with a native DOM click (no PointerSensor).
 *
 * Each click flips {@link ToggleModel.checked}, then calls `action?.()` if present.
 * Default UI uses a minimal ●/○ indicator.
 */
export function Toggle<M extends ToggleModel = ToggleModel>(
  declaration?: ReactiveTreeNodeDecl<El<HTMLElement, M>>,
): ReactiveTreeNode<El<HTMLElement, M>> {
  return Block<M>(derivative(declaration, {
    mode: Mode.autonomous,
    preparation() {
      this.model ??= composeToggleModel() as unknown as M
    },
    body() {
      const m = this.model
      const theme = Theme.current
      const toggleTheme = theme.toggle
      this.useStylingPreset(toggleTheme.main)
      Block({
        key: "indicator",
        body(el, base) {
          base()
          this.textIsFormatted = false
          this.text = m.checked ? "●" : "○"
          this.useStylingPreset(toggleTheme.icon)
          this.style.color = m.checked && m.color !== undefined ? m.color : ""
        },
      })
      if (m.label) {
        Block({
          body(el, base) {
            base()
            this.text = m.label
            this.useStylingPreset(toggleTheme.label)
          },
        })
      }
      OnClick(() => {
        const model = this.model
        model.checked = !model.checked
        model.action?.()
      }, { key: "OnClick" })
    },
  }))
}
