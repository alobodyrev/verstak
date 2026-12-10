// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import test from "ava"
import { declare, launch, Mode, ReactiveTreeNode, Transaction } from "reactronic"
import { StaticDriver } from "../../source/core/WebDriver.js"
import { HtmlSensors as LegacyHtmlSensors } from "../../source/core/sensors/HtmlSensors.js"
import { HtmlSensors as V2HtmlSensors } from "../../source/v2/sensors/HtmlSensors.js"
import { OnClick } from "verstak/v2"
import { SymHtmlSensors } from "../../source/core/sensors/DataForSensor.js"
import "verstak/html"

test("mode A: default element.sensors is Legacy and verstak/v2 does not switch it", t => {
  const el = document.createElement("div")
  t.true(el.sensors instanceof LegacyHtmlSensors)
  t.false(el.sensors instanceof V2HtmlSensors)
  t.is(typeof (el.sensors as { dispose?: () => void }).dispose, "undefined")
})

test("mode A: DOM OnClick listens without PointerSensor", t => {
  const host = document.createElement("div")
  document.body.appendChild(host)
  let clicks = 0
  const root = launch(() => declare(new StaticDriver(host, "div", false), {
    key: "host",
    mode: Mode.autonomous,
    body() {
      OnClick(() => {
        clicks++
      })
    },
  }))
  t.is(clicks, 0)
  host.dispatchEvent(new MouseEvent("click", { bubbles: true }))
  t.is(clicks, 1)
  const bag = (host as unknown as { [SymHtmlSensors]?: unknown })[SymHtmlSensors]
  t.is(bag, undefined)
  Transaction.run(null, () => {
    ReactiveTreeNode.launchFinalization(root)
  })
  host.dispatchEvent(new MouseEvent("click", { bubbles: true }))
  t.is(clicks, 1)
  host.remove()
})

test("mode B module: V2 HtmlSensors.dispose removes listeners without installing element.sensors", async t => {
  const el = document.createElement("div")
  const added: string[] = []
  const removed: string[] = []
  const originalAdd = el.addEventListener.bind(el)
  const originalRemove = el.removeEventListener.bind(el)
  el.addEventListener = ((type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions) => {
    added.push(type)
    originalAdd(type, listener, options)
  }) as typeof el.addEventListener
  el.removeEventListener = ((type: string, listener: EventListenerOrEventListenerObject, options?: boolean | EventListenerOptions) => {
    removed.push(type)
    originalRemove(type, listener, options)
  }) as typeof el.removeEventListener
  const sensors = new V2HtmlSensors(el)
  await Transaction.run(null, () => {
    sensors.pointer.listen(true)
  })
  await Promise.resolve()
  await Promise.resolve()
  t.true(added.includes("pointerdown"))
  sensors.dispose()
  await Promise.resolve()
  await Promise.resolve()
  t.true(removed.includes("pointerdown"))
  t.is((el as unknown as { [SymHtmlSensors]?: unknown })[SymHtmlSensors], undefined)
})
