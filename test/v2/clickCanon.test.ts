// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import test from "ava"
import "verstak/html"
import { Mode, Transaction } from "reactronic"
import type { ReactiveTreeNode } from "reactronic"
import {
  Button,
  ButtonModelBase,
  composeButtonModel,
  OnClick,
} from "verstak/v2"
import type { El } from "../../source/core/El.js"
import { Div } from "verstak/html"
import {
  findInnermostClickToken,
  passesClickTokenGate,
} from "../../source/v2/dom-handlers/clickHelpers.js"
import { destroyRoot, flush, mountOn } from "../helpers/harness.js"
import { trackElement } from "../helpers/listeners.js"
import { withComposedPath } from "../helpers/events.js"

test("findInnermostClickToken returns innermost published click", t => {
  const outer = document.createElement("div")
  const inner = document.createElement("div")
  outer.appendChild(inner)
  document.body.appendChild(outer)
  outer.dataForSensor.click = "outer"
  inner.dataForSensor.click = "inner"

  try {
    const event = withComposedPath(
      new MouseEvent("click", { bubbles: true }),
      [inner, outer, document.body, document],
    )

    t.is(findInnermostClickToken(event), "inner")
    t.false(passesClickTokenGate(outer, event))
    t.true(passesClickTokenGate(inner, event))

    const bare = document.createElement("div")
    t.true(passesClickTokenGate(bare, event))
  }
  finally {
    outer.remove()
  }
})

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

test("OnClick attaches click only; does not arm sensors.pointer", async t => {
  let clicks = 0
  let target: HTMLElement | undefined
  let track: ReturnType<typeof trackElement> | undefined
  mountedHost = document.createElement("div")
  mountedRoot = mountOn(mountedHost, () => {
    Div({
      key: "click-host",
      mode: Mode.autonomous,
      body() {
        target = this.native
        track = trackElement(target)
        OnClick(() => {
          clicks++
        }, { key: "c", nativeTarget: target })
      },
    })
  })
  await flush()

  t.is(track!.active("click"), 1)
  t.is(track!.active("pointerdown"), 0)
  t.is(track!.active("pointermove"), 0)
  t.is(track!.active("pointerup"), 0)

  target!.dispatchEvent(new MouseEvent("click", { bubbles: true, button: 0 }))
  t.is(clicks, 1)
  track!.restore()
})

test("nested dataForSensor.click blocks outer OnClick via token gate", async t => {
  let outerClicks = 0
  let innerClicks = 0
  let outerEl: HTMLElement | undefined
  let innerEl: HTMLElement | undefined
  mountedHost = document.createElement("div")
  mountedRoot = mountOn(mountedHost, () => {
    Div({
      key: "outer",
      mode: Mode.autonomous,
      preparation() {
        outerEl = this.native
        this.native.dataForSensor.click = "outer"
      },
      body() {
        OnClick(() => {
          outerClicks++
        }, { key: "outer-click", nativeTarget: outerEl })
        Div({
          key: "inner",
          mode: Mode.autonomous,
          preparation() {
            innerEl = this.native
            this.native.dataForSensor.click = "inner"
          },
          body() {
            OnClick(() => {
              innerClicks++
            }, { key: "inner-click", nativeTarget: innerEl })
          },
        })
      },
    })
  })
  await flush()

  const nested = withComposedPath(
    new MouseEvent("click", { bubbles: true, button: 0 }),
    [innerEl!, outerEl!, document.body, document],
  )
  innerEl!.dispatchEvent(nested)
  t.is(innerClicks, 1)
  t.is(outerClicks, 0)

  const outerOnly = withComposedPath(
    new MouseEvent("click", { bubbles: true, button: 0 }),
    [outerEl!, document.body, document],
  )
  outerEl!.dispatchEvent(outerOnly)
  t.is(outerClicks, 1)
})

test("Button primary click updates clicked and action; no pointer or auxclick", async t => {
  let actions = 0
  const model = Transaction.run(null, () => composeButtonModel({
    label: "x",
    action() {
      actions++
    },
  }))
  t.true(model instanceof ButtonModelBase)

  let target: HTMLElement | undefined
  let track: ReturnType<typeof trackElement> | undefined
  mountedHost = document.createElement("div")
  mountedRoot = mountOn(mountedHost, () => {
    Button({
      key: "btn",
      preparation() {
        this.model = model
      },
      body(el, base) {
        target = this.native
        if (track === undefined) {
          track = trackElement(this.native)
        }
        base()
      },
    })
  })
  await flush()

  t.is(track!.active("click"), 1)
  t.is(track!.active("auxclick"), 0)
  t.is(track!.active("pointerdown"), 0)
  t.is(track!.active("pointermove"), 0)
  t.is(track!.active("pointerup"), 0)
  t.is(typeof Button, "function")

  target!.dispatchEvent(new MouseEvent("click", { bubbles: true, button: 0 }))
  t.is(actions, 1)
  t.true(model.clicked)

  target!.dispatchEvent(new MouseEvent("auxclick", { bubbles: true, button: 2 }))
  t.is(actions, 1)
  track!.restore()
})
