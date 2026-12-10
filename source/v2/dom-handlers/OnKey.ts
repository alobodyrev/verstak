// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import { Mode, Transaction, type ReactiveTreeNode } from "reactronic"
import { El } from "../../core/El.js"
import { PseudoElement } from "../../core/Elements.js"
import { resolveNative } from "./resolveNative.js"

/** Optional arguments for {@link OnKeyDown} and {@link OnKeyUp}. */
export type KeyOptions = {
  /** PseudoElement key for stable identity under the parent. */
  key?: string
  /** Explicit native host; defaults to the nearest `HTMLElement`/`SVGElement`. */
  nativeTarget?: Element
}

/** Sync keyboard action for {@link OnKeyDown} and {@link OnKeyUp}. */
export type KeyAction = (event: KeyboardEvent) => void

type KeyEventName = "keydown" | "keyup"

/** @internal PseudoElement model for DOM keyboard listener lifecycle. */
type KeyHandlerModel = {
  eventName: KeyEventName
  action: KeyAction | undefined
  native: Element | undefined
  onKey: ((event: Event) => void) | undefined
}

/**
 * Subscribes the parent native element to a **synchronous** `keydown` action.
 *
 * The listener stays for the PseudoElement lifetime (not only while focused).
 * Call inside the parent's `body` (or `preparation`). Attaches exactly one
 * bubbling `keydown` listener on the resolved host. Refresh the action on each
 * `body`; move listeners when the host native changes; detach on `finalization`.
 *
 * @param action Sync callback. Required; do not call when there is no action.
 * @param options Optional PseudoElement key and explicit native host.
 * @returns The PseudoElement node that owns the listener.
 */
export function OnKeyDown(
  action: KeyAction,
  options?: KeyOptions,
): ReactiveTreeNode<El<void, KeyHandlerModel>> {
  return onKey("keydown", action, options)
}

/**
 * Subscribes the parent native element to a **synchronous** `keyup` action.
 *
 * Same lifecycle as {@link OnKeyDown}, on the `keyup` event.
 *
 * @param action Sync callback. Required; do not call when there is no action.
 * @param options Optional PseudoElement key and explicit native host.
 * @returns The PseudoElement node that owns the listener.
 */
export function OnKeyUp(
  action: KeyAction,
  options?: KeyOptions,
): ReactiveTreeNode<El<void, KeyHandlerModel>> {
  return onKey("keyup", action, options)
}

function onKey(
  eventName: KeyEventName,
  action: KeyAction,
  options?: KeyOptions,
): ReactiveTreeNode<El<void, KeyHandlerModel>> {
  const key = options?.key
  const nativeTarget = options?.nativeTarget

  return PseudoElement<KeyHandlerModel>({
    key,
    mode: Mode.autonomous,
    signalArgs: { action, nativeTarget },
    preparation(el) {
      const native = resolveNative(el.node, nativeTarget)
      const model: KeyHandlerModel = {
        eventName,
        action,
        native,
        onKey: undefined,
      }
      el.model = model
      if (native !== undefined) {
        attachKeyListener(model)
      }
    },
    body(el) {
      const model = el.model
      if (model === undefined) {
        return
      }
      model.action = action
      const native = resolveNative(el.node, nativeTarget)
      if (native !== model.native) {
        detachKeyListener(model)
        model.native = native
        if (native !== undefined) {
          attachKeyListener(model)
        }
      }
    },
    finalization(el) {
      const model = el.model
      if (model === undefined) {
        return
      }
      detachKeyListener(model)
      model.action = undefined
      model.native = undefined
    },
  })
}

function attachKeyListener(model: KeyHandlerModel): void {
  const native = model.native
  if (native === undefined || model.onKey !== undefined) {
    return
  }
  const onKeyEvent = (event: Event): void => {
    const current = model.action
    if (current === undefined || !(event instanceof KeyboardEvent)) {
      return
    }
    Transaction.run(null, () => {
      current(event)
    })
  }
  model.onKey = onKeyEvent
  native.addEventListener(model.eventName, onKeyEvent)
}

function detachKeyListener(model: KeyHandlerModel): void {
  const native = model.native
  if (native === undefined || model.onKey === undefined) {
    return
  }
  native.removeEventListener(model.eventName, model.onKey)
  model.onKey = undefined
}
