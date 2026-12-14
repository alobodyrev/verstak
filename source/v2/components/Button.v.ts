// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import { ReactiveTreeNode, ReactiveTreeNodeDecl, Mode, RxObject, transaction } from "reactronic"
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

/** Resolves a reactive {@link ButtonModelBase} from an element that may hold adapted props. */
export type ButtonModelResolver<P> = (element: El<HTMLElement, P>) => ButtonModelBase

/**
 * Button with a native primary click (no PointerSensor, no right-click).
 *
 * The click handler only calls {@link ButtonModelBase.click}.
 * Extend via the usual verstak basis chain. Call `base()` from `body` to keep
 * the default UI and click. Custom models should extend {@link ButtonModelBase}.
 *
 * Pass {@link resolveModel} when the element's `model` is a props bag and a derived
 * component owns creation/sync of the reactive {@link ButtonModelBase}.
 */
export function Button<M extends ButtonModelBase = ButtonModelBase>(
  declaration?: ReactiveTreeNodeDecl<El<HTMLElement, M>>,
): ReactiveTreeNode<El<HTMLElement, M>>
export function Button<P>(
  declaration: ReactiveTreeNodeDecl<El<HTMLElement, P>>,
  resolveModel: ButtonModelResolver<P>,
): ReactiveTreeNode<El<HTMLElement, P>>
export function Button<P, M extends ButtonModelBase = ButtonModelBase>(
  declaration?: ReactiveTreeNodeDecl<El<HTMLElement, P>>,
  resolveModel?: ButtonModelResolver<P>,
): ReactiveTreeNode<El<HTMLElement, P>> {
  return Block<P>(appendBasis(declaration, {
    mode: Mode.autonomous,
    preparation() {
      if (resolveModel === undefined) {
        // Standard path: P extends ButtonModelBase (see overloads).
        this.model ??= composeButtonModel() as P
      }
    },
    body() {
      const m = resolveButtonModel(this, resolveModel)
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
        resolveButtonModel(this, resolveModel).click()
      })
    },
  }))
}

/**
 * Like {@link derivative}, but appends `basis` under an existing basis chain
 * so nested `derivative(outer, middle)` + `Button(...)` keeps the middle layer.
 */
function appendBasis<E>(
  declaration: ReactiveTreeNodeDecl<E> | undefined,
  basis: ReactiveTreeNodeDecl<E>,
): ReactiveTreeNodeDecl<E> {
  if (declaration === undefined) {
    return basis
  }
  let tail: ReactiveTreeNodeDecl<E> = declaration
  while (tail.basis !== undefined) {
    tail = tail.basis
  }
  tail.basis = basis
  return declaration
}

function resolveButtonModel<P>(
  element: El<HTMLElement, P>,
  resolveModel: ButtonModelResolver<P> | undefined,
): ButtonModelBase {
  if (resolveModel !== undefined) {
    return resolveModel(element)
  }
  return element.model as ButtonModelBase
}
