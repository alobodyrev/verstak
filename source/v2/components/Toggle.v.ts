// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import { ReactiveTreeNode, ReactiveTreeNodeDecl, Mode, RxObject, derivative, transaction } from "reactronic"
import { El } from "../../core/El.js"
import { Block } from "../../core/Elements.js"
import { Span } from "../../html/HtmlElements.js"
import { Theme } from "./Theme.js"
import { HostClick } from "./HostClick.js"

/**
 * View model of {@link Toggle} and the checkbox preset.
 *
 * - `checked` — flipped on every click; subscribers watch this field (no click counter).
 * - `color` — applied to the checked indicator when set; unchecked clears the color.
 * - `action` — optional; runs after `checked` flips.
 */
export type ToggleModel = {
  label?: string
  checked: boolean
  color?: string
  action?(): void
}

/**
 * Default {@link ToggleModel}. Subclass it when a toggle needs extra click behavior.
 *
 * {@link toggle} is what the view calls: flip {@link checked}, then run {@link action}.
 */
export class ToggleModelBase extends RxObject implements ToggleModel {
  label: string | undefined
  checked: boolean
  color: string | undefined
  action: (() => void) | undefined

  constructor(props?: Partial<ToggleModel>) {
    super()
    this.label = props?.label
    this.checked = props?.checked ?? false
    this.color = props?.color
    this.action = props?.action
  }

  /**
   * Primary click: flip {@link checked}, then run {@link action}.
   * An override should call `super.toggle()` and should not add its own `@transaction`.
   */
  @transaction
  toggle(): void {
    this.checked = !this.checked
    this.action?.()
  }
}

/** Creates a default {@link ToggleModelBase} (`checked: false`, no baked-in color). */
export function composeToggleModel(
  props?: Partial<ToggleModel>,
): ToggleModelBase {
  return new ToggleModelBase(props)
}

/**
 * Shared chrome for boolean controls. `glyph` is the only visual difference
 * between {@link Toggle} and checkbox.
 */
export function checkedControl<M extends ToggleModelBase = ToggleModelBase>(
  glyph: (model: ToggleModelBase) => string,
  declaration?: ReactiveTreeNodeDecl<El<HTMLElement, M>>,
): ReactiveTreeNode<El<HTMLElement, M>> {
  return Block<M>(derivative(declaration, {
    mode: Mode.autonomous,
    preparation() {
      this.model ??= composeToggleModel() as unknown as M
    },
    body() {
      const m = this.model
      const toggleTheme = Theme.toggle
      this.useStylingPreset(toggleTheme.main)
      Span({
        key: "indicator",
        body() {
          this.textIsFormatted = false
          this.text = glyph(m)
          this.useStylingPreset(toggleTheme.icon)
          this.style.color = m.checked && m.color !== undefined ? m.color : ""
        },
      })
      if (m.label) {
        Span({
          key: "label",
          body() {
            this.textIsFormatted = false
            this.text = m.label
            this.useStylingPreset(toggleTheme.label)
          },
        })
      }
      HostClick(this.native, () => {
        this.model.toggle()
      })
    },
  }))
}

/**
 * Toggle with a native primary click (no PointerSensor, no right-click).
 *
 * The click handler only calls {@link ToggleModelBase.toggle}.
 * Default indicator is ● / ○. Call `base()` from `body` to keep it.
 * Custom models should extend {@link ToggleModelBase}.
 */
export function Toggle<M extends ToggleModelBase = ToggleModelBase>(
  declaration?: ReactiveTreeNodeDecl<El<HTMLElement, M>>,
): ReactiveTreeNode<El<HTMLElement, M>> {
  return checkedControl(toggleGlyph, declaration)
}

function toggleGlyph(model: ToggleModelBase): string {
  return model.checked ? "●" : "○"
}
