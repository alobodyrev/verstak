// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

export type ListenerOptions = boolean | AddEventListenerOptions | undefined

export function captureOf(options: ListenerOptions): boolean {
  return options === true || (typeof options === "object" && options !== null && !!options.capture)
}

export function passiveOf(options: ListenerOptions): boolean | undefined {
  if (typeof options === "object" && options !== null && "passive" in options) {
    return !!options.passive
  }
  return undefined
}

export interface ElementListenerTrack {
  active(type: string): number
  lastAddPassive(type: string): boolean | undefined
  lastRemovePassive(type: string): boolean | undefined
  lastRemoveCapture(type: string): boolean | undefined
  lastRemoveHadPassiveKey(type: string): boolean
  restore(): void
}

export function trackElement(el: EventTarget): ElementListenerTrack {
  const activeKeys = new Set<string>()
  const listenerIds = new WeakMap<object, number>()
  const lastAddPassive = new Map<string, boolean | undefined>()
  const lastRemovePassive = new Map<string, boolean | undefined>()
  const lastRemoveCapture = new Map<string, boolean>()
  const lastRemoveHadPassiveKey = new Map<string, boolean>()
  let nextId = 1
  const origAdd = el.addEventListener.bind(el)
  const origRemove = el.removeEventListener.bind(el)

  function listenerId(listener: EventListenerOrEventListenerObject): number {
    const obj = listener as object
    let id = listenerIds.get(obj)
    if (id === undefined) {
      id = nextId++
      listenerIds.set(obj, id)
    }
    return id
  }

  el.addEventListener = function(
    this: EventTarget,
    type: string,
    listener: EventListenerOrEventListenerObject | null,
    options?: ListenerOptions,
  ): void {
    if (listener !== null) {
      activeKeys.add(`${type}|${captureOf(options)}|${listenerId(listener)}`)
      lastAddPassive.set(type, passiveOf(options))
    }
    origAdd(type, listener as EventListenerOrEventListenerObject, options)
  }

  el.removeEventListener = function(
    this: EventTarget,
    type: string,
    listener: EventListenerOrEventListenerObject | null,
    options?: ListenerOptions,
  ): void {
    if (listener !== null) {
      activeKeys.delete(`${type}|${captureOf(options)}|${listenerId(listener)}`)
      lastRemovePassive.set(type, passiveOf(options) ?? false)
      lastRemoveCapture.set(type, captureOf(options))
      lastRemoveHadPassiveKey.set(
        type,
        typeof options === "object" && options !== null && "passive" in options,
      )
    }
    origRemove(type, listener as EventListenerOrEventListenerObject, options)
  }

  return {
    active(type: string): number {
      let count = 0
      const prefix = `${type}|`
      for (const key of activeKeys) {
        if (key.startsWith(prefix)) {
          count++
        }
      }
      return count
    },
    lastAddPassive(type: string): boolean | undefined {
      return lastAddPassive.get(type)
    },
    lastRemovePassive(type: string): boolean | undefined {
      return lastRemovePassive.get(type)
    },
    lastRemoveCapture(type: string): boolean | undefined {
      return lastRemoveCapture.get(type)
    },
    lastRemoveHadPassiveKey(type: string): boolean {
      return lastRemoveHadPassiveKey.get(type) === true
    },
    restore(): void {
      el.addEventListener = origAdd
      el.removeEventListener = origRemove
    },
  }
}
