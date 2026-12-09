// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import { options, Reentrance, signal, transaction, LoggingLevel, Transaction } from "reactronic"
import { findTargetElementData, SymDataForSensor } from "./DataForSensor.js"
import { extractModifierKeys, KeyboardModifiers } from "./KeyboardSensor.js"
import { BasePointerSensor } from "./BasePointerSensor.js"

export class WheelSensor extends BasePointerSensor {
  target: unknown = undefined
  deltaX: number
  deltaY: number
  @signal(false) private _isListening: boolean
  @signal(false) private readonly _onWheel: (e: WheelEvent) => void

  constructor(element: HTMLElement | SVGElement) {
    super(element)
    this.target = undefined
    this.deltaX = Infinity
    this.deltaY = Infinity
    this._isListening = false
    this._onWheel = this.onWheel.bind(this)
  }

  listen(enabled: boolean = true): void {
    if (this._isListening === enabled) {
      return
    }
    this._isListening = enabled
    const t = Transaction.current
    Transaction.outside(() => {
      t.whenFinished(true).then(() => {
        const element = this.sourceElement as HTMLElement // WORKAROUND (covers SVGElement cases)
        if (enabled) {
          element.addEventListener("wheel", this._onWheel, { capture: true, passive: true })
        }
        else {
          // removeEventListener matches by capture only; passive is add-only.
          element.removeEventListener("wheel", this._onWheel, { capture: true })
        }
      }, e => { /* nop */ })
    })
  }

  @transaction
  reset(): void {
    this.doReset()
  }

  protected onWheel(e: WheelEvent): void {
    this.doWheel(e)
    // this.reset()
  }

  @transaction
  @options({ reentrance: Reentrance.cancelPrevious, logging: LoggingLevel.Off })
  protected doWheel(e: WheelEvent): void {
    this.updateSensorData(e)
  }

  protected doReset(): void {
    this.preventDefault = false
    this.stopPropagation = false
    this.modifiers = KeyboardModifiers.none
    this.positionX = Infinity
    this.positionY = Infinity
    this.target = undefined
    this.deltaX = Infinity
    this.deltaY = Infinity
  }

  protected updateSensorData(e: WheelEvent): void {
    this.preventDefault = false
    this.stopPropagation = false
    const targetPath = e.composedPath()
    // Cheap path: skip elementsFromPoint when no publisher on the path has a wheel payload.
    if (pathHasWheelPayload(targetPath)) {
      const underPointer = document.elementsFromPoint(e.clientX, e.clientY)
      this.target = findTargetElementData(targetPath, underPointer, SymDataForSensor, ["wheel"]).data?.wheel
    }
    else {
      this.target = undefined
    }
    this.modifiers = extractModifierKeys(e)
    this.positionX = e.clientX
    this.positionY = e.clientY
    this.deltaX = e.deltaX
    this.deltaY = e.deltaY
    this.revision++
  }
}

function pathHasWheelPayload(targetPath: unknown[]): boolean {
  for (const candidate of targetPath) {
    const data = (candidate as Record<symbol, { wheel?: unknown } | undefined>)[SymDataForSensor]
    if (data?.wheel !== undefined) {
      return true
    }
  }
  return false
}
