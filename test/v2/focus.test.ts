// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import test from "ava"
import "verstak/html"
import {
  Mode,
  RxObject,
  ToggleRef,
  Transaction,
  launch,
} from "reactronic"
import { OnFocus } from "../../source/core/sensors/Handlers.js"
import type { FocusModel, FocusSensor } from "../../source/v2/sensors/FocusSensor.js"
import { Div } from "verstak/html"
import { arm, flush, spyFn, spyMethod,
  useV2Sensors } from "../helpers/harness.js"
import { mouse } from "../helpers/events.js"

function focusModel(label: string): FocusModel & {
  label: string
  onFocusIn: ReturnType<typeof spyFn<[FocusSensor], void>>
  onFocusOut: ReturnType<typeof spyFn<[FocusSensor], void>>
} {
  return {
    label,
    isEditMode: false,
    onFocusIn: spyFn<[FocusSensor], void>(),
    onFocusOut: spyFn<[FocusSensor], void>(),
  }
}

function focusModelPlain(label: string): FocusModel & { label: string } {
  return { label, isEditMode: false }
}

test("focusin on focus host sets isEditMode and activeData; leaving clears previous", async t => {
  const root = document.createElement("div")
  document.body.appendChild(root)
  const a = focusModel("a")
  const b = focusModel("b")
  const hostA = document.createElement("div")
  const hostB = document.createElement("div")
  hostA.tabIndex = 0
  hostB.tabIndex = 0
  hostA.dataForSensor.focus = a
  hostB.dataForSensor.focus = b
  root.append(hostA, hostB)

  await arm(() => {
    useV2Sensors(root); void root.sensors.focus
  })

  hostA.focus()
  await flush()
  t.true(a.isEditMode)
  t.true(a.onFocusIn.callCount > 0)
  t.is(root.sensors.focus.activeData, a)

  hostB.focus()
  await flush()
  t.false(a.isEditMode)
  t.true(a.onFocusOut.callCount > 0)
  t.true(b.isEditMode)
  t.true(b.onFocusIn.callCount > 0)
  t.is(root.sensors.focus.activeData, b)

  root.remove()
})

test("catchChildrenFocus: child without payload activates parent focus model", async t => {
  const root = document.createElement("div")
  document.body.appendChild(root)
  const hostModel = focusModel("host")
  const host = document.createElement("div")
  const child = document.createElement("input")
  host.dataForSensor.focus = hostModel
  host.dataForSensor.catchChildrenFocus = true
  host.appendChild(child)
  root.appendChild(host)

  await arm(() => {
    useV2Sensors(root); void root.sensors.focus
  })

  child.focus()
  await flush()
  t.true(hostModel.isEditMode)
  t.is(root.sensors.focus.activeData, hostModel)

  root.remove()
})

test("focusin without focus payload clears activeData / isEditMode", async t => {
  const root = document.createElement("div")
  document.body.appendChild(root)
  const model = focusModel("m")
  const host = document.createElement("div")
  const bare = document.createElement("div")
  host.tabIndex = 0
  bare.tabIndex = 0
  host.dataForSensor.focus = model
  root.append(host, bare)

  await arm(() => {
    useV2Sensors(root); void root.sensors.focus
  })

  host.focus()
  await flush()
  t.true(model.isEditMode)

  bare.focus()
  await flush()
  t.false(model.isEditMode)
  t.is(root.sensors.focus.activeData, undefined)

  root.remove()
})

test("window boundary on focusin stops focus list at first window", async t => {
  const root = document.createElement("div")
  document.body.appendChild(root)
  const winA = { id: "A" }
  const winB = { id: "B" }
  const inner = focusModel("inner")
  const outer = focusModel("outer")
  const innerEl = document.createElement("div")
  const outerEl = document.createElement("div")
  innerEl.tabIndex = 0
  innerEl.dataForSensor.focus = inner
  innerEl.dataForSensor.window = winA
  outerEl.dataForSensor.focus = outer
  outerEl.dataForSensor.window = winB
  outerEl.appendChild(innerEl)
  root.appendChild(outerEl)

  await arm(() => {
    useV2Sensors(root); void root.sensors.focus
  })

  innerEl.focus()
  await flush()
  t.is(root.sensors.focus.activeData, inner)
  t.is(root.sensors.window.activeData, winA)
  t.false(outer.isEditMode)

  root.remove()
})

test("document blur restore uses default focus on sensor root", async t => {
  const root = document.createElement("div")
  document.body.appendChild(root)
  const fallback = focusModel("fallback")
  const panel = focusModel("panel")
  root.dataForSensor.focus = fallback
  const host = document.createElement("div")
  host.tabIndex = 0
  host.dataForSensor.focus = panel
  root.appendChild(host)

  await arm(() => {
    useV2Sensors(root); void root.sensors.focus
  })

  host.focus()
  await flush()
  t.true(panel.isEditMode)

  host.blur()
  await flush()
  t.true(fallback.isEditMode)

  root.remove()
})

test("focusout with non-null relatedTarget does not run document-blur restore", async t => {
  const root = document.createElement("div")
  document.body.appendChild(root)
  const fallback = focusModel("fallback")
  const a = focusModel("a")
  const b = focusModel("b")
  root.dataForSensor.focus = fallback
  const hostA = document.createElement("div")
  const hostB = document.createElement("div")
  hostA.tabIndex = 0
  hostB.tabIndex = 0
  hostA.dataForSensor.focus = a
  hostB.dataForSensor.focus = b
  root.append(hostA, hostB)

  await arm(() => {
    useV2Sensors(root); void root.sensors.focus
  })

  hostA.focus()
  await flush()
  t.true(a.isEditMode)
  fallback.isEditMode = false

  hostB.focus()
  await flush()
  t.false(fallback.isEditMode)
  t.true(b.isEditMode)

  root.remove()
})

test("context stack toggles onContextIn / onContextOut", async t => {
  const root = document.createElement("div")
  document.body.appendChild(root)
  const ctxOwner = { flag: false }
  const toggle = new ToggleRef(ctxOwner, "flag", true, false)
  ctxOwner.flag = false
  const onIn = spyFn()
  const onOut = spyFn()
  const ctx = {
    contextToggle: toggle,
    onContextIn: onIn,
    onContextOut: onOut,
  }
  const model = focusModel("m")
  const host = document.createElement("div")
  host.tabIndex = 0
  host.dataForSensor.focus = model
  host.dataForSensor.context = ctx
  const bare = document.createElement("div")
  bare.tabIndex = 0
  root.append(host, bare)

  await arm(() => {
    useV2Sensors(root); void root.sensors.focus
  })

  host.focus()
  await flush()
  t.true(onIn.callCount > 0)
  t.true(ctxOwner.flag)

  bare.focus()
  await flush()
  t.true(onOut.callCount > 0)
  t.false(ctxOwner.flag)

  root.remove()
})

test("mousedown without tabindex promotes edit mode and preventDefault", async t => {
  const root = document.createElement("div")
  document.body.appendChild(root)
  const model = focusModel("sheet")
  const host = document.createElement("div")
  host.dataForSensor.focus = model
  root.appendChild(host)

  await arm(() => {
    useV2Sensors(root); void root.sensors.focus
  })

  const ev = mouse([host, root])
  const prevented = spyMethod(ev, "preventDefault")
  root.dispatchEvent(ev)
  await flush()

  t.true(model.isEditMode)
  t.true(prevented.callCount > 0)

  root.remove()
})

test("mousedown with tabindex>=0 does not intervene", async t => {
  const root = document.createElement("div")
  document.body.appendChild(root)
  const model = focusModel("panel")
  const host = document.createElement("div")
  host.tabIndex = 0
  host.dataForSensor.focus = model
  root.appendChild(host)

  await arm(() => {
    useV2Sensors(root); void root.sensors.focus
  })

  const ev = mouse([host, root])
  const prevented = spyMethod(ev, "preventDefault")
  root.dispatchEvent(ev)
  await flush()

  t.false(model.isEditMode)
  t.is(prevented.callCount, 0)

  root.remove()
})

test("mousedown on textarea (native editable, tabindex 0) does not intervene", async t => {
  const root = document.createElement("div")
  document.body.appendChild(root)
  const model = focusModel("editor")
  const host = document.createElement("div")
  const area = document.createElement("textarea")
  host.dataForSensor.focus = model
  host.appendChild(area)
  root.appendChild(host)

  await arm(() => {
    useV2Sensors(root); void root.sensors.focus
  })

  const ev = mouse([area, host, root])
  const prevented = spyMethod(ev, "preventDefault")
  root.dispatchEvent(ev)
  await flush()

  t.is(prevented.callCount, 0)
  t.false(model.isEditMode)

  root.remove()
})

test("focusin updates WindowSensor; previous popupToggle turns off", async t => {
  const root = document.createElement("div")
  document.body.appendChild(root)
  const overlayState = { open: true }
  const toggle = new ToggleRef(overlayState, "open", true, false)
  overlayState.open = true
  const winOverlay = { popupToggle: toggle }
  const winRoot = { id: "root" }

  const overlayEl = document.createElement("div")
  overlayEl.tabIndex = 0
  overlayEl.dataForSensor.focus = focusModel("overlay")
  overlayEl.dataForSensor.window = winOverlay

  const rootEl = document.createElement("div")
  rootEl.tabIndex = 0
  rootEl.dataForSensor.focus = focusModel("root-focused")
  rootEl.dataForSensor.window = winRoot

  root.append(overlayEl, rootEl)

  await arm(() => {
    useV2Sensors(root); void root.sensors.focus
  })

  overlayEl.focus()
  await flush()
  t.is(root.sensors.window.activeData, winOverlay)

  rootEl.focus()
  await flush()
  t.is(root.sensors.window.activeData, winRoot)
  t.false(overlayState.open)

  root.remove()
})

test("nested focus payloads: activeData is the focused element with focus payload", async t => {
  const root = document.createElement("div")
  document.body.appendChild(root)
  const outer = focusModel("outer")
  const inner = focusModel("inner")
  const outerEl = document.createElement("div")
  const innerEl = document.createElement("div")
  outerEl.dataForSensor.focus = outer
  innerEl.dataForSensor.focus = inner
  innerEl.tabIndex = 0
  outerEl.appendChild(innerEl)
  root.appendChild(outerEl)

  await arm(() => {
    useV2Sensors(root); void root.sensors.focus
  })

  innerEl.focus()
  await flush()
  t.is(root.sensors.focus.activeData, inner)
  t.true(inner.isEditMode)
  t.false(outer.isEditMode)

  root.remove()
})

class RxFocusModel extends RxObject implements FocusModel {
  isEditMode = false
}

test("default OnFocus setup with isEditMode false calls blur()", async t => {
  const model = Transaction.run(null, () => new RxFocusModel())
  const host = document.createElement("div")
  host.tabIndex = 0
  document.body.appendChild(host)
  const focusSpy = spyMethod(host, "focus")
  const blurSpy = spyMethod(host, "blur")

  launch(() => {
    Div({
      mode: Mode.default,
      key: "OnFocusHostBlur",
      body: () => {
        OnFocus(host, model, undefined, "onfocus-blur")
      },
    })
  })
  await flush()
  t.true(blurSpy.callCount > 0)
  t.is(focusSpy.callCount, 0)
  host.remove()
})

test("default OnFocus setup with isEditMode true calls focus()", async t => {
  const model = Transaction.run(null, () => new RxFocusModel())
  Transaction.run(null, () => {
    model.isEditMode = true
  })
  const host = document.createElement("div")
  host.tabIndex = 0
  document.body.appendChild(host)
  const focusSpy = spyMethod(host, "focus")
  const blurSpy = spyMethod(host, "blur")

  launch(() => {
    Div({
      mode: Mode.default,
      key: "OnFocusHostFocus",
      body: () => {
        OnFocus(host, model, undefined, "onfocus-focus")
      },
    })
  })
  await flush()
  t.true(focusSpy.callCount > 0)
  t.is(blurSpy.callCount, 0)
  host.remove()
})

test("custom switchEditMode is used instead of focus/blur", async t => {
  const model = Transaction.run(null, () => new RxFocusModel())
  Transaction.run(null, () => {
    model.isEditMode = true
  })
  const host = document.createElement("div")
  host.tabIndex = 0
  document.body.appendChild(host)
  const switcher = spyFn()
  const focusSpy = spyMethod(host, "focus")

  launch(() => {
    Div({
      mode: Mode.default,
      key: "OnFocusCustom",
      body: () => {
        OnFocus(host, model, switcher, "custom-focuser")
      },
    })
  })
  await flush()
  t.true(switcher.callCount > 0)
  t.is(focusSpy.callCount, 0)
  host.remove()
})

test("catchChildrenFocus keeps host edit mode when child input focuses", async t => {
  const root = document.createElement("div")
  document.body.appendChild(root)
  const hostModel = focusModelPlain("host")
  const hostEl = document.createElement("div")
  const input = document.createElement("input")
  hostEl.dataForSensor.focus = hostModel
  hostEl.dataForSensor.catchChildrenFocus = true
  hostEl.appendChild(input)
  root.appendChild(hostEl)

  await arm(() => {
    useV2Sensors(root); void root.sensors.focus
  })

  input.focus()
  await flush()
  t.true(hostModel.isEditMode)
  t.is(root.sensors.focus.activeData, hostModel)

  root.remove()
})

test("tabIndex=-1 host with focus+window on one model", async t => {
  const root = document.createElement("div")
  document.body.appendChild(root)
  const settings = focusModelPlain("settings")
  const win = { id: "settings-window" }
  const el = document.createElement("div")
  el.tabIndex = -1
  el.dataForSensor.focus = settings
  el.dataForSensor.window = win
  root.appendChild(el)

  await arm(() => {
    useV2Sensors(root); void root.sensors.focus
  })

  el.focus()
  await flush()
  t.true(settings.isEditMode)
  t.is(root.sensors.window.activeData, win)

  const other = focusModelPlain("other")
  const sheet = document.createElement("div")
  sheet.dataForSensor.focus = other
  root.appendChild(sheet)
  const ev = mouse([sheet, root])
  root.dispatchEvent(ev)
  await flush()
  t.true(other.isEditMode)

  root.remove()
})

test("mousedown on host without tabindex sets edit mode", async t => {
  const root = document.createElement("div")
  document.body.appendChild(root)
  const editor = focusModelPlain("table-editor")
  const tableHost = document.createElement("div")
  tableHost.dataForSensor.focus = editor
  root.appendChild(tableHost)

  await arm(() => {
    useV2Sensors(root); void root.sensors.focus
  })

  const ev = mouse([tableHost, root])
  const prevented = spyMethod(ev, "preventDefault")
  root.dispatchEvent(ev)
  await flush()

  t.true(editor.isEditMode)
  t.true(prevented.callCount > 0)

  root.remove()
})

test("tabIndex=0 host + default OnFocus focus/blur", async t => {
  class Editor extends RxObject implements FocusModel {
    isEditMode = false
  }
  const editor = Transaction.run(null, () => new Editor())
  const root = document.createElement("div")
  document.body.appendChild(root)
  const panel = document.createElement("div")
  panel.tabIndex = 0
  panel.dataForSensor.focus = editor
  root.appendChild(panel)

  await arm(() => {
    useV2Sensors(root); void root.sensors.focus
  })

  panel.focus()
  await flush()
  t.true(editor.isEditMode)
  t.is(root.sensors.focus.activeData, editor)

  const focusSpy = spyMethod(panel, "focus")
  const blurSpy = spyMethod(panel, "blur")
  Transaction.run(null, () => {
    editor.isEditMode = true
  })
  launch(() => {
    Div({
      mode: Mode.default,
      key: "DefaultOnFocusPanel",
      body: () => {
        OnFocus(panel, editor, undefined, "panel-focuser")
      },
    })
  })
  await flush()
  t.true(focusSpy.callCount > 0)
  t.is(blurSpy.callCount, 0)

  root.remove()
})

test("EditorHost: custom OnFocus switcher + textarea child without leaf focus payload", async t => {
  class Editor extends RxObject implements FocusModel {
    isEditMode = false
  }
  const editor = Transaction.run(null, () => new Editor())
  const root = document.createElement("div")
  document.body.appendChild(root)
  const host = document.createElement("div")
  const area = document.createElement("textarea")
  host.appendChild(area)
  root.appendChild(host)

  const switcher = spyFn((m: FocusModel) => {
    if (m.isEditMode) {
      area.focus()
    }
    else if (document.activeElement instanceof HTMLElement && host.contains(document.activeElement)) {
      document.activeElement.blur()
    }
  })

  await arm(() => {
    useV2Sensors(root); void root.sensors.focus
  })

  area.focus()
  await flush()
  t.is(root.sensors.focus.activeData, undefined)

  Transaction.run(null, () => {
    editor.isEditMode = true
  })
  launch(() => {
    Div({
      mode: Mode.default,
      key: "EditorHost",
      body: () => {
        OnFocus(host, editor as never, switcher as never, "CustomFocuser")
      },
    })
  })
  await flush()
  t.true(switcher.callCount > 0)

  root.remove()
})

test("document blur restores root dataForSensor.focus", async t => {
  const root = document.createElement("div")
  document.body.appendChild(root)
  const rootEditor = focusModelPlain("root-focused-editor")
  root.dataForSensor.focus = rootEditor

  const panel = document.createElement("div")
  const panelEditor = focusModelPlain("panel")
  panel.tabIndex = 0
  panel.dataForSensor.focus = panelEditor
  root.appendChild(panel)

  await arm(() => {
    useV2Sensors(root); void root.sensors.focus
  })

  panel.focus()
  await flush()
  t.true(panelEditor.isEditMode)

  panel.blur()
  await flush()
  t.true(rootEditor.isEditMode)

  root.remove()
})
