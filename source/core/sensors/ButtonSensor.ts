// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import { options, signal, Reentrance, transaction, Transaction, LoggingLevel } from "reactronic"
import { extractPointerButton, isPointerButtonDown, PointerButton, BasePointerSensor } from "./BasePointerSensor.js"
import { findTargetElementData, SymDataForSensor } from "./DataForSensor.js"
import { extractModifierKeys, KeyboardModifiers } from "./KeyboardSensor.js"
import { WindowSensor } from "./WindowSensor.js"

export enum ButtonState {
  pressed,
  selecting,
  selected,
  released,
}

export class ButtonSensor extends BasePointerSensor {
  state: ButtonState
  pointerButton: PointerButton
  originData: unknown
  selectedData: unknown
  selectedX: number // position relative to browser's viewport
  selectedY: number // position relative to browser's viewport
  selected: boolean
  @signal(false) private _isListening: boolean
  @signal(false) private _isMoveListening: boolean
  @signal(false) private _capturedPointerId: number | undefined
  @signal(false) private readonly _onPointerDown: (e: PointerEvent) => void
  @signal(false) private readonly _onPointerMove: (e: PointerEvent) => void
  @signal(false) private readonly _onPointerUp: (e: PointerEvent) => void
  @signal(false) private readonly _onLostPointerCapture: (e: PointerEvent) => void
  @signal(false) private readonly _onKeyDown: (e: KeyboardEvent) => void

  constructor(element: HTMLElement | SVGElement, windowSensor: WindowSensor) {
    super(element, windowSensor)
    this.state = ButtonState.released
    this.pointerButton = PointerButton.none
    this.originData = undefined
    this.selectedData = undefined
    this.selectedX = Infinity
    this.selectedY = Infinity
    this.selected = false
    this._isListening = false
    this._isMoveListening = false
    this._capturedPointerId = undefined
    this._onPointerDown = this.onPointerDown.bind(this)
    this._onPointerMove = this.onPointerMove.bind(this)
    this._onPointerUp = this.onPointerUp.bind(this)
    this._onLostPointerCapture = this.onLostPointerCapture.bind(this)
    this._onKeyDown = this.onKeyDown.bind(this)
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
          // pointermove is attached only during press/selecting (see attachPointerMove).
          element.addEventListener("pointerdown", this._onPointerDown, { capture: true })
          element.addEventListener("pointerup", this._onPointerUp, { capture: true })
          element.addEventListener("lostpointercapture", this._onLostPointerCapture, { capture: true })
          element.addEventListener("keydown", this._onKeyDown, { capture: true })
        }
        else {
          this.detachPointerMove()
          this.releaseCapturedPointer()
          element.removeEventListener("pointerdown", this._onPointerDown, { capture: true })
          element.removeEventListener("pointerup", this._onPointerUp, { capture: true })
          element.removeEventListener("lostpointercapture", this._onLostPointerCapture, { capture: true })
          element.removeEventListener("keydown", this._onKeyDown, { capture: true })
        }
      }, e => { /* nop */ })
    })
  }

  protected onPointerDown(e: PointerEvent): void {
    if (this.state === ButtonState.released && (this.pointerButton === PointerButton.none)) {
      this.press(e)
    }
    if (this.state === ButtonState.pressed) {
      this.capturePointer(e.pointerId)
      this.attachPointerMove()
    }
    this.setPreventDefaultAndStopPropagation(e)
  }

  protected onPointerMove(e: PointerEvent): void {
    const state = this.state
    if (isPointerButtonDown(this.pointerButton, e.buttons)) {
      if (state === ButtonState.pressed || state === ButtonState.selecting) {
        this.selecting(e)
      }
    }
    else if (state !== ButtonState.released) {
      this.cancel()
      this.reset()
    }
    this.setPreventDefaultAndStopPropagation(e)
  }

  protected onPointerUp(e: PointerEvent): void {
    const button = extractPointerButton(e)
    if (button === this.pointerButton) {
      if (this.state === ButtonState.selecting) {
        this.select(e)
        this.release()
      }
      else if (this.state === ButtonState.pressed) {
        this.release()
      }
    }
    else {
      this.cancel()
    }
    this.reset()
    this.setPreventDefaultAndStopPropagation(e)
  }

  protected onLostPointerCapture(e: PointerEvent): void {
    if (this.state !== ButtonState.released) {
      this.cancel()
      this.reset()
    }
  }

  protected onKeyDown(e: KeyboardEvent): void {
    if (e.key === "Escape" && this.state !== ButtonState.released) {
      this.cancel()
      this.reset()
    }
  }

  @transaction @options({ logging: LoggingLevel.Off })
  protected press(e: PointerEvent): void {
    this.preventDefault = false
    this.stopPropagation = false
    const targetPath = e.composedPath()
    const underPointer = document.elementsFromPoint(e.clientX, e.clientY)
    const { data, window } = findTargetElementData(targetPath, underPointer, SymDataForSensor, ["button"])
    const originData = data?.button
    if (originData) {
      this.state = ButtonState.pressed
      this.pointerButton = extractPointerButton(e)
      this.originData = originData
      this.modifiers = extractModifierKeys(e)
      this.positionX = e.clientX
      this.positionY = e.clientY
      this.revision++
    }
    Transaction.isolate(() => {
      this.windowSensor?.setActiveWindow(window, "button")
    })
  }

  @transaction @options({ reentrance: Reentrance.cancelPrevious, logging: LoggingLevel.Off })
  protected selecting(e: PointerEvent): void {
    this.updateSensorData(e)
    this.state = ButtonState.selecting
    this.selected = false
  }

  @transaction @options({ logging: LoggingLevel.Off })
  protected select(e: PointerEvent): void {
    this.updateSensorData(e)
    this.state = ButtonState.selected
    this.selectedX = e.clientX
    this.selectedY = e.clientY
    this.selected = true
  }

  @transaction @options({ logging: LoggingLevel.Off })
  protected release(): void {
    this.preventDefault = false
    this.stopPropagation = false
    this.state = ButtonState.released
    this.revision++
  }

  @transaction @options({ logging: LoggingLevel.Off })
  protected cancel(): void {
    this.state = ButtonState.released
    this.selected = false
    this.revision++
  }

  @transaction @options({ logging: LoggingLevel.Off })
  protected reset(): void {
    this.detachPointerMove()
    this.releaseCapturedPointer()
    this.preventDefault = false
    this.stopPropagation = false
    this.state = ButtonState.released
    this.originData = undefined
    this.selectedData = undefined
    this.pointerButton = PointerButton.none
    this.positionX = Infinity
    this.positionY = Infinity
    this.selectedX = Infinity
    this.selectedY = Infinity
    this.modifiers = KeyboardModifiers.none
    this.selected = false
  }

  protected updateSensorData(e: PointerEvent): void {
    this.preventDefault = false
    this.stopPropagation = false
    this.modifiers = extractModifierKeys(e)
    this.positionX = e.clientX
    this.positionY = e.clientY
    this.revision++
  }

  private attachPointerMove(): void {
    if (this._isMoveListening) {
      return
    }
    const element = this.sourceElement as HTMLElement
    element.addEventListener("pointermove", this._onPointerMove, { capture: true })
    this._isMoveListening = true
  }

  private detachPointerMove(): void {
    if (!this._isMoveListening) {
      return
    }
    const element = this.sourceElement as HTMLElement
    element.removeEventListener("pointermove", this._onPointerMove, { capture: true })
    this._isMoveListening = false
  }

  private capturePointer(pointerId: number): void {
    this.sourceElement?.setPointerCapture(pointerId)
    this._capturedPointerId = pointerId
  }

  private releaseCapturedPointer(): void {
    const pointerId = this._capturedPointerId
    if (pointerId === undefined) {
      return
    }
    const element = this.sourceElement
    if (element !== undefined && element.hasPointerCapture(pointerId)) {
      element.releasePointerCapture(pointerId)
    }
    this._capturedPointerId = undefined
  }
}
