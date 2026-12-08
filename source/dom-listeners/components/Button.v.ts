// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import { ReactiveTreeNode, ReactiveTreeNodeDesc, Script, Mode, ScriptTask, RxObject, args2desc } from "reactronic"
import { El } from "../../core/El.js"
import { Element } from "../../core/elements/Element.js"
import { Icon } from "../../components/Icon.v.js"
import { Theme } from "../../components/Theme.js"
import { OnClick } from "../core/handlers/OnClick.js"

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
 * Import from `verstak/dom-listeners`. The classic `verstak` Button is unchanged.
 *
 * On each left-click the basis always updates {@link ButtonModel.clicked} (when the
 * model is a {@link ButtonModelBase}) and then calls `action?.()`. Do not pass
 * `action` alone into {@link OnClick}: without an action there would be no listener
 * and `clicked` would never change.
 *
 * Extend via the usual verstak basis chain — listeners stay in library
 * `creation`; override or wrap `setup` and call `base()` to keep the default UI,
 * or skip `base()` in `setup` to replace visuals without losing the click:
 *
 * ```ts
 * Button<AppButtonModel>({
 *   setup(el, base) {
 *     el.model.label = "Save"
 *     el.model.action = () => { ... }
 *     base()
 *   },
 * })
 * ```
 */
export function Button<M extends ButtonModel = ButtonModel, D = unknown>(
  setup: Script<El<HTMLElement, M, D>>,
  setupTask?: ScriptTask<El<HTMLElement, M, D>>,
  basis?: ReactiveTreeNodeDesc<El<HTMLElement, M, D>>): ReactiveTreeNode<El<HTMLElement, M, D>>

export function Button<M extends ButtonModel = ButtonModel, D = unknown>(
  key: string,
  setup: Script<El<HTMLElement, M, D>>,
  setupTask?: ScriptTask<El<HTMLElement, M, D>>,
  basis?: ReactiveTreeNodeDesc<El<HTMLElement, M, D>>): ReactiveTreeNode<El<HTMLElement, M, D>>

export function Button<M extends ButtonModel = ButtonModel, D = unknown>(
  mode: Mode,
  setup: Script<El<HTMLElement, M, D>>,
  setupTask?: ScriptTask<El<HTMLElement, M, D>>,
  basis?: ReactiveTreeNodeDesc<El<HTMLElement, M, D>>): ReactiveTreeNode<El<HTMLElement, M, D>>

export function Button<M extends ButtonModel = ButtonModel, D = unknown>(
  key: string,
  mode: Mode,
  setup: Script<El<HTMLElement, M, D>>,
  setupTask?: ScriptTask<El<HTMLElement, M, D>>,
  basis?: ReactiveTreeNodeDesc<El<HTMLElement, M, D>>): ReactiveTreeNode<El<HTMLElement, M, D>>

export function Button<M extends ButtonModel = ButtonModel, D = unknown>(
  description?: ReactiveTreeNodeDesc<El<HTMLElement, M, D>>,
  basis?: ReactiveTreeNodeDesc<El<HTMLElement, M, D>>): ReactiveTreeNode<El<HTMLElement, M, D>>

export function Button<M extends ButtonModel = ButtonModel, D = unknown>(
  p1?: Script<El<HTMLElement, M, D>> | string | Mode | ReactiveTreeNodeDesc<El<HTMLElement, M, D>>,
  p2?: Script<El<HTMLElement, M, D>> | ScriptTask<El<HTMLElement, M, D>> | Mode | ReactiveTreeNodeDesc<El<HTMLElement, M, D>>,
  p3?: Script<El<HTMLElement, M, D>> | ScriptTask<El<HTMLElement, M, D>> | ReactiveTreeNodeDesc<El<HTMLElement, M, D>>,
  p4?: ScriptTask<El<HTMLElement, M, D>> | ReactiveTreeNodeDesc<El<HTMLElement, M, D>>,
  p5?: ReactiveTreeNodeDesc<El<HTMLElement, M, D>>): ReactiveTreeNode<El<HTMLElement, M, D>> {
  //
  const description = args2desc(Button.name, p1, p2, p3, p4, p5)
  return (
    Element<M, D>(description, {
      creation() {
        this.model ??= composeButtonModel() as unknown as M
        OnClick(() => {
          const m = this.model
          if (m instanceof ButtonModelBase) {
            m.notifyClicked()
          }
          m.action?.()
        }, { key: "OnClick" })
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
    })
  )
}
