// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2025 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import { DataForSensor, SymDataForSensor, SymHtmlSensors, SymResizeObserver } from "../core/sensors/DataForSensor.js"
// Active implementation: Legacy.
// To switch to V2, replace this import with:
//   import { HtmlSensors } from "../v2/sensors/HtmlSensors.js"
// Keep in sync with source/core/sensors/api.ts.
import { HtmlSensors } from "../core/sensors/HtmlSensors.js"

declare global {
  interface Element {
    sensors: HtmlSensors
    dataForSensor: DataForSensor
    resizeObserver?: ResizeObserver
  }
}

const ElementType = Element ?? global.Element

// Idempotent guard: Element.prototype.sensors is non-configurable once installed.
// Re-importing this module must not call defineProperty again. The guard keys off
// an own descriptor for `sensors` only — if another implementation already defined
// it, we leave that descriptor in place rather than masking or replacing it.
if (ElementType !== undefined &&
  Object.getOwnPropertyDescriptor(ElementType.prototype, "sensors") === undefined) {
  Object.defineProperty(ElementType.prototype, "sensors", {
    configurable: false, enumerable: false,
    get(): HtmlSensors {
      let result = this[SymHtmlSensors]
      if (result === undefined)
        result = this[SymHtmlSensors] = new HtmlSensors(this)
      return result
    },
  })
  Object.defineProperty(ElementType.prototype, "dataForSensor", {
    configurable: false, enumerable: false,
    get(): DataForSensor {
      let result = this[SymDataForSensor]
      if (result === undefined)
        result = this[SymDataForSensor] = {}
      return result
    },
    set(value: DataForSensor) {
      this[SymDataForSensor] = value
    },
  })
  Object.defineProperty(ElementType.prototype, "resizeObserver", {
    configurable: false, enumerable: false,
    get(): ResizeObserver | undefined {
      return this[SymResizeObserver]
    },
    set(value: ResizeObserver | undefined) {
      this[SymResizeObserver] = value
    },
  })
}
