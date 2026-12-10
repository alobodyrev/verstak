// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import test from "ava"
import "verstak/html"
import { arm, ensurePointerCaptureStubs, flush,
  useV2Sensors } from "../helpers/harness.js"
import { pointer, stubHitTestFn } from "../helpers/events.js"

test.beforeEach(() => {
  ensurePointerCaptureStubs()
})

test("S1: pointer down without click/draggable skips EFP and does not set root clickable", async t => {
  const el = document.createElement("div")
  document.body.appendChild(el)
  const hitTest = stubHitTestFn(() => [el, document.body])

  await arm(() => {
    useV2Sensors(el); void el.sensors.pointer
  })

  el.dispatchEvent(pointer("pointerdown", [el], { pointerId: 1, buttons: 1 }))
  await flush()

  t.is(hitTest.callCount, 0)
  t.is(el.sensors.pointer.clicking, undefined)
  t.is(el.sensors.pointer.clicked, undefined)
  t.is(el.sensors.pointer.dragSource, undefined)

  el.remove()
})

test("S2: pointer down with click+draggable+drag resolves via EFP", async t => {
  const el = document.createElement("div")
  document.body.appendChild(el)
  el.dataForSensor.click = "c"
  el.dataForSensor.draggable = true
  el.dataForSensor.drag = "grid"
  const hitTest = stubHitTestFn(() => [el, document.body])

  await arm(() => {
    useV2Sensors(el); void el.sensors.pointer
  })

  el.dispatchEvent(pointer("pointerdown", [el], { pointerId: 1, buttons: 1 }))
  await flush()

  t.true(hitTest.callCount > 0)
  t.is(el.sensors.pointer.clicking, "c")
  t.is(el.sensors.pointer.draggableData, true)
  t.is(el.sensors.pointer.dragSource, "grid")

  el.remove()
})

test("S3: updateDragTarget uses intersection — path host + underPointer other drag node", async t => {
  const host = document.createElement("div")
  const drop = document.createElement("div")
  document.body.appendChild(host)
  document.body.appendChild(drop)
  host.dataForSensor.draggable = true
  host.dataForSensor.drag = "source"
  drop.dataForSensor.drag = "target"

  await arm(() => {
    useV2Sensors(host); void host.sensors.pointer
  })

  stubHitTestFn(() => [host, document.body])
  host.dispatchEvent(pointer("pointerdown", [host], { pointerId: 1, buttons: 1, clientX: 0, clientY: 0 }))
  await flush()
  t.is(host.sensors.pointer.dragSource, "source")

  stubHitTestFn(() => [drop, host, document.body])
  host.dispatchEvent(pointer("pointermove", [host], {
    pointerId: 1,
    buttons: 1,
    clientX: 20,
    clientY: 0,
  }))
  await flush()

  host.dispatchEvent(pointer("pointermove", [drop, host], {
    pointerId: 1,
    buttons: 1,
    clientX: 30,
    clientY: 0,
  }))
  await flush()
  t.true(host.sensors.pointer.dragStarted)
  t.is(host.sensors.pointer.dragTarget, "target")

  host.remove()
  drop.remove()
})

test("S4: nested window — click gated; dragSource ignores window", async t => {
  const outer = document.createElement("div")
  const inner = document.createElement("div")
  document.body.appendChild(outer)
  outer.appendChild(inner)
  const winA = { id: "A" }
  const winB = { id: "B" }
  inner.dataForSensor.window = winA
  inner.dataForSensor.click = "inner-click"
  outer.dataForSensor.window = winB
  outer.dataForSensor.drag = "outer-drag"
  outer.dataForSensor.draggable = true

  stubHitTestFn(() => [inner, outer, document.body])

  await arm(() => {
    useV2Sensors(outer); void outer.sensors.pointer
  })

  const down = pointer("pointerdown", [inner, outer], {
    pointerId: 1,
    buttons: 1,
    clientX: 0,
    clientY: 0,
  })
  Object.defineProperty(down, "currentTarget", { configurable: true, get: () => outer })
  outer.dispatchEvent(down)
  await flush()

  t.is(outer.sensors.pointer.clicking, "inner-click")
  t.is(outer.sensors.pointer.dragSource, "outer-drag")
  t.is(outer.sensors.window.activeData, winA)

  outer.dispatchEvent(pointer("pointermove", [inner, outer], {
    pointerId: 1,
    buttons: 1,
    clientX: 10,
    clientY: 0,
  }))
  await flush()
  t.false(outer.sensors.pointer.dragStarted)

  outer.remove()
})

test("S4b: mirrored drag/draggable on inner part arms tryingDragging", async t => {
  const host = document.createElement("div")
  const part = document.createElement("part")
  document.body.appendChild(host)
  host.appendChild(part)
  const drag = { id: "editor-1", name: "Sheet" }
  host.dataForSensor.click = "tab-click"
  host.dataForSensor.draggable = "editor-1"
  host.dataForSensor.drag = drag
  part.dataForSensor.click = host.dataForSensor.click
  part.dataForSensor.draggable = host.dataForSensor.draggable
  part.dataForSensor.drag = host.dataForSensor.drag

  stubHitTestFn(() => [part, host, document.body])

  await arm(() => {
    useV2Sensors(host); void host.sensors.pointer
  })

  host.dispatchEvent(pointer("pointerdown", [part, host], {
    pointerId: 1,
    buttons: 1,
    clientX: 0,
    clientY: 0,
  }))
  await flush()
  host.dispatchEvent(pointer("pointermove", [part, host], {
    pointerId: 1,
    buttons: 1,
    clientX: 10,
    clientY: 0,
  }))
  await flush()

  t.is(host.sensors.pointer.dragSource, drag)
  t.true(host.sensors.pointer.dragStarted)

  host.remove()
})

test("S5: hover over skips EFP without payload; uses EFP intersection when hover on path", async t => {
  const el = document.createElement("div")
  document.body.appendChild(el)
  el.dataForSensor.hover = "h"
  let hitTest = stubHitTestFn(() => [el])

  await arm(() => {
    useV2Sensors(el); void el.sensors.hover
  })

  const over = new PointerEvent("pointerover", { bubbles: true, clientX: 1, clientY: 1 })
  Object.defineProperty(over, "composedPath", { value: () => [el, document.body, document] })
  el.dispatchEvent(over)
  await flush()

  t.true(hitTest.callCount > 0)
  t.is(el.sensors.hover.target, "h")

  const bare = document.createElement("div")
  document.body.appendChild(bare)
  hitTest = stubHitTestFn(() => [bare])
  await arm(() => {
    useV2Sensors(bare); void bare.sensors.hover
  })
  const over2 = new PointerEvent("pointerover", { bubbles: true, clientX: 2, clientY: 2 })
  Object.defineProperty(over2, "composedPath", { value: () => [bare, document.body] })
  bare.dispatchEvent(over2)
  await flush()
  t.is(hitTest.callCount, 0)
  t.is(bare.sensors.hover.target, undefined)

  const parent = document.createElement("div")
  const child = document.createElement("div")
  document.body.appendChild(parent)
  parent.appendChild(child)
  parent.dataForSensor.hover = "parent-only"
  hitTest = stubHitTestFn(() => [child, document.body])
  await arm(() => {
    useV2Sensors(parent); void parent.sensors.hover
  })
  const over3 = new PointerEvent("pointerover", { bubbles: true, clientX: 3, clientY: 3 })
  Object.defineProperty(over3, "composedPath", { value: () => [child, parent, document.body] })
  parent.dispatchEvent(over3)
  await flush()
  t.true(hitTest.callCount > 0)
  t.is(parent.sensors.hover.target, undefined)

  el.remove()
  bare.remove()
  parent.remove()
})

test("S6: button press cheap-path + window on success", async t => {
  const el = document.createElement("div")
  document.body.appendChild(el)
  const win = { id: "btn-win" }
  el.dataForSensor.window = win
  el.dataForSensor.button = "b"
  const hitTest = stubHitTestFn(() => [el, document.body])

  await arm(() => {
    useV2Sensors(el); void el.sensors.button
    useV2Sensors(el); void el.sensors.window
  })

  el.dispatchEvent(pointer("pointerdown", [el], { pointerId: 1, buttons: 1 }))
  await flush()

  t.true(hitTest.callCount > 0)
  t.is(el.sensors.button.originData, "b")
  t.is(el.sensors.window.activeData, win)

  el.remove()
})

test("S6b: button without payload skips EFP and still updates window", async t => {
  const el = document.createElement("div")
  document.body.appendChild(el)
  const win = { id: "empty" }
  el.dataForSensor.window = win
  const hitTest = stubHitTestFn(() => [el])

  await arm(() => {
    useV2Sensors(el); void el.sensors.button
    useV2Sensors(el); void el.sensors.window
  })

  el.dispatchEvent(pointer("pointerdown", [el], { pointerId: 1, buttons: 1 }))
  await flush()

  t.is(hitTest.callCount, 0)
  t.is(el.sensors.button.originData, undefined)
  t.is(el.sensors.window.activeData, win)

  el.remove()
})

test("S7: HtmlDrag start without keys skips EFP; with keys resolves source", async t => {
  const bare = document.createElement("div")
  document.body.appendChild(bare)
  const hitTest = stubHitTestFn(() => [bare])

  await arm(() => {
    useV2Sensors(bare); void bare.sensors.htmlDrag
  })

  function dragStart(path: Element[], clientX: number, clientY: number): Event {
    const ev = new Event("dragstart", { bubbles: true, cancelable: true })
    Object.defineProperty(ev, "clientX", { value: clientX })
    Object.defineProperty(ev, "clientY", { value: clientY })
    Object.defineProperty(ev, "composedPath", { value: () => [...path, document.body] })
    Object.defineProperty(ev, "dataTransfer", { value: null })
    return ev
  }

  bare.dispatchEvent(dragStart([bare], 1, 1))
  await flush()
  t.is(hitTest.callCount, 0)
  t.is(bare.sensors.htmlDrag.dragSource, undefined)

  const el = document.createElement("div")
  document.body.appendChild(el)
  el.dataForSensor.htmlDraggable = "item"
  el.dataForSensor.htmlDrag = "src"
  stubHitTestFn(() => [el, document.body])
  await arm(() => {
    useV2Sensors(el); void el.sensors.htmlDrag
  })
  el.dispatchEvent(dragStart([el], 2, 2))
  await flush()
  t.is(el.sensors.htmlDrag.draggable, "item")
  t.is(el.sensors.htmlDrag.dragSource, "src")

  bare.remove()
  el.remove()
})

test("window-only path activates window without starting press", async t => {
  const el = document.createElement("div")
  document.body.appendChild(el)
  const rootWin = { id: "root" }
  const overlayWin = { id: "overlay" }

  await arm(() => {
    useV2Sensors(el); void el.sensors.pointer
    useV2Sensors(el); void el.sensors.window
    el.sensors.window.setActiveWindow(overlayWin)
  })
  t.is(el.sensors.window.activeData, overlayWin)

  el.dataForSensor.window = rootWin
  const hitTest = stubHitTestFn(() => [el])

  el.dispatchEvent(pointer("pointerdown", [el], { pointerId: 1, buttons: 1 }))
  await flush()

  t.is(el.sensors.pointer.clicking, undefined)
  t.is(el.sensors.window.activeData, rootWin)
  t.is(hitTest.callCount, 0)

  el.remove()
})

test("nested drag publishers: dragSource and retarget on move", async t => {
  const table = document.createElement("div")
  const sizer = document.createElement("div")
  document.body.appendChild(table)
  table.appendChild(sizer)
  table.dataForSensor.click = "surface"
  table.dataForSensor.drag = "grid"
  table.dataForSensor.draggable = "grid"
  sizer.dataForSensor.drag = "sizer"
  sizer.dataForSensor.draggable = true

  stubHitTestFn(() => [sizer, table, document.body])

  await arm(() => {
    useV2Sensors(table); void table.sensors.pointer
  })

  table.dispatchEvent(pointer("pointerdown", [sizer, table], { pointerId: 1, buttons: 1 }))
  await flush()
  t.is(table.sensors.pointer.dragSource, "sizer")
  t.is(table.sensors.pointer.draggableData, true)

  stubHitTestFn(() => [table, document.body])
  table.dispatchEvent(pointer("pointermove", [table], {
    pointerId: 1,
    buttons: 1,
    clientX: 40,
    clientY: 10,
  }))
  await flush()
  t.true(table.sensors.pointer.dragStarted)
  t.is(table.sensors.pointer.dragTarget, "grid")

  table.remove()
})

test("default clickable removed: descendant without token does not press sensor root", async t => {
  const root = document.createElement("div")
  const child = document.createElement("div")
  document.body.appendChild(root)
  root.appendChild(child)

  stubHitTestFn(() => [child, root, document.body])

  await arm(() => {
    useV2Sensors(root); void root.sensors.pointer
  })

  const ev = pointer("pointerdown", [child, root], { pointerId: 1, buttons: 1 })
  Object.defineProperty(ev, "currentTarget", { configurable: true, get: () => root })
  root.dispatchEvent(ev)
  await flush()

  t.is(root.sensors.pointer.clicking, undefined)
  t.is(root.sensors.pointer.dragSource, undefined)

  root.remove()
})
