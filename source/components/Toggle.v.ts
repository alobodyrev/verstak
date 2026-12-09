// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import { ReactiveTreeNode, ReactiveTreeNodeDesc, Script, Mode, ScriptTask, args2desc } from "reactronic"
import { El } from "../core/El.js"
import { Element } from "../core/elements/Element.js"
import { OnClick } from "../core/dom-handlers/OnClick.js"
import { Theme } from "./Theme.js"
import { rxModel } from "./common/Utils.js"

/**
 * View model of {@link Toggle}.
 *
 * - `checked` — toggled on every click (default `false` from {@link composeToggleModel}).
 * - `color` — applied to the checked indicator when set; unchecked clears the color.
 * - `action` — optional; runs after flipping `checked` (for extended models).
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
 * Uses DOM {@link OnClick} (no PointerSensor).
 *
 * Each click always flips {@link ToggleModel.checked}, then calls `action?.()` if
 * present. Default UI uses a minimal ●/○ indicator (no Font Awesome dependency).
 *
 * Extend via `setup(el, base) { ...; base() }` — click is wired at the end of
 * library `setup`; skip `base()` to replace the default UI (and supply your own click).
 */
export function Toggle<M extends ToggleModel = ToggleModel, D = unknown>(
  setup: Script<El<HTMLElement, M, D>>,
  setupTask?: ScriptTask<El<HTMLElement, M, D>>,
  basis?: ReactiveTreeNodeDesc<El<HTMLElement, M, D>>): ReactiveTreeNode<El<HTMLElement, M, D>>

export function Toggle<M extends ToggleModel = ToggleModel, D = unknown>(
  key: string,
  setup: Script<El<HTMLElement, M, D>>,
  setupTask?: ScriptTask<El<HTMLElement, M, D>>,
  basis?: ReactiveTreeNodeDesc<El<HTMLElement, M, D>>): ReactiveTreeNode<El<HTMLElement, M, D>>

export function Toggle<M extends ToggleModel = ToggleModel, D = unknown>(
  mode: Mode,
  setup: Script<El<HTMLElement, M, D>>,
  setupTask?: ScriptTask<El<HTMLElement, M, D>>,
  basis?: ReactiveTreeNodeDesc<El<HTMLElement, M, D>>): ReactiveTreeNode<El<HTMLElement, M, D>>

export function Toggle<M extends ToggleModel = ToggleModel, D = unknown>(
  key: string,
  mode: Mode,
  setup: Script<El<HTMLElement, M, D>>,
  setupTask?: ScriptTask<El<HTMLElement, M, D>>,
  basis?: ReactiveTreeNodeDesc<El<HTMLElement, M, D>>): ReactiveTreeNode<El<HTMLElement, M, D>>

export function Toggle<M extends ToggleModel = ToggleModel, D = unknown>(
  description?: ReactiveTreeNodeDesc<El<HTMLElement, M, D>>,
  basis?: ReactiveTreeNodeDesc<El<HTMLElement, M, D>>): ReactiveTreeNode<El<HTMLElement, M, D>>

export function Toggle<M extends ToggleModel = ToggleModel, D = unknown>(
  p1?: Script<El<HTMLElement, M, D>> | string | Mode | ReactiveTreeNodeDesc<El<HTMLElement, M, D>>,
  p2?: Script<El<HTMLElement, M, D>> | ScriptTask<El<HTMLElement, M, D>> | Mode | ReactiveTreeNodeDesc<El<HTMLElement, M, D>>,
  p3?: Script<El<HTMLElement, M, D>> | ScriptTask<El<HTMLElement, M, D>> | ReactiveTreeNodeDesc<El<HTMLElement, M, D>>,
  p4?: ScriptTask<El<HTMLElement, M, D>> | ReactiveTreeNodeDesc<El<HTMLElement, M, D>>,
  p5?: ReactiveTreeNodeDesc<El<HTMLElement, M, D>>): ReactiveTreeNode<El<HTMLElement, M, D>> {
  //
  const description = args2desc(Toggle.name, p1, p2, p3, p4, p5)
  return (
    Element<M, D>(description, {
      creation() {
        this.model ??= composeToggleModel() as unknown as M
      },
      setup() {
        const m = this.model
        const theme = Theme.current
        const toggleTheme = theme.toggle
        this.useStylingPreset(toggleTheme.main)
        Element({
          key: "indicator",
          mode: Mode.primitive,
          setup(el, base) {
            base()
            this.textIsFormatted = false
            this.text = m.checked ? "●" : "○"
            this.useStylingPreset(toggleTheme.icon)
            this.style.color = m.checked && m.color !== undefined ? m.color : ""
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
        OnClick(() => {
          const model = this.model
          model.checked = !model.checked
          model.action?.()
        }, { key: "OnClick" })
      },
    })
  )
}
