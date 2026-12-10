// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import { JSDOM } from "jsdom"

const dom = new JSDOM("<!DOCTYPE html><html><body></body></html>", {
  url: "http://localhost/",
  pretendToBeVisual: true,
})

const { window } = dom

/** Install a global only when missing or safely overwritable. */
function installGlobal(name, value) {
  try {
    Object.defineProperty(globalThis, name, {
      configurable: true,
      enumerable: true,
      writable: true,
      value,
    })
  }
  catch {
    try {
      globalThis[name] = value
    }
    catch {
      // Ignore non-configurable globals (e.g. some Node built-ins).
    }
  }
}

/** jsdom 26 does not ship PointerEvent / DragEvent; polyfill from MouseEvent. */
function polyfillPointerLikeEvent(name) {
  if (typeof window[name] === "function") {
    return window[name]
  }
  class PolyfillEvent extends window.MouseEvent {
    constructor(type, init = {}) {
      super(type, init)
      this.pointerId = init.pointerId ?? 0
      this.pointerType = init.pointerType ?? "mouse"
      this.isPrimary = init.isPrimary ?? true
      this.width = init.width ?? 0
      this.height = init.height ?? 0
      this.pressure = init.pressure ?? 0
      this.tangentialPressure = init.tangentialPressure ?? 0
      this.tiltX = init.tiltX ?? 0
      this.tiltY = init.tiltY ?? 0
      this.twist = init.twist ?? 0
      this.dataTransfer = init.dataTransfer ?? null
    }
  }
  Object.defineProperty(PolyfillEvent, "name", { value: name })
  window[name] = PolyfillEvent
  return PolyfillEvent
}

polyfillPointerLikeEvent("PointerEvent")
polyfillPointerLikeEvent("DragEvent")

const names = [
  "window",
  "document",
  "navigator",
  "HTMLElement",
  "SVGElement",
  "Element",
  "Node",
  "Event",
  "MouseEvent",
  "PointerEvent",
  "KeyboardEvent",
  "FocusEvent",
  "WheelEvent",
  "DragEvent",
  "CustomEvent",
  "DOMParser",
  "DocumentFragment",
  "Text",
  "Comment",
  "NodeFilter",
  "MutationObserver",
  "HTMLDivElement",
  "HTMLInputElement",
  "HTMLTextAreaElement",
  "HTMLButtonElement",
]

for (const name of names) {
  if (name in window) {
    installGlobal(name, window[name])
  }
}

installGlobal("getComputedStyle", window.getComputedStyle.bind(window))
installGlobal("requestAnimationFrame", window.requestAnimationFrame.bind(window))
installGlobal("cancelAnimationFrame", window.cancelAnimationFrame.bind(window))
installGlobal("window", window)
installGlobal("self", window)
installGlobal("document", window.document)

if (typeof window.ResizeObserver !== "function") {
  class ResizeObserverStub {
    observe() { /* no-op */ }
    unobserve() { /* no-op */ }
    disconnect() { /* no-op */ }
  }
  installGlobal("ResizeObserver", ResizeObserverStub)
}
else {
  installGlobal("ResizeObserver", window.ResizeObserver)
}
