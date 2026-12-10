// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import { Mode, ReactiveTreeNode, ToggleRef, Transaction } from "reactronic"
import { El } from "../../core/El.js"
import { PseudoElement } from "../../core/Elements.js"
import {
  ClickButtonFilter,
  isAllowedClickEvent,
  passesClickTokenGate,
  wantsAuxiliaryClickListener,
  wantsPrimaryClickListener,
} from "./clickHelpers.js"

/** Optional arguments for {@link OnClick} and {@link OnClickAsync}. */
export type ClickOptions = {
  /** PseudoElement key for stable identity under the parent. */
  key?: string
  /** Explicit native host; defaults to the nearest `HTMLElement`/`SVGElement`. */
  nativeTarget?: Element
  /** Which buttons invoke the action; default `"left"`. */
  buttons?: ClickButtonFilter
}

/**
 * Sync click action for {@link OnClick}: a void handler or {@link ToggleRef}.
 * Omit the call when there is no action.
 */
export type ClickAction =
  | ((event: MouseEvent) => void)
  | ToggleRef

/**
 * Async click action for {@link OnClickAsync}: a Promise-returning handler
 * or {@link ToggleRef}. Omit the call when there is no action.
 */
export type ClickActionAsync =
  | ((event: MouseEvent) => Promise<void>)
  | ToggleRef

type AnyClickAction = ClickAction | ClickActionAsync

/** @internal PseudoElement model for DOM click listener lifecycle. */
type ClickHandlerModel = {
  action: AnyClickAction | undefined
  buttons: ClickButtonFilter
  native: Element | undefined
  onClick: ((event: Event) => void) | undefined
  onAuxClick: ((event: Event) => void) | undefined
  invoke: (action: AnyClickAction | undefined, event: MouseEvent) => void
}

/**
 * Subscribes the parent native element to a **synchronous** click action
 * without PointerSensor.
 *
 * Call inside the parent's `body` (or `preparation`). A PseudoElement resolves the
 * nearest host with an `HTMLElement`/`SVGElement`, attaches listeners once in
 * `preparation`, refreshes the action on each `body`, and removes them on
 * `finalization`. On each `body`, the host is resolved again; if its native
 * element changed (for example, because its partition was recreated), listeners
 * move to the new host.
 *
 * - **Left** (default): native `click`.
 * - **Right:** native `auxclick` with `button === 2`.
 * - **Both:** both listeners; only the requested set is attached.
 *
 * Nested targets: if the host publishes `dataForSensor.click`, the action runs
 * only when that token is the innermost click payload on `composedPath()`.
 *
 * Sync errors propagate immediately (no async wrapper). For Promise-based
 * handlers use {@link OnClickAsync}.
 *
 * @param action Sync callback or `ToggleRef`. Required; do not call when there is no action.
 * @param options Optional PseudoElement key, button filter, and explicit native host.
 * @returns The PseudoElement node that owns the listeners.
 */
export function OnClick(
  action: ClickAction,
  options?: ClickOptions,
): ReactiveTreeNode<El<void, ClickHandlerModel>> {
  return describeDomClick(action, options, invokeSyncClickAction)
}

/**
 * Same lifecycle and nesting rules as {@link OnClick}, including moving listeners
 * when the resolved native host changes, for **async** handlers.
 *
 * The handler runs inside `Transaction.run` until the first `await`; the returned
 * `Promise` is then awaited. Rejections are not swallowed (rethrown on a microtask).
 * After the first `await`, further Reactronic writes need their own `Transaction`.
 *
 * `ToggleRef` is applied synchronously (same as {@link OnClick}).
 *
 * @param action Async callback or `ToggleRef`. Required; do not call when there is no action.
 * @param options Optional PseudoElement key, button filter, and explicit native host.
 * @returns The PseudoElement node that owns the listeners.
 */
export function OnClickAsync(
  action: ClickActionAsync,
  options?: ClickOptions,
): ReactiveTreeNode<El<void, ClickHandlerModel>> {
  return describeDomClick(action, options, invokeAsyncClickAction)
}

function describeDomClick(
  action: AnyClickAction,
  options: ClickOptions | undefined,
  invoke: (action: AnyClickAction | undefined, event: MouseEvent) => void,
): ReactiveTreeNode<El<void, ClickHandlerModel>> {
  const key = options?.key
  const buttons = options?.buttons ?? "left"
  const nativeTarget = options?.nativeTarget

  return PseudoElement<ClickHandlerModel>({
    key,
    mode: Mode.autonomous,
    signalArgs: { action, nativeTarget, buttons },
    preparation(el) {
      const hostNode = nativeTarget === undefined
        ? ReactiveTreeNode.findMatchingHost<El, El>(el.node, n =>
          n.element.native instanceof HTMLElement || n.element.native instanceof SVGElement)
        : undefined
      const native = nativeTarget ?? hostNode?.element.native as Element | undefined
      const model: ClickHandlerModel = {
        action,
        buttons,
        native,
        onClick: undefined,
        onAuxClick: undefined,
        invoke,
      }
      el.model = model
      if (native !== undefined) {
        syncClickListeners(model)
      }
    },
    body(el) {
      const model = el.model
      if (model === undefined) {
        return
      }
      model.action = action
      model.invoke = invoke
      const hostNode = nativeTarget === undefined
        ? ReactiveTreeNode.findMatchingHost<El, El>(el.node, n =>
          n.element.native instanceof HTMLElement || n.element.native instanceof SVGElement)
        : undefined
      const native = nativeTarget ?? hostNode?.element.native as Element | undefined
      const buttonsChanged = model.buttons !== buttons
      model.buttons = buttons
      // Element recreates its partition when the first child changes. The PseudoElement
      // is reused, so the listener must follow the new host native.
      if (native !== model.native) {
        detachClickListeners(model)
        model.native = native
        if (native !== undefined)
          syncClickListeners(model)
      }
      else if (buttonsChanged && model.native !== undefined) {
        syncClickListeners(model)
      }
    },
    finalization(el) {
      const model = el.model
      if (model === undefined) {
        return
      }
      detachClickListeners(model)
      model.action = undefined
      model.native = undefined
    },
  })
}

function syncClickListeners(model: ClickHandlerModel): void {
  const native = model.native
  if (native === undefined) {
    return
  }

  const wantClick = wantsPrimaryClickListener(model.buttons)
  const wantAux = wantsAuxiliaryClickListener(model.buttons)

  if (wantClick && model.onClick === undefined) {
    const onClick = (event: Event): void => {
      dispatchClick(model, event as MouseEvent)
    }
    model.onClick = onClick
    native.addEventListener("click", onClick)
  }
  else if (!wantClick && model.onClick !== undefined) {
    native.removeEventListener("click", model.onClick)
    model.onClick = undefined
  }

  if (wantAux && model.onAuxClick === undefined) {
    const onAuxClick = (event: Event): void => {
      dispatchClick(model, event as MouseEvent)
    }
    model.onAuxClick = onAuxClick
    native.addEventListener("auxclick", onAuxClick)
  }
  else if (!wantAux && model.onAuxClick !== undefined) {
    native.removeEventListener("auxclick", model.onAuxClick)
    model.onAuxClick = undefined
  }
}

function detachClickListeners(model: ClickHandlerModel): void {
  const native = model.native
  if (native === undefined) {
    return
  }
  if (model.onClick !== undefined) {
    native.removeEventListener("click", model.onClick)
    model.onClick = undefined
  }
  if (model.onAuxClick !== undefined) {
    native.removeEventListener("auxclick", model.onAuxClick)
    model.onAuxClick = undefined
  }
}

function dispatchClick(model: ClickHandlerModel, event: MouseEvent): void {
  if (!isAllowedClickEvent(event, model.buttons)) {
    return
  }
  const native = model.native
  if (native === undefined || !passesClickTokenGate(native, event)) {
    return
  }
  model.invoke(model.action, event)
}

/** Sync path: no Promise, no microtask; errors propagate on the call stack. */
function invokeSyncClickAction(action: AnyClickAction | undefined, event: MouseEvent): void {
  if (action === undefined) {
    return
  }
  Transaction.run(null, () => {
    if (action instanceof ToggleRef) {
      action.toggle()
    }
    else {
      (action as (event: MouseEvent) => void)(event)
    }
  })
}

/**
 * Async path: sync prelude inside Transaction, then await the Promise.
 * ToggleRef stays synchronous.
 */
function invokeAsyncClickAction(action: AnyClickAction | undefined, event: MouseEvent): void {
  if (action === undefined) {
    return
  }
  if (action instanceof ToggleRef) {
    Transaction.run(null, () => {
      action.toggle()
    })
    return
  }
  const run = action as (event: MouseEvent) => Promise<void>
  void (async () => {
    try {
      const outcome = Transaction.run(null, () => run(event))
      await outcome
    }
    catch (error) {
      queueMicrotask(() => {
        throw error
      })
    }
  })()
}
