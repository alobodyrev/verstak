// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

/**
 * Real Mode B checks after HtmlApiExt + core/sensors/api imports are switched to V2.
 * Skipped in the default suite (Legacy). Run via: node test/v2/run-mode-b.mjs
 */
import test from "ava"
import { declare, launch, Mode, ReactiveTreeNode, Transaction } from "reactronic"
import { StaticDriver } from "../../source/core/WebDriver.js"
import { HtmlSensors as LegacyHtmlSensors } from "../../source/core/sensors/HtmlSensors.js"
import { HtmlSensors as V2HtmlSensors } from "../../source/v2/sensors/HtmlSensors.js"
import { PointerSensor as V2PointerSensor } from "../../source/v2/sensors/PointerSensor.js"
import { FocusSensor as V2FocusSensor } from "../../source/v2/sensors/FocusSensor.js"
import { PointerSensor as ApiPointerSensor, FocusSensor as ApiFocusSensor } from "../../source/core/sensors/api.js"
import {
  SymDataForSensor,
  SymHtmlSensors,
} from "../../source/core/sensors/DataForSensor.js"
import {
  SymDataForSensor as V2SymData,
  SymHtmlSensors as V2SymHtml,
} from "../../source/v2/sensors/DataForSensor.js"
import { OnClick } from "verstak/v2"
import { Input, composeInputModel } from "../../source/v2/components/Input.v.js"
import { Button as LegacyButton } from "../../source/components/Button.v.js"
import { arm, flush } from "../helpers/harness.js"
import "verstak/html"

const modeB = process.env.VERSTAK_SENSORS_MODE === "v2"
const modeBTest = modeB ? test : test.skip

modeBTest("mode B: element.sensors creates V2 HtmlSensors via HtmlApiExt import", t => {
  const el = document.createElement("div")
  t.true(el.sensors instanceof V2HtmlSensors)
  t.false(el.sensors instanceof LegacyHtmlSensors)
  t.is(typeof (el.sensors as { dispose?: () => void }).dispose, "function")
})

modeBTest("mode B: public Sensors exports match active V2 implementation", t => {
  // Types differ under Legacy default; Mode B runner switches api exports so identity holds at runtime.
  t.true((ApiPointerSensor as unknown) === (V2PointerSensor as unknown))
  t.true((ApiFocusSensor as unknown) === (V2FocusSensor as unknown))
})

modeBTest("mode B: Symbol identity preserved between core and v2 DataForSensor", t => {
  t.is(SymHtmlSensors, V2SymHtml)
  t.is(SymDataForSensor, V2SymData)
})

modeBTest("mode B: Legacy Button works with V2 Sensors bag", async t => {
  const host = document.createElement("div")
  document.body.appendChild(host)
  const root = launch(() =>
    declare(new StaticDriver(host, "div", false), {
      key: "legacy-btn-host",
      mode: Mode.autonomous,
      body() {
        LegacyButton({ key: "lb" })
      },
    }),
  )
  await flush()
  t.true(host.sensors instanceof V2HtmlSensors)
  Transaction.run(null, () => {
    ReactiveTreeNode.launchFinalization(root)
  })
  host.remove()
})

modeBTest("mode B: V2 OnClick + Input work with active FocusSensor; dispose clears bag", async t => {
  const host = document.createElement("div")
  document.body.appendChild(host)
  let clicks = 0
  const model = Transaction.run(null, () => composeInputModel<string>({ text: "x" }))
  const root = launch(() =>
    declare(new StaticDriver(host, "div", false), {
      key: "v2-input-host",
      mode: Mode.autonomous,
      body() {
        OnClick(() => {
          clicks++
        }, { key: "c", nativeTarget: host })
        Input({
          key: "inp",
          mode: Mode.autonomous,
          preparation(el) {
            el.model = model
          },
        })
      },
    }),
  )
  await flush()
  t.true(host.sensors instanceof V2HtmlSensors)
  let focus: unknown
  await arm(() => {
    focus = host.sensors.focus
  })
  t.true(focus instanceof V2FocusSensor)
  host.dispatchEvent(new MouseEvent("click", { bubbles: true }))
  t.is(clicks, 1)
  ;(host.sensors as unknown as { dispose(): void }).dispose()
  t.is((host as unknown as { [SymHtmlSensors]?: unknown })[SymHtmlSensors], undefined)
  Transaction.run(null, () => {
    ReactiveTreeNode.launchFinalization(root)
  })
  host.remove()
})
