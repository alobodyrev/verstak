// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import { ReactiveTreeNode, ReactiveTreeNodeDecl, Mode, RxObject, derivative } from "reactronic"
import { El } from "../../core/El.js"
import { Block } from "../../core/Elements.js"
import { OnClick } from "../dom-handlers/OnClick.js"
import { Icon } from "../../components/Icon.v.js"
import { Theme } from "../../components/Theme.js"

/**
 * View model of {@link Button}.
 *
 * - `icon` / `label` — optional; omitted means no icon or caption in the default UI.
 * - `action` — optional; runs after each click in addition to updating {@link clicked}.
 * - `clicked` — observable; each click bumps an internal counter so subscribers re-run.
 */
export type ButtonModel = {
  icon?: string
  label?: string
  action?(): void
  readonly clicked: boolean
}

/**
 * Default {@link ButtonModel} implementation used when the node has no model yet.
 * Prefer {@link composeButtonModel} or subclass this type when you need `clicked`.
 */
export class ButtonModelBase extends RxObject implements ButtonModel {
  icon: string | undefined
  label: string | undefined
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
  notifyClicked(): void {
    this._clickCounter++
  }
}

/** Creates a default {@link ButtonModelBase} (`icon` / `label` unset). */
export function composeButtonModel(
  props?: Partial<Pick<ButtonModel, "icon" | "label" | "action">>,
): ButtonModelBase {
  return new ButtonModelBase(props)
}

/**
 * Button with a native DOM click (no PointerSensor).
 *
 * Uses DOM {@link OnClick}. On each left-click the basis updates
 * {@link ButtonModel.clicked} (when the model is a {@link ButtonModelBase})
 * and then calls `action?.()`.
 *
 * Extend via the usual verstak basis chain. Call `base()` from `body` to keep
 * the default UI and click.
 */
export function Button<M extends ButtonModel = ButtonModel>(
  declaration?: ReactiveTreeNodeDecl<El<HTMLElement, M>>,
): ReactiveTreeNode<El<HTMLElement, M>> {
  return Block<M>(derivative(declaration, {
    mode: Mode.autonomous,
    preparation() {
      this.model ??= composeButtonModel() as unknown as M
    },
    body() {
      const m = this.model
      const theme = Theme.current.button
      this.useStylingPreset(theme.main)
      if (m.icon) {
        Icon(m.icon, {
          body(el, base) {
            base()
            this.useStylingPreset(theme.icon)
          },
        })
      }
      if (m.label) {
        Block({
          body(el, base) {
            base()
            this.textIsFormatted = false
            this.text = m.label
            this.useStylingPreset(theme.label)
          },
        })
      }
      OnClick(() => {
        const model = this.model
        if (model instanceof ButtonModelBase) {
          model.notifyClicked()
        }
        model.action?.()
      }, { key: "OnClick" })
    },
  }))
}
