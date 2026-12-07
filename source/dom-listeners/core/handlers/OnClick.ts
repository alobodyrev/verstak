// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import { ReactiveTreeNode, ToggleRef, Transaction } from "reactronic"
import { El } from "../../../core/El.js"
import { Fragment } from "../../../core/elements/Fragment.js"
import {
  ClickButtonFilter,
  isAllowedClickEvent,
  passesClickTokenGate,
  wantsAuxiliaryClickListener,
  wantsPrimaryClickListener,
} from "./clickHelpers.js"

/**
 * Sync click action for {@link OnClick}: a void handler, {@link ToggleRef},
 * or `undefined` (no subscription).
 */
export type ClickAction =
  | ((event: MouseEvent) => void)
  | ToggleRef
  | undefined

/**
 * Async click action for {@link OnClickAsync}: a Promise-returning handler,
 * {@link ToggleRef}, or `undefined` (no subscription).
 */
export type ClickActionAsync =
  | ((event: MouseEvent) => Promise<void>)
  | ToggleRef
  | undefined

type AnyClickAction = ClickAction | ClickActionAsync

/** @internal Fragment model for DOM click listener lifecycle. */
type ClickHandlerModel = {
  action: AnyClickAction
  buttons: ClickButtonFilter
  native: Element | undefined
  onClick: ((event: Event) => void) | undefined
  onAuxClick: ((event: Event) => void) | undefined
  invoke: (action: AnyClickAction, event: MouseEvent) => void
}

/**
 * Subscribes the parent native element to a **synchronous** click action
 * without PointerSensor.
 *
 * Call inside the parent's `setup` (or `creation`). A Fragment resolves the
 * nearest host with an `HTMLElement`/`SVGElement`, attaches listeners once,
 * refreshes the action on each `setup`, and removes them on `destruction`.
 * On each `setup`, the host is resolved again; if its native element changed
 * (for example, because its partition was recreated), listeners move to the new host.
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
 * @param action Sync callback, `ToggleRef`, or `undefined` (no-op).
 * @param key Optional Fragment key for stable identity under the parent.
 * @param buttons Which buttons invoke the action; default `"left"`.
 * @param nativeTarget Optional explicit native host; defaults to the nearest `HTMLElement`/`SVGElement`.
 * @returns The Fragment node, or `undefined` when `action` is `undefined`.
 */
export function OnClick(
  action: ClickAction,
  key?: string,
  buttons: ClickButtonFilter = "left",
  nativeTarget?: Element,
): ReactiveTreeNode<El<void, ClickHandlerModel>> | undefined {
  return describeDomClick(action, key, buttons, invokeSyncClickAction, nativeTarget)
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
 * @param action Async callback, `ToggleRef`, or `undefined` (no-op).
 * @param key Optional Fragment key for stable identity under the parent.
 * @param buttons Which buttons invoke the action; default `"left"`.
 * @param nativeTarget Optional explicit native host; defaults to the nearest `HTMLElement`/`SVGElement`.
 * @returns The Fragment node, or `undefined` when `action` is `undefined`.
 */
export function OnClickAsync(
  action: ClickActionAsync,
  key?: string,
  buttons: ClickButtonFilter = "left",
  nativeTarget?: Element,
): ReactiveTreeNode<El<void, ClickHandlerModel>> | undefined {
  return describeDomClick(action, key, buttons, invokeAsyncClickAction, nativeTarget)
}

function describeDomClick(
  action: AnyClickAction,
  key: string | undefined,
  buttons: ClickButtonFilter,
  invoke: (action: AnyClickAction, event: MouseEvent) => void,
  nativeTarget: Element | undefined,
): ReactiveTreeNode<El<void, ClickHandlerModel>> | undefined {
  if (action === undefined) {
    return undefined
  }

  return Fragment<ClickHandlerModel>({
    key,
    creation(el) {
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
    setup(el) {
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
      // Element recreates its partition when the first child changes. The fragment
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
    destruction(el) {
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
function invokeSyncClickAction(action: AnyClickAction, event: MouseEvent): void {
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
function invokeAsyncClickAction(action: AnyClickAction, event: MouseEvent): void {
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
