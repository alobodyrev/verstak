// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import { options, Reentrance, signal, transaction, LoggingLevel, Transaction } from "reactronic"
import { HtmlElementSensor } from "../../core/sensors/HtmlElementSensor.js"

export class ScrollSensor extends HtmlElementSensor {
  x: number
  y: number
  @signal(false) private _isListening: boolean
  @signal(false) private readonly _onScroll: (e: Event) => void

  constructor(element: HTMLElement | SVGElement) {
    super(element)
    this.x = Infinity
    this.y = Infinity
    this._isListening = false
    this._onScroll = this.onScroll.bind(this)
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
          element.addEventListener("scroll", this._onScroll, { capture: true, passive: true })
        }
        else {
          // removeEventListener matches capture only; passive is add-only.
          element.removeEventListener("scroll", this._onScroll, { capture: true })
        }
      }, e => { /* nop */ })
    })
  }

  @transaction
  reset(): void {
    this.doReset()
  }

  protected onScroll(e: Event): void {
    this.doScroll(e)
    // this.reset()
  }

  @transaction
  @options({ reentrance: Reentrance.cancelPrevious, logging: LoggingLevel.Off })
  protected doScroll(e: Event): void {
    this.updateSensorData(e)
  }

  protected doReset(): void {
    this.preventDefault = false
    this.stopPropagation = false
    this.x = Infinity
    this.y = Infinity
  }

  protected updateSensorData(e: Event): void {
    this.preventDefault = false
    this.stopPropagation = false
    this.x = this.sourceElement.scrollLeft
    this.y = this.sourceElement.scrollTop
    this.revision++
  }
}
