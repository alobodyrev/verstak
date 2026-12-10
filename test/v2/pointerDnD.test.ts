// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import test from "ava"
import "verstak/html"
import { Transaction } from "reactronic"
import {
  DRAGGING_THRESHOLD_PX,
  exceedsDraggingThreshold,
} from "../../source/v2/sensors/PointerDnD.js"
import { PointerSensor } from "../../source/v2/sensors/PointerSensor.js"
import {
  arm,
  ensurePointerCaptureStubs,
  flush,
  spyMethod,
  useV2Sensors
} from "../helpers/harness.js"
import { trackElement } from "../helpers/listeners.js"
import { pointer, pointerOn, stubHitTest } from "../helpers/events.js"

test("exceedsDraggingThreshold matches DraggingThreshold and strict > per axis", t => {
  t.is(DRAGGING_THRESHOLD_PX, 4)
  t.is(PointerSensor.DraggingThreshold, DRAGGING_THRESHOLD_PX)
  t.false(exceedsDraggingThreshold(0, 0, 4, 0))
  t.true(exceedsDraggingThreshold(0, 0, 5, 0))
  t.false(exceedsDraggingThreshold(0, 0, 3, 3))
  t.true(exceedsDraggingThreshold(0, 0, 5, 5))
})

test.beforeEach(() => {
  ensurePointerCaptureStubs()
})

test("local handle (sensor==publisher): early capture; move on host after leave", async t => {
  const el = document.createElement("div")
  el.style.width = "4px"
  document.body.appendChild(el)
  el.dataForSensor.draggable = "handle-0"
  el.dataForSensor.drag = "handle-0"
  stubHitTest([el])
  const captureSpy = spyMethod(el, "setPointerCapture")
  const track = trackElement(el)

  try {
    await arm(() => {
      useV2Sensors(el); void el.sensors.pointer
    })
    const sensor = el.sensors.pointer

    el.dispatchEvent(pointerOn("pointerdown", el, {
      pointerId: 1,
      buttons: 1,
      clientX: 0,
      clientY: 10,
    }))
    await flush()
    t.is(captureSpy.callCount, 1)
    t.is(captureSpy.calls[0][0], 1)
    t.false(sensor.dragStarted)
    t.is(track.active("pointermove"), 1)

    el.dispatchEvent(pointerOn("pointermove", el, {
      pointerId: 1,
      buttons: 1,
      clientX: 15,
      clientY: 10,
    }))
    await flush()
    t.true(sensor.dragStarted)
    t.is(sensor.dragSource, "handle-0")
  }
  finally {
    captureSpy.mockRestore()
    track.restore()
    el.remove()
  }
})

test("root sensor + child publisher: defer capture", async t => {
  const root = document.createElement("div")
  const child = document.createElement("div")
  root.appendChild(child)
  document.body.appendChild(root)
  child.dataForSensor.draggable = "editor-1"
  child.dataForSensor.drag = { id: "editor-1" }
  stubHitTest([child, root])
  const rootCapture = spyMethod(root, "setPointerCapture")
  const track = trackElement(root)

  try {
    await arm(() => {
      useV2Sensors(root); void root.sensors.pointer
    })
    const sensor = root.sensors.pointer

    const down = pointer("pointerdown", [child, root], {
      pointerId: 2,
      buttons: 1,
      clientX: 10,
      clientY: 10,
    })
    root.dispatchEvent(down)
    await flush()
    t.is(sensor.draggableData, "editor-1")
    t.is(rootCapture.callCount, 0)
    t.is(track.active("pointermove"), 1)

    root.dispatchEvent(pointerOn("pointermove", root, {
      pointerId: 2,
      buttons: 1,
      clientX: 20,
      clientY: 10,
    }))
    await flush()
    t.is(rootCapture.callCount, 1)
    t.is(rootCapture.calls[0][0], 2)
    t.true(sensor.dragStarted)
  }
  finally {
    rootCapture.mockRestore()
    track.restore()
    root.remove()
  }
})

test("up below threshold on local handle: releases early capture; no dragStarted", async t => {
  const el = document.createElement("div")
  document.body.appendChild(el)
  el.dataForSensor.draggable = true
  el.dataForSensor.drag = "thumb"
  const track = trackElement(el)
  stubHitTest([el])
  const captureSpy = spyMethod(el, "setPointerCapture")
  el.hasPointerCapture = (): boolean => true
  const releaseSpy = spyMethod(el, "releasePointerCapture")

  try {
    await arm(() => {
      useV2Sensors(el); void el.sensors.pointer
    })
    const sensor = el.sensors.pointer

    el.dispatchEvent(pointerOn("pointerdown", el, {
      pointerId: 3,
      buttons: 1,
      clientX: 0,
      clientY: 0,
    }))
    await flush()
    t.is(captureSpy.callCount, 1)
    t.is(captureSpy.calls[0][0], 3)
    t.is(track.active("pointermove"), 1)

    el.dispatchEvent(pointerOn("pointerup", el, {
      pointerId: 3,
      buttons: 0,
      clientX: 2,
      clientY: 0,
    }))
    await flush()
    t.false(sensor.dragStarted)
    t.is(track.active("pointermove"), 0)
    t.is(releaseSpy.callCount, 1)
  }
  finally {
    captureSpy.mockRestore()
    releaseSpy.mockRestore()
    track.restore()
    el.remove()
  }
})

test("Escape during pending tryingDragging detaches move", async t => {
  const el = document.createElement("div")
  document.body.appendChild(el)
  el.dataForSensor.draggable = true
  el.dataForSensor.drag = "pending"
  const track = trackElement(el)
  stubHitTest([el])

  try {
    await arm(() => {
      useV2Sensors(el); void el.sensors.pointer
    })

    el.dispatchEvent(pointerOn("pointerdown", el, {
      pointerId: 4,
      buttons: 1,
      clientX: 0,
      clientY: 0,
    }))
    await flush()
    t.is(track.active("pointermove"), 1)

    el.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
    await flush()
    t.is(track.active("pointermove"), 0)
    t.false(el.sensors.pointer.dragStarted)
  }
  finally {
    track.restore()
    el.remove()
  }
})

test("lostpointercapture during pending tryingDragging detaches move", async t => {
  const el = document.createElement("div")
  document.body.appendChild(el)
  el.dataForSensor.draggable = true
  el.dataForSensor.drag = "pending"
  const track = trackElement(el)
  stubHitTest([el])

  try {
    await arm(() => {
      useV2Sensors(el); void el.sensors.pointer
    })

    el.dispatchEvent(pointerOn("pointerdown", el, {
      pointerId: 5,
      buttons: 1,
      clientX: 0,
      clientY: 0,
    }))
    await flush()
    t.is(track.active("pointermove"), 1)

    el.dispatchEvent(pointerOn("lostpointercapture", el, { pointerId: 5, buttons: 0 }))
    await flush()
    t.is(track.active("pointermove"), 0)
  }
  finally {
    track.restore()
    el.remove()
  }
})

test("finish after drag detaches move and releases armed capture", async t => {
  const el = document.createElement("div")
  document.body.appendChild(el)
  el.dataForSensor.draggable = true
  el.dataForSensor.drag = "grid"
  const track = trackElement(el)
  stubHitTest([el])
  el.hasPointerCapture = (): boolean => true
  const releaseSpy = spyMethod(el, "releasePointerCapture")

  try {
    await arm(() => {
      useV2Sensors(el); void el.sensors.pointer
    })

    el.dispatchEvent(pointerOn("pointerdown", el, {
      pointerId: 6,
      buttons: 1,
      clientX: 0,
      clientY: 0,
    }))
    await flush()
    el.dispatchEvent(pointerOn("pointermove", el, {
      pointerId: 6,
      buttons: 1,
      clientX: 10,
      clientY: 0,
    }))
    await flush()
    el.dispatchEvent(pointerOn("pointermove", el, {
      pointerId: 6,
      buttons: 1,
      clientX: 12,
      clientY: 0,
    }))
    await flush()
    t.true(el.sensors.pointer.draggingOver)

    el.dispatchEvent(pointerOn("pointerup", el, {
      pointerId: 6,
      buttons: 0,
      clientX: 12,
      clientY: 0,
    }))
    await flush()
    t.is(track.active("pointermove"), 0)
    t.is(releaseSpy.callCount, 1)
  }
  finally {
    releaseSpy.mockRestore()
    track.restore()
    el.remove()
  }
})

test("intentional releasePointerCapture must not cancel drop via sync lostpointercapture", async t => {
  const el = document.createElement("div")
  document.body.appendChild(el)
  el.dataForSensor.draggable = true
  el.dataForSensor.drag = "surface"
  stubHitTest([el])

  let dropCount = 0
  let cancelCount = 0
  class ProbePointerSensor extends PointerSensor {
    protected override drop(e: PointerEvent): void {
      dropCount++
      super.drop(e)
    }

    protected override cancelDragging(): void {
      cancelCount++
      super.cancelDragging()
    }
  }

  el.hasPointerCapture = (): boolean => true
  spyMethod(el, "releasePointerCapture", (pointerId: number) => {
    el.dispatchEvent(pointerOn("lostpointercapture", el, { pointerId, buttons: 0 }))
  })

  const sensor = await Transaction.run(null, () => {
    const host = document.createElement("div")
    document.body.appendChild(host)
    useV2Sensors(host); void host.sensors.pointer
    const windowSensor = host.sensors.window
    const probe = new ProbePointerSensor(el, windowSensor)
    probe.listen(true)
    host.remove()
    return probe
  })
  await flush()

  try {
    el.dispatchEvent(pointerOn("pointerdown", el, {
      pointerId: 6,
      buttons: 1,
      clientX: 0,
      clientY: 0,
    }))
    await flush()
    el.dispatchEvent(pointerOn("pointermove", el, {
      pointerId: 6,
      buttons: 1,
      clientX: 10,
      clientY: 0,
    }))
    await flush()
    el.dispatchEvent(pointerOn("pointermove", el, {
      pointerId: 6,
      buttons: 1,
      clientX: 12,
      clientY: 0,
    }))
    await flush()

    el.dispatchEvent(pointerOn("pointerup", el, {
      pointerId: 6,
      buttons: 0,
      clientX: 12,
      clientY: 0,
    }))
    await flush()

    t.is(dropCount, 1)
    t.is(cancelCount, 0)
  }
  finally {
    sensor.listen(false)
    el.remove()
  }
})
