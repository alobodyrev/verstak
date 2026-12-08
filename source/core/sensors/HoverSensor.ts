// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import { options, signal, transaction, LoggingLevel, Transaction } from "reactronic"
import { SymDataForSensor, findTargetElementData } from "./DataForSensor.js"
import { BasePointerSensor } from "./BasePointerSensor.js"
import { KeyboardModifiers, extractModifierKeys } from "./KeyboardSensor.js"

export type IHoverable = {
  isHovered: boolean
  onHoverStart?: (hover: HoverSensor) => void
  onHoverEnd?: (hover: HoverSensor) => void
}

export class HoverSensor extends BasePointerSensor {
  isHovered: boolean
  target: unknown = undefined
  @signal(false) private _isListening: boolean
  @signal(false) private readonly _onPointerEnter: (e: PointerEvent) => void
  @signal(false) private readonly _onPointerOver: (e: PointerEvent) => void
  @signal(false) private readonly _onPointerMove: (e: PointerEvent) => void
  @signal(false) private readonly _onPointerLeave: (e: PointerEvent) => void

  constructor(element: HTMLElement | SVGElement) {
    super(element)
    this.isHovered = false
    this.target = undefined
    this._isListening = false
    this._onPointerEnter = this.onPointerEnter.bind(this)
    this._onPointerOver = this.onPointerOver.bind(this)
    this._onPointerMove = this.onPointerMove.bind(this)
    this._onPointerLeave = this.onPointerLeave.bind(this)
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
          element.addEventListener("pointerenter", this._onPointerEnter)
          element.addEventListener("pointerover", this._onPointerOver, { capture: true })
          element.addEventListener("pointermove", this._onPointerMove, { capture: true })
          element.addEventListener("pointerleave", this._onPointerLeave)
        }
        else {
          element.removeEventListener("pointerenter", this._onPointerEnter)
          element.removeEventListener("pointerover", this._onPointerOver, { capture: true })
          element.removeEventListener("pointermove", this._onPointerMove, { capture: true })
          element.removeEventListener("pointerleave", this._onPointerLeave)
        }
      }, e => { /* nop */ })
    })
  }

  protected onPointerEnter(e: PointerEvent): void {
    this.doPointerEnter(e)
  }

  protected onPointerOver(e: PointerEvent): void {
    this.doPointerOver(e)
  }

  protected onPointerMove(e: PointerEvent): void {
    this.doPointerMove(e)
  }

  protected onPointerLeave(e: PointerEvent): void {
    this.doPointerLeave(e)
  }

  @transaction @options({ logging: LoggingLevel.Off })
  protected doPointerEnter(e: PointerEvent): void {
    this.preventDefault = false
    this.stopPropagation = false
    this.isHovered = true
    this.revision++
  }

  @transaction @options({ logging: LoggingLevel.Off })
  protected doPointerOver(e: PointerEvent): void {
    this.preventDefault = false
    this.stopPropagation = false
    const targetPath = e.composedPath()
    const underPointer = document.elementsFromPoint(e.clientX, e.clientY)
    this.target = findTargetElementData(targetPath, underPointer, SymDataForSensor, ["hover"]).data?.hover
    this.modifiers = extractModifierKeys(e)
    this.positionX = e.clientX
    this.positionY = e.clientY
    this.revision++
  }

  @transaction @options({ logging: LoggingLevel.Off })
  protected doPointerMove(e: PointerEvent): void {
    this.preventDefault = false
    this.stopPropagation = false
    this.modifiers = extractModifierKeys(e)
    this.positionX = e.clientX
    this.positionY = e.clientY
    this.revision++
  }

  @transaction @options({ logging: LoggingLevel.Off })
  protected doPointerLeave(e: PointerEvent): void {
    this.reset()
  }

  @transaction @options({ logging: LoggingLevel.Off })
  protected reset(): void {
    this.preventDefault = false
    this.stopPropagation = false
    this.isHovered = false
    this.target = undefined
    this.positionX = Infinity
    this.positionY = Infinity
    this.modifiers = KeyboardModifiers.none
  }
}
