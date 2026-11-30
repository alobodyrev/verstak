// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2022-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import { runTransactional } from "reactronic"

/** AbortSignal scope for DOM listeners bound to an element lifetime. */
export type DomListenerScope = {
  readonly signal: AbortSignal
  dispose(): void
}

const scopes = new WeakMap<object, DomListenerScope>()

/** Creates a new abortable scope; pass `signal` to {@link on}. */
export function createDomListenerScope(): DomListenerScope {
  const controller = new AbortController()
  return {
    signal: controller.signal,
    dispose(): void {
      controller.abort()
    },
  }
}

/** Associates `scope` with `owner` (typically the `El` instance). */
export function setDomListenerScope(owner: object, scope: DomListenerScope): void {
  scopes.set(owner, scope)
}

/** Aborts and forgets the scope previously set for `owner`. */
export function disposeDomListenerScope(owner: object): void {
  const scope = scopes.get(owner)
  if (scope) {
    scopes.delete(owner)
    scope.dispose()
  }
}

/** {@link AddEventListenerOptions} with required `signal` for automatic teardown. */
export type DomListenOptions = AddEventListenerOptions & {
  signal: AbortSignal
}

// DomListeners

/**
 * Registers a typed DOM listener that is removed when `options.signal` aborts.
 * Use with {@link createDomListenerScope} / {@link disposeDomListenerScope} from
 * element `creation` / `destruction`.
 */
export function on<K extends keyof HTMLElementEventMap>(
  target: EventTarget,
  type: K,
  handler: (event: HTMLElementEventMap[K]) => void,
  options: DomListenOptions): void
export function on(
  target: EventTarget,
  type: string,
  handler: EventListener,
  options: DomListenOptions): void {
  target.addEventListener(type, handler, options)
}

/** Runs `func` inside a reactronic transaction (same as `runTransactional`). */
export function runInTransaction<T>(func: () => T): T {
  return runTransactional(func)
}
