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
import { resolveNative } from "./resolveNative.js"

/** Optional arguments for {@link OnClick}. */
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
 * Omit the call when there is no action. Fire-and-forget async work belongs
 * inside the handler (`void` / IIFE), not in a separate click API.
 */
export type ClickAction =
  | ((event: MouseEvent) => void)
  | ToggleRef

/** @internal PseudoElement model for DOM click listener lifecycle. */
type ClickHandlerModel = {
  action: ClickAction | undefined
  buttons: ClickButtonFilter
  native: Element | undefined
  /** Shared `click` / `auxclick` listener. Created once per attach cycle. */
  handler: ((event: Event) => void) | undefined
  clickAttached: boolean
  auxAttached: boolean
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
 * Sync errors propagate immediately. Async work inside the handler is the
 * caller's responsibility (`void` the promise; open a new `Transaction` after
 * `await`).
 *
 * @param action Sync callback or `ToggleRef`. Required; do not call when there is no action.
 * @param options Optional PseudoElement key, button filter, and explicit native host.
 * @returns The PseudoElement node that owns the listeners.
 */
export function OnClick(
  action: ClickAction,
  options?: ClickOptions,
): ReactiveTreeNode<El<void, ClickHandlerModel>> {
  const key = options?.key
  const buttons = options?.buttons ?? "left"
  const nativeTarget = options?.nativeTarget

  return PseudoElement<ClickHandlerModel>({
    key,
    mode: Mode.autonomous,
    signalArgs: { action, nativeTarget, buttons },
    preparation(el) {
      const native = resolveNative(el.node, nativeTarget)
      const model: ClickHandlerModel = {
        action,
        buttons,
        native,
        handler: undefined,
        clickAttached: false,
        auxAttached: false,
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
      const native = resolveNative(el.node, nativeTarget)
      const buttonsChanged = model.buttons !== buttons
      model.buttons = buttons
      // Element recreates its partition when the first child changes. The PseudoElement
      // is reused, so the listener must follow the new host native.
      if (native !== model.native) {
        detachClickListeners(model)
        model.native = native
        if (native !== undefined) {
          syncClickListeners(model)
        }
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
  model.clickAttached = syncClickListener(
    model, "click", wantsPrimaryClickListener(model.buttons), model.clickAttached,
  )
  model.auxAttached = syncClickListener(
    model, "auxclick", wantsAuxiliaryClickListener(model.buttons), model.auxAttached,
  )
  if (!model.clickAttached && !model.auxAttached) {
    model.handler = undefined
  }
}

function syncClickListener(
  model: ClickHandlerModel,
  type: "click" | "auxclick",
  want: boolean,
  attached: boolean,
): boolean {
  const native = model.native
  if (native === undefined) {
    return false
  }
  if (want && !attached) {
    native.addEventListener(type, ensureClickHandler(model))
    return true
  }
  if (!want && attached) {
    const handler = model.handler
    if (handler !== undefined) {
      native.removeEventListener(type, handler)
    }
    return false
  }
  return attached
}

function ensureClickHandler(model: ClickHandlerModel): (event: Event) => void {
  let handler = model.handler
  if (handler === undefined) {
    handler = (event: Event): void => {
      dispatchClick(model, event as MouseEvent)
    }
    model.handler = handler
  }
  return handler
}

function detachClickListeners(model: ClickHandlerModel): void {
  const native = model.native
  const handler = model.handler
  if (native !== undefined && handler !== undefined) {
    if (model.clickAttached) {
      native.removeEventListener("click", handler)
    }
    if (model.auxAttached) {
      native.removeEventListener("auxclick", handler)
    }
  }
  model.clickAttached = false
  model.auxAttached = false
  model.handler = undefined
}

function dispatchClick(model: ClickHandlerModel, event: MouseEvent): void {
  if (!isAllowedClickEvent(event, model.buttons)) {
    return
  }
  const native = model.native
  if (native === undefined || !passesClickTokenGate(native, event)) {
    return
  }
  invokeClickAction(model.action, event)
}

/** Sync path: no Promise, no microtask; errors propagate on the call stack. */
function invokeClickAction(action: ClickAction | undefined, event: MouseEvent): void {
  if (action === undefined) {
    return
  }
  Transaction.run(null, () => {
    if (action instanceof ToggleRef) {
      action.toggle()
    }
    else {
      action(event)
    }
  })
}
