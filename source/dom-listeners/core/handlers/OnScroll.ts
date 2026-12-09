// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import { ReactiveTreeNode, Transaction } from "reactronic"
import { El } from "../../../core/El.js"
import { Fragment } from "../../../core/elements/Fragment.js"

/** Optional arguments for {@link OnScroll}. */
export type ScrollOptions = {
  /** Fragment key for stable identity under the parent. */
  key?: string
  /** Explicit native host; defaults to the nearest `HTMLElement`/`SVGElement`. */
  nativeTarget?: Element
}

/** Sync scroll action for {@link OnScroll}. */
export type ScrollAction = (event: Event) => void

/** @internal Fragment model for DOM scroll listener lifecycle. */
type ScrollHandlerModel = {
  action: ScrollAction | undefined
  native: Element | undefined
  onScroll: ((event: Event) => void) | undefined
}

/**
 * Subscribes the parent native element to a **synchronous** scroll action
 * without ScrollSensor.
 *
 * Call inside the parent's `setup` (or `creation`). Attaches exactly one
 * `scroll` listener on the resolved host (no capture, no tree walk). Refresh
 * the action on each `setup`; move listeners when the host native changes;
 * detach on `destruction`.
 *
 * @param action Sync callback. Required; do not call when there is no action.
 * @param options Optional Fragment key and explicit native host.
 * @returns The Fragment node that owns the listener.
 */
export function OnScroll(
  action: ScrollAction,
  options?: ScrollOptions,
): ReactiveTreeNode<El<void, ScrollHandlerModel>> {
  const key = options?.key
  const nativeTarget = options?.nativeTarget

  return Fragment<ScrollHandlerModel>({
    key,
    signalArgs: { action, nativeTarget },
    creation(el) {
      const native = resolveNative(el.node, nativeTarget)
      const model: ScrollHandlerModel = {
        action,
        native,
        onScroll: undefined,
      }
      el.model = model
      if (native !== undefined) {
        attachScrollListener(model)
      }
    },
    setup(el) {
      const model = el.model
      if (model === undefined) {
        return
      }
      model.action = action
      const native = resolveNative(el.node, nativeTarget)
      if (native !== model.native) {
        detachScrollListener(model)
        model.native = native
        if (native !== undefined) {
          attachScrollListener(model)
        }
      }
    },
    destruction(el) {
      const model = el.model
      if (model === undefined) {
        return
      }
      detachScrollListener(model)
      model.action = undefined
      model.native = undefined
    },
  })
}

function resolveNative(
  node: ReactiveTreeNode<El>,
  nativeTarget: Element | undefined,
): Element | undefined {
  if (nativeTarget !== undefined) {
    return nativeTarget
  }
  const hostNode = ReactiveTreeNode.findMatchingHost<El, El>(node, n =>
    n.element.native instanceof HTMLElement || n.element.native instanceof SVGElement)
  return hostNode?.element.native as Element | undefined
}

function attachScrollListener(model: ScrollHandlerModel): void {
  const native = model.native
  if (native === undefined || model.onScroll !== undefined) {
    return
  }
  const onScroll = (event: Event): void => {
    const action = model.action
    if (action === undefined) {
      return
    }
    Transaction.run(null, () => {
      action(event)
    })
  }
  model.onScroll = onScroll
  native.addEventListener("scroll", onScroll)
}

function detachScrollListener(model: ScrollHandlerModel): void {
  const native = model.native
  if (native === undefined || model.onScroll === undefined) {
    return
  }
  native.removeEventListener("scroll", model.onScroll)
  model.onScroll = undefined
}
