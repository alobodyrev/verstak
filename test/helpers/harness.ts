// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import {
  declare,
  launch,
  Mode,
  ReactiveTreeNode,
  Transaction,
} from "reactronic"
import { StaticDriver } from "../../source/core/WebDriver.js"
import type { El } from "../../source/core/El.js"
import { SymHtmlSensors } from "../../source/core/sensors/DataForSensor.js"
import { HtmlSensors as V2HtmlSensors } from "../../source/v2/sensors/HtmlSensors.js"

export async function flush(): Promise<void> {
  await Promise.resolve()
  await Promise.resolve()
  await Promise.resolve()
  await Promise.resolve()
}

export async function arm(body: () => void): Promise<void> {
  await Transaction.run(null, () => {
    body()
  })
  await flush()
}

export function ensurePointerCaptureStubs(): void {
  const proto = Element.prototype as Element & {
    setPointerCapture?(pointerId: number): void
    releasePointerCapture?(pointerId: number): void
    hasPointerCapture?(pointerId: number): boolean
  }
  if (typeof proto.setPointerCapture !== "function") {
    proto.setPointerCapture = (): void => { /* jsdom stub */ }
  }
  if (typeof proto.releasePointerCapture !== "function") {
    proto.releasePointerCapture = (): void => { /* jsdom stub */ }
  }
  if (typeof proto.hasPointerCapture !== "function") {
    proto.hasPointerCapture = (): boolean => false
  }
}

/**
 * Installs V2 HtmlSensors on the element before the first `element.sensors` access.
 * Needed while HtmlApiExt defaults to Legacy; Mode B E2E verifies the real import switch.
 * Idempotent: does not replace an existing V2 instance (avoids orphaning live listeners).
 */
export function useV2Sensors(el: Element): V2HtmlSensors {
  const bag = el as unknown as { [SymHtmlSensors]?: V2HtmlSensors }
  const existing = bag[SymHtmlSensors]
  if (existing instanceof V2HtmlSensors) {
    return existing
  }
  const sensors = new V2HtmlSensors(el as HTMLElement | SVGElement)
  bag[SymHtmlSensors] = sensors
  return sensors
}

export function disposeSensors(el: HTMLElement): void {
  const sensors = el.sensors as unknown as { dispose(): void }
  sensors.dispose()
}

export function mountOn(host: HTMLElement, body: () => void): ReactiveTreeNode<El<HTMLElement>> {
  document.body.appendChild(host)
  return launch(() =>
    declare(new StaticDriver(host, "div", false), {
      key: "TestMount",
      mode: Mode.autonomous,
      body,
    }),
  ) as ReactiveTreeNode<El<HTMLElement>>
}

export function destroyRoot(root: ReactiveTreeNode<El<HTMLElement>>): void {
  Transaction.run(null, () => {
    ReactiveTreeNode.launchFinalization(root)
  })
}

/** Force parent body re-run (Legacy rebuildBody ≈ source launchSetup). */
export function relaunchBody(node: ReactiveTreeNode<El>, signalArgs: unknown): void {
  ReactiveTreeNode.rebuildBody(node, signalArgs)
}

/** Simple call spy without Vitest. */
export function spyFn<TArgs extends unknown[], TResult>(
  impl?: (...args: TArgs) => TResult,
): ((...args: TArgs) => TResult) & {
  calls: TArgs[]
  callCount: number
  calledWith(...args: TArgs): boolean
  mockRestore(): void
} {
  const calls: TArgs[] = []
  const fn = ((...args: TArgs): TResult => {
    calls.push(args)
    return impl ? impl(...args) : (undefined as TResult)
  }) as ((...args: TArgs) => TResult) & {
    calls: TArgs[]
    callCount: number
    calledWith(...args: TArgs): boolean
    mockRestore(): void
  }
  Object.defineProperty(fn, "calls", { get: () => calls })
  Object.defineProperty(fn, "callCount", { get: () => calls.length })
  fn.calledWith = (...args: TArgs): boolean =>
    calls.some(c => c.length === args.length && c.every((v, i) => v === args[i]))
  fn.mockRestore = (): void => {
    calls.length = 0
  }
  return fn
}

export function spyMethod<T extends object, K extends keyof T>(
  target: T,
  method: K,
  impl?: T[K] extends (...args: infer A) => infer R ? (...args: A) => R : never,
): {
  calls: unknown[][]
  callCount: number
  mockRestore(): void
} {
  const original = target[method]
  const proto = Object.getPrototypeOf(target) as T | null
  const protoOriginal = proto !== null ? proto[method] : undefined
  const calls: unknown[][] = []
  const replacement = function(this: unknown, ...args: unknown[]): unknown {
    calls.push(args)
    if (impl) {
      return (impl as (...a: unknown[]) => unknown).apply(this, args)
    }
    const base = typeof original === "function" ? original : protoOriginal
    if (typeof base === "function") {
      return (base as (...a: unknown[]) => unknown).apply(this, args)
    }
    return undefined
  }
  Object.defineProperty(target, method as string, {
    configurable: true,
    enumerable: false,
    writable: true,
    value: replacement,
  })
  return {
    get calls() {
      return calls
    },
    get callCount() {
      return calls.length
    },
    mockRestore(): void {
      if (Object.prototype.hasOwnProperty.call(target, method)) {
        delete (target as Record<string | symbol, unknown>)[method as string]
      }
    },
  }
}
