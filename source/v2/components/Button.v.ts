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
import { Icon } from "../../components/Icon.v.js"
import { Theme } from "./Theme.js"
import { HostClick } from "./HostClick.js"

/**
 * View model of {@link Button}.
 *
 * - `icon` / `label` — optional; omitted means no icon or caption in the default UI.
 * - `action` — optional; runs after each click, once {@link clicked} has been bumped.
 * - `clicked` — observable; each click bumps an internal counter so subscribers re-run.
 */
export type ButtonModel = {
  icon?: string
  label?: string
  labelIsFormatted?: boolean
  action?(): void
  readonly clicked: boolean
}

/**
 * Default {@link ButtonModel}. Subclass it when a button needs extra click behavior.
 *
 * {@link click} is what the view calls: {@link notifyClicked}, then {@link action}.
 */
export class ButtonModelBase extends RxObject implements ButtonModel {
  icon: string | undefined
  label: string | undefined
  labelIsFormatted: boolean | undefined
  action: (() => void) | undefined
  private _clickCounter: number

  get clicked(): boolean {
    return this._clickCounter !== 0
  }

  constructor(props?: Partial<Pick<ButtonModel, "icon" | "label" | "action">>) {
    super()
    this.icon = props?.icon
    this.label = props?.label
    this.action = props?.action
    this._clickCounter = 0
  }

  /** Bumps the click counter so readers of {@link clicked} invalidate. */
  @transaction
  notifyClicked(): void {
    this._clickCounter++
  }

  /**
   * Primary click: publish {@link clicked}, then run {@link action}.
   * An override should call `super.click()` and should not add its own `@transaction`.
   */
  @transaction
  click(): void {
    this.notifyClicked()
    this.action?.()
  }
}

/** Creates a default {@link ButtonModelBase} (`icon` / `label` unset). */
export function composeButtonModel(
  props?: Partial<Pick<ButtonModel, "icon" | "label" | "action">>,
): ButtonModelBase {
  return new ButtonModelBase(props)
}

/**
 * Button with a native primary click (no PointerSensor, no right-click).
 *
 * The click handler only calls {@link ButtonModelBase.click}.
 * Extend via the usual verstak basis chain. Call `base()` from `body` to keep
 * the default UI and click. Custom models should extend {@link ButtonModelBase}.
 */
export function Button<M extends ButtonModelBase = ButtonModelBase>(
  declaration?: ReactiveTreeNodeDecl<El<HTMLElement, M>>,
): ReactiveTreeNode<El<HTMLElement, M>> {
  return Block<M>(derivative(declaration, buttonDeclaration<M>()))
}

/**
 * Declaration of {@link Button}, not bound to a host element.
 * For heirs that render on another tag or add their own layer under `declaration`.
 */
export function buttonDeclaration<M extends ButtonModelBase = ButtonModelBase>(
): ReactiveTreeNodeDecl<El<HTMLElement, M>> {
  return {
    mode: Mode.autonomous,
    preparation() {
      this.model ??= composeButtonModel() as unknown as M
    },
    body() {
      const m = this.model
      const theme = Theme.button
      this.useStylingPreset(theme.main)
      if (m.icon) {
        Icon(m.icon, {
          key: `icon:${m.icon}`,
          body(el, base) {
            base()
            this.useStylingPreset(theme.icon)
          },
        })
      }
      if (m.label) {
        Span({
          key: "label",
          body() {
            this.textIsFormatted = m.labelIsFormatted ?? false
            this.text = m.label
            this.useStylingPreset(theme.label)
          },
        })
      }
      HostClick(this.native, () => {
        this.model.click()
      })
    },
  }
}
