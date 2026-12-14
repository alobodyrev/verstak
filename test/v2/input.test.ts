// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import test from "ava"
import "verstak/html"
import { Transaction } from "reactronic"
import type { ReactiveTreeNode } from "reactronic"
import { Input, InputModelBase, composeInputModel } from "verstak/v2"
import type { FocusModel } from "../../source/core/sensors/FocusSensor.js"
import type { El } from "../../source/core/El.js"
import { destroyRoot, flush, mountOn } from "../helpers/harness.js"

class ExtraInputModel extends InputModelBase<string> {
  applies: number
  picks: number

  constructor() {
    super({ text: "a", options: ["alpha", "beta"] })
    this.applies = 0
    this.picks = 0
  }

  override applyText(text: string): void {
    super.applyText(text)
    this.applies++
  }

  override select(option: string): void {
    super.select(option)
    this.picks++
  }
}

let mountedRoot: ReactiveTreeNode<El<HTMLElement>> | undefined
let mountedHost: HTMLElement | undefined

test.afterEach.always(() => {
  if (mountedRoot !== undefined) {
    destroyRoot(mountedRoot)
    mountedRoot = undefined
  }
  mountedHost?.remove()
  mountedHost = undefined
})

test("InputModel API omits focus callbacks and keeps isEditMode reactive", t => {
  const model = Transaction.run(null, () => composeInputModel({
    text: "seed",
    isEditMode: true,
  }))
  t.false("onFocusIn" in model)
  t.false("onFocusOut" in model)
  t.is(model.isEditMode, true)
  Transaction.run(null, () => {
    model.isEditMode = false
  })
  t.is(model.isEditMode, false)
})

test("Input commits text on Enter and ignores other keys unless hot", async t => {
  const model = Transaction.run(null, () => composeInputModel({ text: "old" }))
  const host = await mountInput(model)
  const field = fieldOf(host)
  t.true(host.className.length > 0)
  t.true(field.className.length > 0)
  field.innerText = "next"

  field.dispatchEvent(new KeyboardEvent("keyup", { key: "x", bubbles: true }))
  await flush()
  t.is(model.text, "old")

  field.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }))
  field.dispatchEvent(new KeyboardEvent("keyup", { key: "Enter", bubbles: true }))
  await flush()
  t.is(model.text, "next")
})

test("Input hot text commits on keyup", async t => {
  const model = Transaction.run(null, () => composeInputModel({ text: "old", isHotText: true }))
  const host = await mountInput(model)
  const field = fieldOf(host)
  field.innerText = "live"
  field.dispatchEvent(new KeyboardEvent("keyup", { key: "e", bubbles: true }))
  await flush()
  t.is(model.text, "live")
})

test("Input calls overridden applyText and select", async t => {
  const model = Transaction.run(null, () => new ExtraInputModel())
  const host = await mountInput(model)
  const field = fieldOf(host)
  field.innerText = "typed"
  field.dispatchEvent(new KeyboardEvent("keyup", { key: "Enter", bubbles: true }))
  await flush()
  t.is(model.text, "typed")
  t.is(model.applies, 1)

  await Transaction.run(null, () => {
    model.isEditMode = true
  })
  await flush()
  const option = findByText(host, "beta")
  option.dispatchEvent(new MouseEvent("click", { bubbles: true, button: 0 }))
  await flush()
  t.is(model.selected, "beta")
  t.is(model.picks, 1)
})

test("native Input keeps HTMLInputElement and external focus model", async t => {
  const focus: FocusModel = Transaction.run(null, () => ({
    isEditMode: false,
  }))
  class NativeHostModel extends InputModelBase {
    focus: FocusModel
    constructor() {
      super({ text: "seed" })
      this.focus = focus
    }
  }
  const model = Transaction.run(null, () => new NativeHostModel())
  let host: HTMLElement | undefined
  mountedHost = document.createElement("div")
  mountedRoot = mountOn(mountedHost, () => {
    Input({
      key: "native-input",
      preparation() {
        this.model = model as never
        host = this.native
      },
    }, {
      native: true,
      resolveFocus: m => (m as NativeHostModel).focus,
      configureField(el, m) {
        el.native.value = m.text
      },
    }, element => element.model as NativeHostModel)
  })
  await flush()
  t.true(host instanceof HTMLElement)
  t.is(host!.tagName, "SECTION")
  const field = host!.querySelector("input")
  t.true(field instanceof HTMLInputElement)
  t.is(field!.value, "seed")
  t.is(field!.dataForSensor.focus, focus)
  t.is(host!.querySelector("[contenteditable='true']"), null)
})

test("Input key listeners detach on finalization", async t => {
  const counts = new WeakMap<EventTarget, Map<string, number>>()
  const origAdd = Element.prototype.addEventListener
  const origRemove = Element.prototype.removeEventListener
  Element.prototype.addEventListener = function(
    this: EventTarget,
    type: string,
    listener: EventListenerOrEventListenerObject | null,
    options?: boolean | AddEventListenerOptions,
  ): void {
    bump(counts, this, type, 1)
    origAdd.call(this, type, listener as EventListenerOrEventListenerObject, options)
  }
  Element.prototype.removeEventListener = function(
    this: EventTarget,
    type: string,
    listener: EventListenerOrEventListenerObject | null,
    options?: boolean | EventListenerOptions,
  ): void {
    bump(counts, this, type, -1)
    origRemove.call(this, type, listener as EventListenerOrEventListenerObject, options)
  }

  try {
    const model = Transaction.run(null, () => composeInputModel({ text: "x" }))
    const host = await mountInput(model)
    const field = fieldOf(host)
    t.is(countOf(counts, field, "keydown"), 1)
    t.is(countOf(counts, field, "keyup"), 1)

    destroyRoot(mountedRoot!)
    mountedRoot = undefined
    await flush()

    t.is(countOf(counts, field, "keydown"), 0)
    t.is(countOf(counts, field, "keyup"), 0)
    field.innerText = "gone"
    field.dispatchEvent(new KeyboardEvent("keyup", { key: "Enter", bubbles: true }))
    t.is(model.text, "x")
  }
  finally {
    Element.prototype.addEventListener = origAdd
    Element.prototype.removeEventListener = origRemove
  }
})

function fieldOf(host: HTMLElement): HTMLElement {
  const nodes = host.querySelectorAll("*")
  for (const node of nodes) {
    if (node instanceof HTMLElement && node.contentEditable === "true") {
      return node
    }
  }
  throw new Error("input field was not mounted")
}

function findByText(root: HTMLElement, text: string): HTMLElement {
  const nodes = root.querySelectorAll("*")
  for (const node of nodes) {
    if (node instanceof HTMLElement && (node.innerText === text || node.textContent === text)) {
      return node
    }
  }
  throw new Error(`missing option ${text}`)
}

function bump(
  counts: WeakMap<EventTarget, Map<string, number>>,
  target: EventTarget,
  type: string,
  delta: number,
): void {
  let bag = counts.get(target)
  if (bag === undefined) {
    bag = new Map()
    counts.set(target, bag)
  }
  bag.set(type, (bag.get(type) ?? 0) + delta)
}

function countOf(
  counts: WeakMap<EventTarget, Map<string, number>>,
  target: EventTarget,
  type: string,
): number {
  return counts.get(target)?.get(type) ?? 0
}

async function mountInput(model: InputModelBase): Promise<HTMLElement> {
  let target: HTMLElement | undefined
  mountedHost = document.createElement("div")
  mountedRoot = mountOn(mountedHost, () => {
    Input({
      key: "input",
      preparation() {
        this.model = model
        target = this.native
      },
    })
  })
  await flush()
  if (target === undefined) {
    throw new Error("input host was not mounted")
  }
  return target
}
