// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import test from "ava"
import {
  Mode,
  ReactiveTreeNode,
  RxObject,
  Transaction,
  signal,
} from "reactronic"
import {
  OnClick,
  OnKeyDown,
  OnKeyUp,
  OnScroll,
  OnWheel,
} from "verstak/v2"
import { ButtonState } from "../../source/v2/sensors/ButtonSensor.js"
import type { ClickButtonFilter } from "verstak/v2"
import type { El } from "../../source/core/El.js"
import { Div } from "verstak/html"
import "verstak/html"
import {
  arm,
  destroyRoot,
  ensurePointerCaptureStubs,
  flush,
  mountOn,
  spyFn,
  spyMethod,
  useV2Sensors,
} from "../helpers/harness.js"
import { trackElement } from "../helpers/listeners.js"
import type { ElementListenerTrack } from "../helpers/listeners.js"
import {
  pointerOn,
  stubHitTest,
  withComposedPath,
} from "../helpers/events.js"

/** Reactive knobs so PseudoElement `body` re-runs without remounting the tree. */
class HandlerKnobs extends RxObject {
  @signal(false) passive = true
  @signal(false) host: Element | undefined = undefined
  @signal(false) label = "a"
  @signal(false) buttons: ClickButtonFilter = "left"
}

let mountedRoot: ReactiveTreeNode<El<HTMLElement>> | undefined
let mountedHost: HTMLElement | undefined
const listenerTracks: ElementListenerTrack[] = []
const detachedElements: HTMLElement[] = []
const spies: Array<{ mockRestore(): void }> = []

function rememberTrack(track: ElementListenerTrack): ElementListenerTrack {
  listenerTracks.push(track)
  return track
}

function rememberEl(el: HTMLElement): HTMLElement {
  if (el.parentNode === null) {
    document.body.appendChild(el)
  }
  detachedElements.push(el)
  return el
}

function rememberSpy<T extends { mockRestore(): void }>(spy: T): T {
  spies.push(spy)
  return spy
}

function relaunch(node: ReactiveTreeNode<El>, signalArgs: unknown): void {
  ReactiveTreeNode.rebuildBody(node, signalArgs)
}

test.afterEach.always(() => {
  if (mountedRoot !== undefined) {
    destroyRoot(mountedRoot)
    mountedRoot = undefined
  }
  mountedHost?.remove()
  mountedHost = undefined
  for (const track of listenerTracks) {
    track.restore()
  }
  listenerTracks.length = 0
  for (const el of detachedElements) {
    el.remove()
  }
  detachedElements.length = 0
  for (const spy of spies) {
    spy.mockRestore()
  }
  spies.length = 0
})

test.beforeEach(() => {
  ensurePointerCaptureStubs()
})

test("handlers: OnKeyDown attaches one keydown listener, invokes action, detaches on finalization", async t => {
  let keys = 0
  let target: HTMLElement | undefined
  let track: ElementListenerTrack | undefined
  mountedHost = document.createElement("div")
  const mounted = mountOn(mountedHost, () => {
    Div({
      key: "keydown-host",
      mode: Mode.autonomous,
      body() {
        target = this.native
        track = rememberTrack(trackElement(target))
        OnKeyDown(() => {
          keys++
        }, { key: "kd", nativeTarget: target })
      },
    })
  })
  mountedRoot = mounted
  await flush()

  t.is(track!.active("keydown"), 1)
  t.truthy(target)
  target!.dispatchEvent(new KeyboardEvent("keydown", { key: "a" }))
  t.is(keys, 1)

  destroyRoot(mounted)
  mountedRoot = undefined
  await flush()
  t.is(track!.active("keydown"), 0)
})

test("handlers: OnKeyUp attaches one keyup listener, invokes action, detaches on finalization", async t => {
  let keys = 0
  let target: HTMLElement | undefined
  let track: ElementListenerTrack | undefined
  mountedHost = document.createElement("div")
  const mounted = mountOn(mountedHost, () => {
    Div({
      key: "keyup-host",
      mode: Mode.autonomous,
      body() {
        target = this.native
        track = rememberTrack(trackElement(target))
        OnKeyUp(() => {
          keys++
        }, { key: "ku", nativeTarget: target })
      },
    })
  })
  mountedRoot = mounted
  await flush()

  t.is(track!.active("keyup"), 1)
  target!.dispatchEvent(new KeyboardEvent("keyup", { key: "a" }))
  t.is(keys, 1)

  destroyRoot(mounted)
  mountedRoot = undefined
  await flush()
  t.is(track!.active("keyup"), 0)
})

test("handlers: OnKeyDown refreshes action on setup without reattaching listener", async t => {
  const knobs = Transaction.run(null, () => new HandlerKnobs())
  let lastLabel = ""
  let target: HTMLElement | undefined
  let track: ElementListenerTrack | undefined
  let divNode!: ReactiveTreeNode<El<HTMLDivElement>>
  mountedHost = document.createElement("div")
  mountedRoot = mountOn(mountedHost, () => {
    divNode = Div({
      key: "keydown-action-refresh",
      mode: Mode.autonomous,
      signalArgs: knobs.label,
      body() {
        target = this.native
        if (track === undefined) {
          track = rememberTrack(trackElement(target))
        }
        const label = knobs.label
        OnKeyDown(() => {
          lastLabel = label
        }, { key: "kd", nativeTarget: target })
      },
    })
  })
  await flush()
  t.is(track!.active("keydown"), 1)

  target!.dispatchEvent(new KeyboardEvent("keydown", { key: "a" }))
  t.is(lastLabel, "a")

  await Transaction.run(null, () => {
    knobs.label = "b"
  })
  relaunch(divNode, knobs.label)
  await flush()

  t.is(track!.active("keydown"), 1)
  target!.dispatchEvent(new KeyboardEvent("keydown", { key: "a" }))
  t.is(lastLabel, "b")
})

test("handlers: OnKeyDown moves listener when nativeTarget changes", async t => {
  const knobs = Transaction.run(null, () => new HandlerKnobs())
  const hostA = rememberEl(document.createElement("div"))
  const hostB = rememberEl(document.createElement("div"))
  const trackA = rememberTrack(trackElement(hostA))
  const trackB = rememberTrack(trackElement(hostB))
  await Transaction.run(null, () => {
    knobs.host = hostA
  })

  let divNode!: ReactiveTreeNode<El<HTMLDivElement>>
  mountedHost = document.createElement("div")
  mountedRoot = mountOn(mountedHost, () => {
    divNode = Div({
      key: "keydown-native-move",
      mode: Mode.autonomous,
      signalArgs: knobs.host,
      body() {
        OnKeyDown(() => { /* nop */ }, {
          key: "kd",
          nativeTarget: knobs.host,
        })
      },
    })
  })
  await flush()
  t.is(trackA.active("keydown"), 1)
  t.is(trackB.active("keydown"), 0)

  await Transaction.run(null, () => {
    knobs.host = hostB
  })
  relaunch(divNode, knobs.host)
  await flush()

  t.is(trackA.active("keydown"), 0)
  t.is(trackB.active("keydown"), 1)
})

test("handlers: OnScroll attaches one scroll listener, invokes action, detaches on finalization", async t => {
  let scrolls = 0
  let target: HTMLElement | undefined
  let track: ElementListenerTrack | undefined
  mountedHost = document.createElement("div")
  const mounted = mountOn(mountedHost, () => {
    Div({
      key: "scroll-host",
      mode: Mode.autonomous,
      body() {
        target = this.native
        track = rememberTrack(trackElement(target))
        OnScroll(() => {
          scrolls++
        }, { key: "s", nativeTarget: target })
      },
    })
  })
  mountedRoot = mounted
  await flush()

  t.is(track!.active("scroll"), 1)
  t.truthy(target)
  target!.dispatchEvent(new Event("scroll"))
  t.is(scrolls, 1)

  destroyRoot(mounted)
  mountedRoot = undefined
  await flush()
  t.is(track!.active("scroll"), 0)
})

test("handlers: OnWheel default passive true; removeEventListener has no passive key", async t => {
  let wheels = 0
  let target: HTMLElement | undefined
  let track: ElementListenerTrack | undefined
  mountedHost = document.createElement("div")
  const mounted = mountOn(mountedHost, () => {
    Div({
      key: "wheel-host",
      mode: Mode.autonomous,
      body() {
        target = this.native
        track = rememberTrack(trackElement(target))
        OnWheel(() => {
          wheels++
        }, { key: "w", nativeTarget: target })
      },
    })
  })
  mountedRoot = mounted
  await flush()

  t.is(track!.active("wheel"), 1)
  t.is(track!.lastAddPassive("wheel"), true)

  target!.dispatchEvent(new WheelEvent("wheel", { deltaY: 10, bubbles: true }))
  t.is(wheels, 1)

  destroyRoot(mounted)
  mountedRoot = undefined
  await flush()
  t.is(track!.active("wheel"), 0)
  t.is(track!.lastRemoveHadPassiveKey("wheel"), false)
  t.is(track!.lastRemoveCapture("wheel"), false)
})

test("handlers: OnWheel passive:false attaches non-passive listener", async t => {
  let track: ElementListenerTrack | undefined
  mountedHost = document.createElement("div")
  mountedRoot = mountOn(mountedHost, () => {
    Div({
      key: "wheel-np",
      mode: Mode.autonomous,
      body() {
        const e = this.native
        track = rememberTrack(trackElement(e))
        OnWheel(() => { /* nop */ }, { key: "w", nativeTarget: e, passive: false })
      },
    })
  })
  await flush()
  t.is(track!.active("wheel"), 1)
  t.is(track!.lastAddPassive("wheel"), false)
})

test("buttonSensor: listen(true) has no pointermove until successful press; move clears on up", async t => {
  const el = rememberEl(document.createElement("div"))
  el.dataForSensor.button = "btn"
  const track = rememberTrack(trackElement(el))

  await arm(() => {
    useV2Sensors(el); void el.sensors.button
  })
  t.is(track.active("pointerdown"), 1)
  t.is(track.active("pointermove"), 0)

  stubHitTest([el])

  const down = pointerOn("pointerdown", el, {
    pointerId: 1,
    clientX: 10,
    clientY: 10,
    buttons: 1,
  })
  el.dispatchEvent(down)
  await flush()

  t.is(el.sensors.button.state, ButtonState.pressed)
  t.is(track.active("pointermove"), 1)

  const up = pointerOn("pointerup", el, {
    pointerId: 1,
    clientX: 12,
    clientY: 12,
    buttons: 0,
  })
  el.dispatchEvent(up)
  await flush()
  t.is(track.active("pointermove"), 0)
})

test("buttonSensor: pointerdown without button payload does not attach pointermove", async t => {
  const el = rememberEl(document.createElement("div"))
  const track = rememberTrack(trackElement(el))
  await arm(() => {
    useV2Sensors(el); void el.sensors.button
  })

  Object.defineProperty(document, "elementsFromPoint", {
    configurable: true,
    writable: true,
    value: () => [el],
  })

  const down = pointerOn("pointerdown", el, {
    pointerId: 2,
    clientX: 1,
    clientY: 1,
    buttons: 1,
  })
  el.dispatchEvent(down)
  await flush()
  t.is(track.active("pointermove"), 0)
})

test("wheelSensor: skips elementsFromPoint when path has no dataForSensor.wheel", async t => {
  const el = rememberEl(document.createElement("div"))
  const spy = rememberSpy(spyFn(() => [el, document.body]))
  Object.defineProperty(document, "elementsFromPoint", {
    configurable: true,
    writable: true,
    value: spy,
  })

  await arm(() => {
    useV2Sensors(el); void el.sensors.wheel
  })

  const ev = withComposedPath(
    new WheelEvent("wheel", {
      bubbles: true,
      clientX: 5,
      clientY: 5,
      deltaY: 20,
    }),
    [el, document.body, document],
  )
  el.dispatchEvent(ev)
  await flush()

  t.is(spy.callCount, 0)
  t.is(el.sensors.wheel.target, undefined)
  t.is(el.sensors.wheel.deltaY, 20)
})

test("wheelSensor: calls elementsFromPoint when path publishes dataForSensor.wheel", async t => {
  const el = rememberEl(document.createElement("div"))
  el.dataForSensor.wheel = "payload"
  const spy = rememberSpy(spyFn(() => [el, document.body]))
  Object.defineProperty(document, "elementsFromPoint", {
    configurable: true,
    writable: true,
    value: spy,
  })

  await arm(() => {
    useV2Sensors(el); void el.sensors.wheel
  })

  const ev = withComposedPath(
    new WheelEvent("wheel", {
      bubbles: true,
      clientX: 5,
      clientY: 5,
      deltaY: 8,
    }),
    [el, document.body, document],
  )
  el.dispatchEvent(ev)
  await flush()

  t.true(spy.callCount > 0)
  t.is(el.sensors.wheel.target, "payload")
})

test("handlers: OnWheel resolves host via findMatchingHost when nativeTarget omitted", async t => {
  let wheels = 0
  let target: HTMLElement | undefined
  let track: ElementListenerTrack | undefined
  mountedHost = document.createElement("div")
  mountedRoot = mountOn(mountedHost, () => {
    Div({
      key: "wheel-auto-host",
      mode: Mode.autonomous,
      body() {
        target = this.native
        track = rememberTrack(trackElement(target))
        OnWheel(() => {
          wheels++
        }, { key: "w" })
      },
    })
  })
  await flush()

  t.is(track!.active("wheel"), 1)
  target!.dispatchEvent(new WheelEvent("wheel", { deltaY: 1, bubbles: true }))
  t.is(wheels, 1)
})

test("handlers: OnScroll resolves host via findMatchingHost when nativeTarget omitted", async t => {
  let scrolls = 0
  let target: HTMLElement | undefined
  let track: ElementListenerTrack | undefined
  mountedHost = document.createElement("div")
  mountedRoot = mountOn(mountedHost, () => {
    Div({
      key: "scroll-auto-host",
      mode: Mode.autonomous,
      body() {
        target = this.native
        track = rememberTrack(trackElement(target))
        OnScroll(() => {
          scrolls++
        }, { key: "s" })
      },
    })
  })
  await flush()

  t.is(track!.active("scroll"), 1)
  target!.dispatchEvent(new Event("scroll"))
  t.is(scrolls, 1)
})

test("handlers: OnWheel refreshes action on setup without reattaching listener", async t => {
  const knobs = Transaction.run(null, () => new HandlerKnobs())
  let lastLabel = ""
  let target: HTMLElement | undefined
  let track: ElementListenerTrack | undefined
  let divNode!: ReactiveTreeNode<El<HTMLDivElement>>
  mountedHost = document.createElement("div")
  mountedRoot = mountOn(mountedHost, () => {
    divNode = Div({
      key: "wheel-action-refresh",
      mode: Mode.autonomous,
      signalArgs: knobs.label,
      body() {
        target = this.native
        if (track === undefined) {
          track = rememberTrack(trackElement(target))
        }
        const label = knobs.label
        OnWheel(() => {
          lastLabel = label
        }, { key: "w", nativeTarget: target })
      },
    })
  })
  await flush()
  t.is(track!.active("wheel"), 1)

  target!.dispatchEvent(new WheelEvent("wheel", { deltaY: 1, bubbles: true }))
  t.is(lastLabel, "a")

  await Transaction.run(null, () => {
    knobs.label = "b"
  })
  relaunch(divNode, knobs.label)
  await flush()

  t.is(track!.active("wheel"), 1)
  target!.dispatchEvent(new WheelEvent("wheel", { deltaY: 1, bubbles: true }))
  t.is(lastLabel, "b")
})

test("handlers: OnWheel reattaches when passive flips", async t => {
  const knobs = Transaction.run(null, () => new HandlerKnobs())
  let target: HTMLElement | undefined
  let track: ElementListenerTrack | undefined
  let divNode!: ReactiveTreeNode<El<HTMLDivElement>>
  mountedHost = document.createElement("div")
  mountedRoot = mountOn(mountedHost, () => {
    divNode = Div({
      key: "wheel-passive-flip",
      mode: Mode.autonomous,
      signalArgs: knobs.passive,
      body() {
        target = this.native
        if (track === undefined) {
          track = rememberTrack(trackElement(target))
        }
        OnWheel(() => { /* nop */ }, {
          key: "w",
          nativeTarget: target,
          passive: knobs.passive,
        })
      },
    })
  })
  await flush()
  t.is(track!.lastAddPassive("wheel"), true)

  await Transaction.run(null, () => {
    knobs.passive = false
  })
  relaunch(divNode, knobs.passive)
  await flush()

  t.is(track!.active("wheel"), 1)
  t.is(track!.lastAddPassive("wheel"), false)
  t.is(track!.lastRemoveHadPassiveKey("wheel"), false)
})

test("handlers: OnWheel moves listener when nativeTarget changes", async t => {
  const knobs = Transaction.run(null, () => new HandlerKnobs())
  const hostA = rememberEl(document.createElement("div"))
  const hostB = rememberEl(document.createElement("div"))
  const trackA = rememberTrack(trackElement(hostA))
  const trackB = rememberTrack(trackElement(hostB))
  await Transaction.run(null, () => {
    knobs.host = hostA
  })

  let divNode!: ReactiveTreeNode<El<HTMLDivElement>>
  mountedHost = document.createElement("div")
  mountedRoot = mountOn(mountedHost, () => {
    divNode = Div({
      key: "wheel-native-move",
      mode: Mode.autonomous,
      signalArgs: knobs.host,
      body() {
        OnWheel(() => { /* nop */ }, {
          key: "w",
          nativeTarget: knobs.host,
        })
      },
    })
  })
  await flush()
  t.is(trackA.active("wheel"), 1)
  t.is(trackB.active("wheel"), 0)

  await Transaction.run(null, () => {
    knobs.host = hostB
  })
  relaunch(divNode, knobs.host)
  await flush()

  t.is(trackA.active("wheel"), 0)
  t.is(trackB.active("wheel"), 1)
})

test("handlers: OnScroll moves listener when nativeTarget changes", async t => {
  const knobs = Transaction.run(null, () => new HandlerKnobs())
  const hostA = rememberEl(document.createElement("div"))
  const hostB = rememberEl(document.createElement("div"))
  const trackA = rememberTrack(trackElement(hostA))
  const trackB = rememberTrack(trackElement(hostB))
  await Transaction.run(null, () => {
    knobs.host = hostA
  })

  let divNode!: ReactiveTreeNode<El<HTMLDivElement>>
  mountedHost = document.createElement("div")
  mountedRoot = mountOn(mountedHost, () => {
    divNode = Div({
      key: "scroll-native-move",
      mode: Mode.autonomous,
      signalArgs: knobs.host,
      body() {
        OnScroll(() => { /* nop */ }, {
          key: "s",
          nativeTarget: knobs.host,
        })
      },
    })
  })
  await flush()
  t.is(trackA.active("scroll"), 1)
  t.is(trackB.active("scroll"), 0)

  await Transaction.run(null, () => {
    knobs.host = hostB
  })
  relaunch(divNode, knobs.host)
  await flush()

  t.is(trackA.active("scroll"), 0)
  t.is(trackB.active("scroll"), 1)
})

test("onClick: attaches click by default; detaches on finalization", async t => {
  let clicks = 0
  let target: HTMLElement | undefined
  let track: ElementListenerTrack | undefined
  mountedHost = document.createElement("div")
  const mounted = mountOn(mountedHost, () => {
    Div({
      key: "click-host",
      mode: Mode.autonomous,
      body() {
        target = this.native
        track = rememberTrack(trackElement(target))
        OnClick(() => {
          clicks++
        }, { key: "c", nativeTarget: target })
      },
    })
  })
  mountedRoot = mounted
  await flush()

  t.is(track!.active("click"), 1)
  t.is(track!.active("auxclick"), 0)
  target!.dispatchEvent(new MouseEvent("click", { bubbles: true, button: 0 }))
  t.is(clicks, 1)

  destroyRoot(mounted)
  mountedRoot = undefined
  await flush()
  t.is(track!.active("click"), 0)
})

test("onClick: signalArgs refreshes action on setup without reattaching click", async t => {
  const knobs = Transaction.run(null, () => new HandlerKnobs())
  let lastLabel = ""
  let target: HTMLElement | undefined
  let track: ElementListenerTrack | undefined
  let divNode!: ReactiveTreeNode<El<HTMLDivElement>>
  mountedHost = document.createElement("div")
  mountedRoot = mountOn(mountedHost, () => {
    divNode = Div({
      key: "click-action-refresh",
      mode: Mode.autonomous,
      signalArgs: knobs.label,
      body() {
        target = this.native
        if (track === undefined) {
          track = rememberTrack(trackElement(target))
        }
        const label = knobs.label
        OnClick(() => {
          lastLabel = label
        }, { key: "c", nativeTarget: target })
      },
    })
  })
  await flush()
  t.is(track!.active("click"), 1)

  target!.dispatchEvent(new MouseEvent("click", { bubbles: true, button: 0 }))
  t.is(lastLabel, "a")

  await Transaction.run(null, () => {
    knobs.label = "b"
  })
  relaunch(divNode, knobs.label)
  await flush()

  t.is(track!.active("click"), 1)
  target!.dispatchEvent(new MouseEvent("click", { bubbles: true, button: 0 }))
  t.is(lastLabel, "b")
})

test("onClick: signalArgs buttons left→both attaches auxclick; left→right swaps listeners", async t => {
  const knobs = Transaction.run(null, () => new HandlerKnobs())
  let target: HTMLElement | undefined
  let track: ElementListenerTrack | undefined
  let divNode!: ReactiveTreeNode<El<HTMLDivElement>>
  mountedHost = document.createElement("div")
  mountedRoot = mountOn(mountedHost, () => {
    divNode = Div({
      key: "click-buttons-flip",
      mode: Mode.autonomous,
      signalArgs: knobs.buttons,
      body() {
        target = this.native
        if (track === undefined) {
          track = rememberTrack(trackElement(target))
        }
        OnClick(() => { /* nop */ }, {
          key: "c",
          nativeTarget: target,
          buttons: knobs.buttons,
        })
      },
    })
  })
  await flush()
  t.is(track!.active("click"), 1)
  t.is(track!.active("auxclick"), 0)

  await Transaction.run(null, () => {
    knobs.buttons = "both"
  })
  relaunch(divNode, knobs.buttons)
  await flush()
  t.is(track!.active("click"), 1)
  t.is(track!.active("auxclick"), 1)

  await Transaction.run(null, () => {
    knobs.buttons = "right"
  })
  relaunch(divNode, knobs.buttons)
  await flush()
  t.is(track!.active("click"), 0)
  t.is(track!.active("auxclick"), 1)
})

test("onClick: signalArgs moves click listener when nativeTarget changes", async t => {
  const knobs = Transaction.run(null, () => new HandlerKnobs())
  const hostA = rememberEl(document.createElement("div"))
  const hostB = rememberEl(document.createElement("div"))
  const trackA = rememberTrack(trackElement(hostA))
  const trackB = rememberTrack(trackElement(hostB))
  await Transaction.run(null, () => {
    knobs.host = hostA
  })

  let divNode!: ReactiveTreeNode<El<HTMLDivElement>>
  mountedHost = document.createElement("div")
  mountedRoot = mountOn(mountedHost, () => {
    divNode = Div({
      key: "click-native-move",
      mode: Mode.autonomous,
      signalArgs: knobs.host,
      body() {
        OnClick(() => { /* nop */ }, {
          key: "c",
          nativeTarget: knobs.host,
        })
      },
    })
  })
  await flush()
  t.is(trackA.active("click"), 1)
  t.is(trackB.active("click"), 0)

  await Transaction.run(null, () => {
    knobs.host = hostB
  })
  relaunch(divNode, knobs.host)
  await flush()

  t.is(trackA.active("click"), 0)
  t.is(trackB.active("click"), 1)
})

test("onClick: stale action refresh proves signalArgs drives handler setup", async t => {
  const knobs = Transaction.run(null, () => new HandlerKnobs())
  let lastLabel = ""
  let target: HTMLElement | undefined
  let divNode!: ReactiveTreeNode<El<HTMLDivElement>>
  mountedHost = document.createElement("div")
  mountedRoot = mountOn(mountedHost, () => {
    divNode = Div({
      key: "click-action-via-handler-signalArgs",
      mode: Mode.autonomous,
      signalArgs: "stable-div-args",
      body() {
        target = this.native
        const label = knobs.label
        OnClick(() => {
          lastLabel = label
        }, { key: "c", nativeTarget: target })
      },
    })
  })
  await flush()

  target!.dispatchEvent(new MouseEvent("click", { bubbles: true, button: 0 }))
  t.is(lastLabel, "a")

  await Transaction.run(null, () => {
    knobs.label = "b"
  })
  relaunch(divNode, "force-div-setup-again")
  await flush()

  target!.dispatchEvent(new MouseEvent("click", { bubbles: true, button: 0 }))
  t.is(lastLabel, "b")
})

test("buttonSensor: successful press calls setPointerCapture; up releases move listener", async t => {
  const el = rememberEl(document.createElement("div"))
  el.dataForSensor.button = "btn"
  const track = rememberTrack(trackElement(el))
  const captureSpy = rememberSpy(spyMethod(el, "setPointerCapture"))
  const releaseSpy = rememberSpy(spyMethod(el, "releasePointerCapture"))
  rememberSpy(spyMethod(el, "hasPointerCapture", () => true))
  stubHitTest([el])

  await arm(() => {
    useV2Sensors(el); void el.sensors.button
  })

  el.dispatchEvent(pointerOn("pointerdown", el, { pointerId: 7, buttons: 1 }))
  await flush()
  t.is(el.sensors.button.state, ButtonState.pressed)
  t.is(captureSpy.callCount, 1)
  t.is(captureSpy.calls[0][0], 7)
  t.is(track.active("pointermove"), 1)

  el.dispatchEvent(pointerOn("pointerup", el, { pointerId: 7, buttons: 0 }))
  await flush()
  t.is(el.sensors.button.state, ButtonState.released)
  t.is(track.active("pointermove"), 0)
  t.is(releaseSpy.callCount, 1)
  t.is(releaseSpy.calls[0][0], 7)
})

test("buttonSensor: pointermove while pressed enters selecting; up clears move", async t => {
  const el = rememberEl(document.createElement("div"))
  el.dataForSensor.button = "btn"
  const track = rememberTrack(trackElement(el))
  stubHitTest([el])

  await arm(() => {
    useV2Sensors(el); void el.sensors.button
  })

  el.dispatchEvent(pointerOn("pointerdown", el, { pointerId: 1, buttons: 1 }))
  await flush()
  t.is(el.sensors.button.state, ButtonState.pressed)

  el.dispatchEvent(pointerOn("pointermove", el, {
    pointerId: 1,
    buttons: 1,
    clientX: 20,
    clientY: 24,
  }))
  await flush()
  t.is(el.sensors.button.state, ButtonState.selecting)
  t.is(el.sensors.button.positionX, 20)
  t.is(el.sensors.button.positionY, 24)
  t.is(track.active("pointermove"), 1)

  el.dispatchEvent(pointerOn("pointerup", el, {
    pointerId: 1,
    buttons: 0,
    clientX: 20,
    clientY: 24,
  }))
  await flush()
  t.is(el.sensors.button.state, ButtonState.released)
  t.is(track.active("pointermove"), 0)
})

test("buttonSensor: Escape while pressed cancels and detaches pointermove", async t => {
  const el = rememberEl(document.createElement("div"))
  el.dataForSensor.button = "btn"
  const track = rememberTrack(trackElement(el))
  stubHitTest([el])

  await arm(() => {
    useV2Sensors(el); void el.sensors.button
  })

  el.dispatchEvent(pointerOn("pointerdown", el, { pointerId: 1, buttons: 1 }))
  await flush()
  t.is(track.active("pointermove"), 1)

  el.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
  await flush()
  t.is(el.sensors.button.state, ButtonState.released)
  t.is(track.active("pointermove"), 0)
})

test("buttonSensor: lostpointercapture while pressed cancels and detaches pointermove", async t => {
  const el = rememberEl(document.createElement("div"))
  el.dataForSensor.button = "btn"
  const track = rememberTrack(trackElement(el))
  stubHitTest([el])

  await arm(() => {
    useV2Sensors(el); void el.sensors.button
  })

  el.dispatchEvent(pointerOn("pointerdown", el, { pointerId: 3, buttons: 1 }))
  await flush()
  t.is(track.active("pointermove"), 1)

  el.dispatchEvent(pointerOn("lostpointercapture", el, { pointerId: 3, buttons: 0 }))
  await flush()
  t.is(el.sensors.button.state, ButtonState.released)
  t.is(track.active("pointermove"), 0)
})

test("buttonSensor: listen(false) during press detaches ephemeral pointermove", async t => {
  const el = rememberEl(document.createElement("div"))
  el.dataForSensor.button = "btn"
  const track = rememberTrack(trackElement(el))
  stubHitTest([el])

  await arm(() => {
    useV2Sensors(el); void el.sensors.button
  })

  el.dispatchEvent(pointerOn("pointerdown", el, { pointerId: 1, buttons: 1 }))
  await flush()
  t.is(track.active("pointermove"), 1)

  await arm(() => {
    useV2Sensors(el)
    el.sensors.button.listen(false)
  })
  t.is(track.active("pointermove"), 0)
  t.is(track.active("pointerdown"), 0)
})

test("wheelSensor: picks innermost wheel payload present under pointer", async t => {
  const outer = rememberEl(document.createElement("div"))
  const inner = document.createElement("div")
  outer.appendChild(inner)
  outer.dataForSensor.wheel = "outer"
  inner.dataForSensor.wheel = "inner"
  const spy = rememberSpy(spyFn(() => [inner, outer, document.body]))
  Object.defineProperty(document, "elementsFromPoint", {
    configurable: true,
    writable: true,
    value: spy,
  })

  await arm(() => {
    useV2Sensors(outer); void outer.sensors.wheel
  })

  const ev = withComposedPath(
    new WheelEvent("wheel", { bubbles: true, clientX: 1, clientY: 1, deltaX: 3, deltaY: 9 }),
    [inner, outer, document.body, document],
  )
  outer.dispatchEvent(ev)
  await flush()

  t.true(spy.callCount > 0)
  t.is(outer.sensors.wheel.target, "inner")
  t.is(outer.sensors.wheel.deltaX, 3)
  t.is(outer.sensors.wheel.deltaY, 9)
})

test("wheelSensor: full path yields undefined target when publisher not under pointer", async t => {
  const el = rememberEl(document.createElement("div"))
  el.dataForSensor.wheel = "payload"
  const spy = rememberSpy(spyFn(() => [document.body]))
  Object.defineProperty(document, "elementsFromPoint", {
    configurable: true,
    writable: true,
    value: spy,
  })

  await arm(() => {
    useV2Sensors(el); void el.sensors.wheel
  })

  const ev = withComposedPath(
    new WheelEvent("wheel", { bubbles: true, clientX: 2, clientY: 2, deltaY: 4 }),
    [el, document.body, document],
  )
  el.dispatchEvent(ev)
  await flush()

  t.true(spy.callCount > 0)
  t.is(el.sensors.wheel.target, undefined)
  t.is(el.sensors.wheel.deltaY, 4)
})

test("scrollSensor: updates x/y from element scrollLeft/scrollTop", async t => {
  const el = rememberEl(document.createElement("div"))
  Object.defineProperty(el, "scrollLeft", { configurable: true, value: 15, writable: true })
  Object.defineProperty(el, "scrollTop", { configurable: true, value: 42, writable: true })

  await arm(() => {
    useV2Sensors(el); void el.sensors.scroll
  })

  el.dispatchEvent(new Event("scroll", { bubbles: true }))
  await flush()

  t.is(el.sensors.scroll.x, 15)
  t.is(el.sensors.scroll.y, 42)
})

test("pointerSensor: listen(true) has no pointermove until successful press; move clears on up", async t => {
  const el = rememberEl(document.createElement("div"))
  el.dataForSensor.click = "click-token"
  const track = rememberTrack(trackElement(el))
  stubHitTest([el])

  await arm(() => {
    useV2Sensors(el); void el.sensors.pointer
  })
  t.is(track.active("pointerdown"), 1)
  t.is(track.active("pointermove"), 0)

  el.dispatchEvent(pointerOn("pointerdown", el, { pointerId: 1, buttons: 1 }))
  await flush()
  t.is(track.active("pointermove"), 1)

  el.dispatchEvent(pointerOn("pointerup", el, { pointerId: 1, buttons: 0 }))
  await flush()
  t.is(track.active("pointermove"), 0)
})

test("pointerSensor: middle-button pointerdown does not attach pointermove", async t => {
  const el = rememberEl(document.createElement("div"))
  el.dataForSensor.click = "click-token"
  const track = rememberTrack(trackElement(el))
  stubHitTest([el])

  await arm(() => {
    useV2Sensors(el); void el.sensors.pointer
  })

  el.dispatchEvent(pointerOn("pointerdown", el, {
    pointerId: 2,
    button: 1,
    buttons: 4,
  }))
  await flush()
  t.is(track.active("pointermove"), 0)
})

test("pointerSensor: pointermove during press updates immediate positions; reset clears immediate and hot", async t => {
  const el = rememberEl(document.createElement("div"))
  el.dataForSensor.click = "click-token"
  const track = rememberTrack(trackElement(el))
  stubHitTest([el])

  await arm(() => {
    useV2Sensors(el); void el.sensors.pointer
  })
  const pointerSensor = el.sensors.pointer
  t.false(Number.isFinite(pointerSensor.immediatePositionX))
  t.false(Number.isFinite(pointerSensor.hotPositionX))

  el.dispatchEvent(pointerOn("pointerdown", el, {
    pointerId: 1,
    buttons: 1,
    clientX: 10,
    clientY: 10,
  }))
  await flush()
  t.is(track.active("pointermove"), 1)

  el.dispatchEvent(pointerOn("pointermove", el, {
    pointerId: 1,
    buttons: 1,
    clientX: 40,
    clientY: 50,
  }))
  await flush()
  t.is(pointerSensor.immediatePositionX, 40)
  t.is(pointerSensor.immediatePositionY, 50)

  el.dispatchEvent(pointerOn("pointerup", el, {
    pointerId: 1,
    buttons: 0,
    clientX: 40,
    clientY: 50,
  }))
  await flush()
  t.is(track.active("pointermove"), 0)
  t.false(Number.isFinite(pointerSensor.immediatePositionX))
  t.false(Number.isFinite(pointerSensor.hotPositionY))
  t.false(Number.isFinite(pointerSensor.hotPositionX))
})

test("pointerSensor: Escape while pressed cancels and detaches pointermove", async t => {
  const el = rememberEl(document.createElement("div"))
  el.dataForSensor.click = "click-token"
  const track = rememberTrack(trackElement(el))
  stubHitTest([el])

  await arm(() => {
    useV2Sensors(el); void el.sensors.pointer
  })

  el.dispatchEvent(pointerOn("pointerdown", el, { pointerId: 1, buttons: 1 }))
  await flush()
  t.is(track.active("pointermove"), 1)

  el.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
  await flush()
  t.is(track.active("pointermove"), 0)
})

test("pointerSensor: lostpointercapture while pressed cancels and detaches pointermove", async t => {
  const el = rememberEl(document.createElement("div"))
  el.dataForSensor.click = "click-token"
  const track = rememberTrack(trackElement(el))
  stubHitTest([el])

  await arm(() => {
    useV2Sensors(el); void el.sensors.pointer
  })

  el.dispatchEvent(pointerOn("pointerdown", el, { pointerId: 3, buttons: 1 }))
  await flush()
  t.is(track.active("pointermove"), 1)

  el.dispatchEvent(pointerOn("lostpointercapture", el, { pointerId: 3, buttons: 0 }))
  await flush()
  t.is(track.active("pointermove"), 0)
})

test("pointerSensor: listen(false) during press detaches ephemeral pointermove", async t => {
  const el = rememberEl(document.createElement("div"))
  el.dataForSensor.click = "click-token"
  const track = rememberTrack(trackElement(el))
  stubHitTest([el])

  await arm(() => {
    useV2Sensors(el); void el.sensors.pointer
  })

  el.dispatchEvent(pointerOn("pointerdown", el, { pointerId: 1, buttons: 1 }))
  await flush()
  t.is(track.active("pointermove"), 1)

  await arm(() => {
    useV2Sensors(el)
    el.sensors.pointer.listen(false)
  })
  t.is(track.active("pointermove"), 0)
  t.is(track.active("pointerdown"), 0)
})
