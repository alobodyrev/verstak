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
import {
  Button,
  ButtonModelBase,
  Checkbox,
  Toggle,
  ToggleModelBase,
  composeToggleModel,
} from "verstak/v2"
import type { El } from "../../source/core/El.js"
import { destroyRoot, flush, mountOn } from "../helpers/harness.js"
import { trackElement } from "../helpers/listeners.js"

class ExtraButtonModel extends ButtonModelBase {
  extra: number

  constructor() {
    super({ label: "x" })
    this.extra = 0
  }

  override click(): void {
    super.click()
    this.extra++
  }
}

class ExtraToggleModel extends ToggleModelBase {
  flips: number

  constructor() {
    super({ label: "t" })
    this.flips = 0
  }

  override toggle(): void {
    super.toggle()
    this.flips++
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

test("Toggle click flips checked then runs action; auxclick does not", async t => {
  let seen = false
  const model = Transaction.run(null, () => composeToggleModel({
    label: "t",
    action() {
      seen = model.checked
    },
  }))
  t.false(model.checked)

  const target = await mountControl(capture => {
    Toggle({
      key: "toggle",
      preparation() {
        this.model = model
        capture(this.native)
      },
    })
  })

  t.is(indicatorText(target), "○")
  target.dispatchEvent(new MouseEvent("click", { bubbles: true, button: 0 }))
  await flush()
  t.true(model.checked)
  t.true(seen)
  t.is(indicatorText(target), "●")

  target.dispatchEvent(new MouseEvent("auxclick", { bubbles: true, button: 2 }))
  t.true(model.checked)
})

test("Checkbox uses the toggle model with a checkbox glyph", async t => {
  let actions = 0
  const model = Transaction.run(null, () => composeToggleModel({
    action() {
      actions++
    },
  }))

  const target = await mountControl(capture => {
    Checkbox({
      key: "checkbox",
      preparation() {
        this.model = model
        capture(this.native)
      },
    })
  })

  t.is(indicatorText(target), "☐")
  target.dispatchEvent(new MouseEvent("click", { bubbles: true, button: 0 }))
  await flush()
  t.true(model.checked)
  t.is(actions, 1)
  t.is(indicatorText(target), "☑")
})

test("Button and Toggle call overridden model methods", async t => {
  const buttonModel = Transaction.run(null, () => new ExtraButtonModel())
  const toggleModel = Transaction.run(null, () => new ExtraToggleModel())

  const button = await mountControl(capture => {
    Button({
      key: "btn",
      preparation() {
        this.model = buttonModel
        capture(this.native)
      },
    })
  })
  button.dispatchEvent(new MouseEvent("click", { bubbles: true, button: 0 }))
  t.true(buttonModel.clicked)
  t.is(buttonModel.extra, 1)

  destroyRoot(mountedRoot!)
  mountedRoot = undefined
  mountedHost?.remove()
  mountedHost = undefined
  await flush()

  const toggle = await mountControl(capture => {
    Toggle({
      key: "toggle",
      preparation() {
        this.model = toggleModel
        capture(this.native)
      },
    })
  })
  toggle.dispatchEvent(new MouseEvent("click", { bubbles: true, button: 0 }))
  t.true(toggleModel.checked)
  t.is(toggleModel.flips, 1)
})

test("Button click listener detaches on finalization", async t => {
  let actions = 0
  const model = Transaction.run(null, () => {
    const created = new ExtraButtonModel()
    created.action = () => {
      actions++
    }
    return created
  })
  let track: ReturnType<typeof trackElement> | undefined

  const target = await mountControl(capture => {
    Button({
      key: "btn",
      preparation() {
        this.model = model
        capture(this.native)
        if (track === undefined) {
          track = trackElement(this.native)
        }
      },
    })
  })

  t.is(track!.active("click"), 1)
  t.is(track!.active("auxclick"), 0)

  destroyRoot(mountedRoot!)
  mountedRoot = undefined
  await flush()

  t.is(track!.active("click"), 0)
  target.dispatchEvent(new MouseEvent("click", { bubbles: true, button: 0 }))
  t.is(actions, 0)
  t.false(model.clicked)
  track!.restore()
})

function indicatorText(host: HTMLElement): string {
  const indicator = host.querySelector("span")
  if (indicator instanceof HTMLElement) {
    return indicator.innerText
  }
  return ""
}

async function mountControl(
  render: (capture: (native: HTMLElement) => void) => void,
): Promise<HTMLElement> {
  let target: HTMLElement | undefined
  mountedHost = document.createElement("div")
  mountedRoot = mountOn(mountedHost, () => {
    render(native => {
      target = native
    })
  })
  await flush()
  if (target === undefined) {
    throw new Error("control host was not mounted")
  }
  return target
}
