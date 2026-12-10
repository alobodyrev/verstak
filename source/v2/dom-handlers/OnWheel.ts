// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import { Mode, ReactiveTreeNode, Transaction } from "reactronic"
import { El } from "../../core/El.js"
import { PseudoElement } from "../../core/Elements.js"

/** Optional arguments for {@link OnWheel}. */
export type WheelOptions = {
  /** PseudoElement key for stable identity under the parent. */
  key?: string
  /** Explicit native host; defaults to the nearest `HTMLElement`/`SVGElement`. */
  nativeTarget?: Element
  /**
   * Whether the listener is passive. Default `true` (scroll stays smooth;
   * `preventDefault` has no effect). Set `false` only when the handler must
   * cancel the default wheel action.
   */
  passive?: boolean
}

/** Sync wheel action for {@link OnWheel}. */
export type WheelAction = (event: WheelEvent) => void

/** Options used at attach; remove must use the same `capture` flag. */
type WheelListenerOptions = {
  capture: boolean
  passive: boolean
}

/** @internal PseudoElement model for DOM wheel listener lifecycle. */
type WheelHandlerModel = {
  action: WheelAction | undefined
  native: Element | undefined
  /** Desired passive flag for the next attach. */
  passive: boolean
  /** Options last passed to addEventListener; used for matching remove. */
  attachedOptions: WheelListenerOptions | undefined
  onWheel: ((event: Event) => void) | undefined
}

/**
 * Subscribes the parent native element to a **synchronous** wheel action
 * without WheelSensor.
 *
 * Call inside the parent's `body` (or `preparation`). Attaches exactly one
 * `wheel` listener on the resolved host (no capture, no tree walk). Default
 * `{ passive: true }`. Refresh the action on each `body`; reattach when the
 * host or `passive` option changes; detach on `finalization`.
 *
 * @param action Sync callback. Required; do not call when there is no action.
 * @param options Optional PseudoElement key, native host, and passive flag.
 * @returns The PseudoElement node that owns the listener.
 */
export function OnWheel(
  action: WheelAction,
  options?: WheelOptions,
): ReactiveTreeNode<El<void, WheelHandlerModel>> {
  const key = options?.key
  const nativeTarget = options?.nativeTarget
  const passive = options?.passive ?? true

  return PseudoElement<WheelHandlerModel>({
    key,
    mode: Mode.autonomous,
    signalArgs: { action, nativeTarget, passive },
    preparation(el) {
      const native = resolveNative(el.node, nativeTarget)
      const model: WheelHandlerModel = {
        action,
        native,
        passive,
        attachedOptions: undefined,
        onWheel: undefined,
      }
      el.model = model
      if (native !== undefined) {
        attachWheelListener(model)
      }
    },
    body(el) {
      const model = el.model
      if (model === undefined) {
        return
      }
      model.action = action
      const native = resolveNative(el.node, nativeTarget)
      const passiveChanged = model.passive !== passive
      if (native !== model.native || passiveChanged) {
        detachWheelListener(model)
        model.native = native
        model.passive = passive
        if (native !== undefined) {
          attachWheelListener(model)
        }
      }
      else {
        model.passive = passive
      }
    },
    finalization(el) {
      const model = el.model
      if (model === undefined) {
        return
      }
      detachWheelListener(model)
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

function attachWheelListener(model: WheelHandlerModel): void {
  const native = model.native
  if (native === undefined || model.onWheel !== undefined) {
    return
  }
  const onWheel = (event: Event): void => {
    const action = model.action
    if (action === undefined) {
      return
    }
    Transaction.run(null, () => {
      action(event as WheelEvent)
    })
  }
  // capture:false — bubble; must match removeEventListener (only capture identifies the listener).
  const attachedOptions: WheelListenerOptions = { capture: false, passive: model.passive }
  model.onWheel = onWheel
  model.attachedOptions = attachedOptions
  native.addEventListener("wheel", onWheel, attachedOptions)
}

function detachWheelListener(model: WheelHandlerModel): void {
  const native = model.native
  const onWheel = model.onWheel
  const attachedOptions = model.attachedOptions
  if (native === undefined || onWheel === undefined || attachedOptions === undefined) {
    return
  }
  // removeEventListener matches by type + callback + capture only (not passive).
  native.removeEventListener("wheel", onWheel, { capture: attachedOptions.capture })
  model.onWheel = undefined
  model.attachedOptions = undefined
}
