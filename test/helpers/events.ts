// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

export function withComposedPath<T extends Event>(
  event: T,
  path: EventTarget[],
): T {
  Object.defineProperty(event, "composedPath", {
    configurable: true,
    value: () => [...path],
  })
  return event
}

export function pointer(
  type: string,
  path: Element[],
  init: PointerEventInit & { pointerId?: number } = {},
): PointerEvent {
  const ev = new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: 10,
    clientY: 10,
    button: 0,
    ...init,
  })
  return withComposedPath(ev, [...path, document.body, document])
}

export function pointerOn(
  type: string,
  el: Element,
  init: PointerEventInit & { pointerId?: number },
): PointerEvent {
  return pointer(type, [el], init)
}

export function mouse(path: Element[], type = "mousedown"): MouseEvent {
  const ev = new MouseEvent(type, { bubbles: true, cancelable: true })
  return withComposedPath(ev, [...path, document.body, document])
}

export function stubHitTest(elements: Element[]): void {
  Object.defineProperty(document, "elementsFromPoint", {
    configurable: true,
    writable: true,
    value: () => [...elements, document.body],
  })
}

export function stubHitTestFn(fn: (x: number, y: number) => Element[]): {
  calls: Array<[number, number]>
  callCount: number
} {
  const calls: Array<[number, number]> = []
  Object.defineProperty(document, "elementsFromPoint", {
    configurable: true,
    writable: true,
    value: (x: number, y: number) => {
      calls.push([x, y])
      return fn(x, y)
    },
  })
  return {
    get calls() {
      return calls
    },
    get callCount() {
      return calls.length
    },
  }
}
