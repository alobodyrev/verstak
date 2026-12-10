// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import test from "ava"
import "verstak/html"
import {
  arm,
  destroyRoot,
  disposeSensors,
  flush,
  mountOn,
  useV2Sensors,
} from "../helpers/harness.js"
import { trackElement } from "../helpers/listeners.js"

test("lifecycle: PointerSensor listen(false) removes what listen(true) added, and a second listen(true) does not double", async t => {
  // pointermove is ephemeral: attached only during press/drag, not on listen(true).
  const types = ["pointerdown", "pointerup", "lostpointercapture", "keydown"]
  const el = document.createElement("div")
  document.body.appendChild(el)
  const track = trackElement(el)
  try {
    await arm(() => { useV2Sensors(el); void el.sensors.pointer })
    for (const type of types) {
      t.is(track.active(type), 1, type)
    }
    t.is(track.active("pointermove"), 0)

    await arm(() => {
    useV2Sensors(el)
    el.sensors.pointer.listen(false) })
    for (const type of types) {
      t.is(track.active(type), 0, type)
    }
    t.is(track.active("pointermove"), 0)

    const again = document.createElement("div")
    document.body.appendChild(again)
    const trackAgain = trackElement(again)
    try {
      await arm(() => {
        useV2Sensors(again); void again.sensors.pointer
        again.sensors.pointer.listen(true)
      })
      for (const type of types) {
        t.is(trackAgain.active(type), 1, type)
      }
      t.is(trackAgain.active("pointermove"), 0)
    }
    finally {
      trackAgain.restore()
      again.remove()
    }
  }
  finally {
    track.restore()
    el.remove()
  }
})

test("lifecycle: HoverSensor listen(false) removes what listen(true) added, and a second listen(true) does not double", async t => {
  // pointermove is not attached: hover membership uses enter/over/leave only.
  const types = ["pointerenter", "pointerover", "pointerleave"]
  const el = document.createElement("div")
  document.body.appendChild(el)
  const track = trackElement(el)
  try {
    await arm(() => { useV2Sensors(el); void el.sensors.hover })
    for (const type of types) {
      t.is(track.active(type), 1, type)
    }
    t.is(track.active("pointermove"), 0)

    await arm(() => {
    useV2Sensors(el)
    el.sensors.hover.listen(false) })
    for (const type of types) {
      t.is(track.active(type), 0, type)
    }
    t.is(track.active("pointermove"), 0)

    const again = document.createElement("div")
    document.body.appendChild(again)
    const trackAgain = trackElement(again)
    try {
      await arm(() => {
        useV2Sensors(again); void again.sensors.hover
        again.sensors.hover.listen(true)
      })
      for (const type of types) {
        t.is(trackAgain.active(type), 1, type)
      }
      t.is(trackAgain.active("pointermove"), 0)
    }
    finally {
      trackAgain.restore()
      again.remove()
    }
  }
  finally {
    track.restore()
    el.remove()
  }
})

test("lifecycle: HoverSensor isHovered via enter/leave without idle pointermove", async t => {
  const el = document.createElement("div")
  document.body.appendChild(el)
  const track = trackElement(el)
  try {
    await arm(() => { useV2Sensors(el); void el.sensors.hover })
    t.is(track.active("pointermove"), 0)
    const hover = el.sensors.hover
    t.false(hover.isHovered)

    await arm(() => {
      el.dispatchEvent(new PointerEvent("pointerenter", { bubbles: false }))
    })
    t.true(hover.isHovered)

    await arm(() => {
      el.dispatchEvent(new PointerEvent("pointerleave", { bubbles: false }))
    })
    t.false(hover.isHovered)
  }
  finally {
    track.restore()
    el.remove()
  }
})

test("lifecycle: ButtonSensor listen(false) removes what listen(true) added, and a second listen(true) does not double", async t => {
  // pointermove is ephemeral: attached only during press/selecting, not on listen(true).
  const types = ["pointerdown", "pointerup", "lostpointercapture", "keydown"]
  const el = document.createElement("div")
  document.body.appendChild(el)
  const track = trackElement(el)
  try {
    await arm(() => { useV2Sensors(el); void el.sensors.button })
    for (const type of types) {
      t.is(track.active(type), 1, type)
    }
    t.is(track.active("pointermove"), 0)

    await arm(() => {
    useV2Sensors(el)
    el.sensors.button.listen(false) })
    for (const type of types) {
      t.is(track.active(type), 0, type)
    }
    t.is(track.active("pointermove"), 0)

    const again = document.createElement("div")
    document.body.appendChild(again)
    const trackAgain = trackElement(again)
    try {
      await arm(() => {
        useV2Sensors(again); void again.sensors.button
        again.sensors.button.listen(true)
      })
      for (const type of types) {
        t.is(trackAgain.active(type), 1, type)
      }
      t.is(trackAgain.active("pointermove"), 0)
    }
    finally {
      trackAgain.restore()
      again.remove()
    }
  }
  finally {
    track.restore()
    el.remove()
  }
})

test("lifecycle: KeyboardSensor listen(false) removes element keys and window blur, and a second listen(true) does not double", async t => {
  const el = document.createElement("div")
  document.body.appendChild(el)
  const track = trackElement(el)
  const windowTrack = trackElement(window)
  try {
    await arm(() => { useV2Sensors(el); void el.sensors.keyboard })
    t.is(track.active("keydown"), 1)
    t.is(track.active("keyup"), 1)
    t.is(windowTrack.active("blur"), 1)

    await arm(() => {
    useV2Sensors(el)
    el.sensors.keyboard.listen(false) })
    t.is(track.active("keydown"), 0)
    t.is(track.active("keyup"), 0)
    t.is(windowTrack.active("blur"), 0)

    const again = document.createElement("div")
    document.body.appendChild(again)
    const trackAgain = trackElement(again)
    try {
      await arm(() => {
        useV2Sensors(again); void again.sensors.keyboard
        again.sensors.keyboard.listen(true)
      })
      t.is(trackAgain.active("keydown"), 1)
      t.is(trackAgain.active("keyup"), 1)
      t.is(windowTrack.active("blur"), 1)
    }
    finally {
      trackAgain.restore()
      again.remove()
    }
  }
  finally {
    track.restore()
    windowTrack.restore()
    el.remove()
  }
})

test("lifecycle: FocusSensor listen(false) removes what listen(true) added, and a second listen(true) does not double", async t => {
  const types = ["focusin", "focusout", "mousedown"]
  const el = document.createElement("div")
  document.body.appendChild(el)
  const track = trackElement(el)
  try {
    await arm(() => { useV2Sensors(el); void el.sensors.focus })
    for (const type of types) {
      t.is(track.active(type), 1, type)
    }

    await arm(() => {
    useV2Sensors(el)
    el.sensors.focus.listen(false) })
    for (const type of types) {
      t.is(track.active(type), 0, type)
    }

    const again = document.createElement("div")
    document.body.appendChild(again)
    const trackAgain = trackElement(again)
    try {
      await arm(() => {
        useV2Sensors(again); void again.sensors.focus
        again.sensors.focus.listen(true)
      })
      for (const type of types) {
        t.is(trackAgain.active(type), 1, type)
      }
    }
    finally {
      trackAgain.restore()
      again.remove()
    }
  }
  finally {
    track.restore()
    el.remove()
  }
})

test("lifecycle: WheelSensor listen(false) removes the same listener by capture, and a second listen(true) does not double", async t => {
  const el = document.createElement("div")
  const track = trackElement(el)
  await arm(() => { useV2Sensors(el); void el.sensors.wheel })
  t.is(track.active("wheel"), 1)

  await arm(() => {
    useV2Sensors(el)
    el.sensors.wheel.listen(false) })
  t.is(track.active("wheel"), 0)
  // removeEventListener matches capture only; passive is add-only (AddEventListenerOptions).
  t.is(track.lastRemovePassive("wheel"), false)

  const again = document.createElement("div")
  const trackAgain = trackElement(again)
  await arm(() => {
    useV2Sensors(again); void again.sensors.wheel
    again.sensors.wheel.listen(true)
  })
  t.is(trackAgain.active("wheel"), 1)
})

test("lifecycle: ScrollSensor listen(false) removes the same listener by capture, and a second listen(true) does not double", async t => {
  const el = document.createElement("div")
  const track = trackElement(el)
  await arm(() => { useV2Sensors(el); void el.sensors.scroll })
  t.is(track.active("scroll"), 1)

  await arm(() => {
    useV2Sensors(el)
    el.sensors.scroll.listen(false) })
  t.is(track.active("scroll"), 0)
  // removeEventListener matches capture only; passive is add-only.
  t.is(track.lastRemovePassive("scroll"), false)

  const again = document.createElement("div")
  const trackAgain = trackElement(again)
  await arm(() => {
    useV2Sensors(again); void again.sensors.scroll
    again.sensors.scroll.listen(true)
  })
  t.is(trackAgain.active("scroll"), 1)
})

test("lifecycle: HtmlDragSensor listen(false) removes what listen(true) added, and a second listen(true) does not double", async t => {
  const types = ["dragstart", "drag", "dragenter", "dragleave", "dragover", "drop", "dragend"]
  const el = document.createElement("div")
  const track = trackElement(el)
  await arm(() => { useV2Sensors(el); void el.sensors.htmlDrag })
  for (const type of types) {
    t.is(track.active(type), 1, type)
  }

  await arm(() => {
    useV2Sensors(el)
    el.sensors.htmlDrag.listen(false) })
  for (const type of types) {
    t.is(track.active(type), 0, type)
  }

  const again = document.createElement("div")
  const trackAgain = trackElement(again)
  await arm(() => {
    useV2Sensors(again); void again.sensors.htmlDrag
    again.sensors.htmlDrag.listen(true)
  })
  for (const type of types) {
    t.is(trackAgain.active(type), 1, type)
  }
})

test("lifecycle: sensors dispose removes created listeners including keyboard window blur", async t => {
  const el = document.createElement("div")
  document.body.appendChild(el)
  const track = trackElement(el)
  const windowTrack = trackElement(window)
  try {
    await arm(() => {
      useV2Sensors(el); void el.sensors.pointer
      useV2Sensors(el); void el.sensors.keyboard
      useV2Sensors(el); void el.sensors.focus
    })
    t.is(track.active("pointerdown"), 1)
    t.is(windowTrack.active("blur"), 1)
    t.is(track.active("focusin"), 1)

    await arm(() => { disposeSensors(el) })
    t.is(track.active("pointerdown"), 0)
    t.is(track.active("pointermove"), 0)
    t.is(track.active("keydown"), 0)
    t.is(track.active("keyup"), 0)
    t.is(windowTrack.active("blur"), 0)
    t.is(track.active("focusin"), 0)
    t.is(track.active("focusout"), 0)
    t.is(track.active("mousedown"), 0)
  }
  finally {
    track.restore()
    windowTrack.restore()
    el.remove()
  }
})

test("lifecycle: WebDriver destruction removes listeners of the owned element", async t => {
  // Legacy WebDriver.runFinalization needs a real ReactiveTreeNode (basis chain).
  // Source used a stub node with runDestruction; here we mount via StaticDriver and finalize.
  const el = document.createElement("div")
  const track = trackElement(el)
  try {
    await arm(() => { useV2Sensors(el); void el.sensors.focus })
    t.is(track.active("focusin"), 1)
    t.is(track.active("mousedown"), 1)

    const root = mountOn(el, () => { /* host owns native el */ })
    destroyRoot(root)
    await flush()
    t.is(track.active("focusin"), 0)
    t.is(track.active("focusout"), 0)
    t.is(track.active("mousedown"), 0)
  }
  finally {
    track.restore()
    el.remove()
  }
})
