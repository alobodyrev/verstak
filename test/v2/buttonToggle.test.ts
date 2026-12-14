// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import test from "ava"
import "verstak/html"
import { ReactiveTreeNode, Transaction } from "reactronic"
import {
  Button,
  ButtonModelBase,
  Checkbox,
  Toggle,
  ToggleModelBase,
  composeButtonModel,
  composeToggleModel,
} from "verstak/v2"
import type { El } from "../../source/core/El.js"
import { Div, Span } from "verstak/html"
import { destroyRoot, flush, mountOn, relaunchBody } from "../helpers/harness.js"
import { withComposedPath } from "../helpers/events.js"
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

class OrderedButtonModel extends ButtonModelBase {
  private readonly _onNotify: () => void

  constructor(onNotify: () => void, onAction: () => void) {
    super({ label: "order", action: onAction })
    this._onNotify = onNotify
  }

  override notifyClicked(): void {
    this._onNotify()
    super.notifyClicked()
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

test("Button single click invokes click once and notify before action", async t => {
  const order: string[] = []
  const model = Transaction.run(null, () => new OrderedButtonModel(
    () => { order.push("notify") },
    () => { order.push("action") },
  ))
  const target = await mountControl(capture => {
    Button({
      key: "btn",
      preparation() {
        this.model = model
        capture(this.native)
      },
    })
  })

  target.dispatchEvent(new MouseEvent("click", { bubbles: true, button: 0 }))
  t.deepEqual(order, ["notify", "action"])
  t.true(model.clicked)
})

test("Button click works on part, label, and icon", async t => {
  let actions = 0
  const model = Transaction.run(null, () => composeButtonModel({
    icon: "fa-icon",
    label: "Caption",
    action() {
      actions++
    },
  }))

  const target = await mountControl(capture => {
    Button({
      key: "btn",
      preparation() {
        this.model = model
        capture(this.native)
      },
    })
  })

  const part = target.querySelector("part")
  const label = [...target.querySelectorAll("span")].find(el => el.innerText === "Caption")
  const icon = target.querySelector("el")
  t.true(part instanceof HTMLElement)
  t.true(label instanceof HTMLElement)
  t.true(icon instanceof HTMLElement)

  part!.dispatchEvent(new MouseEvent("click", { bubbles: true, button: 0 }))
  label!.dispatchEvent(new MouseEvent("click", { bubbles: true, button: 0 }))
  icon!.dispatchEvent(new MouseEvent("click", { bubbles: true, button: 0 }))
  t.is(actions, 3)
})

test("nested click token blocks Button HostClick", async t => {
  let actions = 0
  const model = Transaction.run(null, () => composeButtonModel({
    label: "outer",
    action() {
      actions++
    },
  }))
  let nested: HTMLElement | undefined

  const target = await mountControl(capture => {
    Button({
      key: "btn",
      preparation() {
        this.model = model
        this.native.dataForSensor.click = "button"
        capture(this.native)
      },
      body(_el, base) {
        base()
        Div({
          key: "nested",
          preparation() {
            nested = this.native
            this.native.dataForSensor.click = "nested-click"
          },
        })
      },
    })
  })

  const nestedEvent = withComposedPath(
    new MouseEvent("click", { bubbles: true, button: 0 }),
    [nested!, target, document.body, document],
  )
  nested!.dispatchEvent(nestedEvent)
  t.is(actions, 0)

  target.dispatchEvent(new MouseEvent("click", { bubbles: true, button: 0 }))
  t.is(actions, 1)
})

test("Button model replacement updates click recipient; re-render keeps one handler", async t => {
  let firstActions = 0
  let secondActions = 0
  const first = Transaction.run(null, () => composeButtonModel({
    label: "first",
    action() {
      firstActions++
    },
  }))
  const second = Transaction.run(null, () => composeButtonModel({
    label: "second",
    action() {
      secondActions++
    },
  }))
  let track: ReturnType<typeof trackElement> | undefined
  let useSecond = false
  let generation = 0

  const target = await mountControl(capture => {
    Button({
      key: "btn",
      signalArgs: { generation },
      body(_el, base) {
        this.model = useSecond ? second : first
        if (track === undefined) {
          track = trackElement(this.native)
        }
        capture(this.native)
        base()
      },
    })
  })

  t.is(track!.active("click"), 1)
  target.dispatchEvent(new MouseEvent("click", { bubbles: true, button: 0 }))
  t.is(firstActions, 1)
  t.is(secondActions, 0)

  useSecond = true
  generation++
  relaunchBody(mountedRoot!, { generation })
  await flush()

  t.is(track!.active("click"), 1)
  target.dispatchEvent(new MouseEvent("click", { bubbles: true, button: 0 }))
  t.is(firstActions, 1)
  t.is(secondActions, 1)
  track!.restore()
})

test("standard Toggle keeps default indicator glyphs", async t => {
  const model = Transaction.run(null, () => composeToggleModel({ label: "t" }))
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
  t.is(indicatorText(target), "●")
})

test("custom Toggle indicator replaces the default glyph", async t => {
  const model = Transaction.run(null, () => composeToggleModel({ label: "Visible" }))
  const target = await mountControl(capture => {
    Toggle({
      key: "toggle",
      preparation() {
        this.model = model
        capture(this.native)
      },
    }, {
      indicatorPosition: "after",
      renderIndicator(m) {
        Span({
          key: "indicator",
          body() {
            this.text = m.checked ? "ON" : "OFF"
          },
        })
      },
    })
  })

  const texts = [...target.querySelectorAll("span")].map(el => el.innerText)
  t.deepEqual(texts, ["Visible", "OFF"])
  t.false(texts.includes("○"))
  t.false(texts.includes("●"))

  target.dispatchEvent(new MouseEvent("click", { bubbles: true, button: 0 }))
  await flush()
  t.deepEqual(
    [...target.querySelectorAll("span")].map(el => el.innerText),
    ["Visible", "ON"],
  )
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
