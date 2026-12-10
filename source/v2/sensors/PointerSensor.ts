// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import { options, signal, transaction, reaction, Reentrance, Transaction, LoggingLevel } from "reactronic"
import { extractPointerButton, isPointerButtonDown, PointerButton, BasePointerSensor } from "../../core/sensors/BasePointerSensor.js"
import {
  findTargetElementAndData, findTargetElementData, pathHasSensorPayload,
  resolveTargetElementData, SymDataForSensor,
} from "./DataForSensor.js"
import { extractModifierKeys, KeyboardModifiers } from "./KeyboardSensor.js"
import { DRAGGING_THRESHOLD_PX, exceedsDraggingThreshold } from "./PointerDnD.js"
import { WindowSensor } from "../../core/sensors/WindowSensor.js"

export class PointerSensor extends BasePointerSensor {
  pointerButton: PointerButton
  @signal(false) private clickable: unknown
  hotPositionX: number
  hotPositionY: number
  clicking: unknown
  clicked: unknown
  clickX: number // position relative to browser's viewport
  clickY: number // position relative to browser's viewport
  @signal(false) private tryingDragging: boolean
  draggableData: unknown
  dragSource: unknown
  dragTarget: unknown
  dragTargetWindow: unknown
  previousDragTarget: unknown
  dragStarted: boolean
  dragFinished: boolean
  startX: number // position relative to browser's viewport
  startY: number // position relative to browser's viewport
  @signal(false) private draggingData: unknown
  @signal(false) dropAllowed: boolean
  draggingOver: boolean
  // positionX: number // position relative to browser's viewport
  // positionY: number // position relative to browser's viewport
  // modifiers: KeyboardModifiers
  dropX: number // position relative to browser's viewport
  dropY: number // position relative to browser's viewport
  dropped: boolean
  immediatePositionX: number // position relative to browser's viewport
  immediatePositionY: number // position relative to browser's viewport
  immediateModifiers: KeyboardModifiers
  @signal(false) private _isListening: boolean
  @signal(false) private _isMoveListening: boolean
  @signal(false) private _capturedPointerId: number | undefined
  /** When true, ignore `lostpointercapture` caused by our own `releasePointerCapture`. */
  @signal(false) private _ignoreLostPointerCapture: boolean
  @signal(false) private readonly _onPointerDown: (e: PointerEvent) => void
  @signal(false) private readonly _onPointerMove: (e: PointerEvent) => void
  @signal(false) private readonly _onPointerUp: (e: PointerEvent) => void
  @signal(false) private readonly _onLostPointerCapture: (e: PointerEvent) => void
  @signal(false) private readonly _onKeyDown: (e: KeyboardEvent) => void

  static readonly DraggingThreshold = DRAGGING_THRESHOLD_PX

  constructor(element: HTMLElement | SVGElement, windowSensor: WindowSensor) {
    super(element, windowSensor)
    this.hotPositionX = Infinity
    this.hotPositionY = Infinity
    this.pointerButton = PointerButton.none
    this.tryingDragging = false
    this.clickable = undefined
    this.clicking = undefined
    this.clicked = undefined
    this.clickX = Infinity
    this.clickY = Infinity
    this.draggableData = undefined
    this.dragSource = undefined
    this.dragTarget = undefined
    this.dragTargetWindow = undefined
    this.previousDragTarget = undefined
    this.dragStarted = false
    this.dragFinished = false
    this.startX = Infinity
    this.startY = Infinity
    this.draggingData = undefined
    this.dropAllowed = false
    this.draggingOver = false
    this.positionX = Infinity
    this.positionY = Infinity
    this.modifiers = KeyboardModifiers.none
    this.dropX = Infinity
    this.dropY = Infinity
    this.dropped = false
    this.immediatePositionX = Infinity
    this.immediatePositionY = Infinity
    this.immediateModifiers = KeyboardModifiers.none
    this._isListening = false
    this._isMoveListening = false
    this._capturedPointerId = undefined
    this._ignoreLostPointerCapture = false
    this._onPointerDown = this.onPointerDown.bind(this)
    this._onPointerMove = this.onPointerMove.bind(this)
    this._onPointerUp = this.onPointerUp.bind(this)
    this._onLostPointerCapture = this.onLostPointerCapture.bind(this)
    this._onKeyDown = this.onKeyDown.bind(this)
  }

  getData(): unknown {
    return this.draggingData
  }

  setData(value: unknown): void {
    this.draggingData = value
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
    // Capture is usually deferred until startDragging so a sensor on an
    // ancestor does not retarget pointerup away from a nested click target.
    // When the sensor host itself is the drag handle, tryClickingOrDragging
    // captures earlier (thin hit targets still receive move after leave).
    const button = extractPointerButton(e)
    if (!this.dragStarted && this.clickable === undefined &&
      (button === PointerButton.left || button === PointerButton.right)) {
      this.tryClickingOrDragging(e)
    }
    if (this.clickable !== undefined || this.draggableData !== undefined) {
      this.attachPointerMove()
    }
  }

  protected onPointerMove(e: PointerEvent): void {
    this.moveOver(e)
    if (isPointerButtonDown(this.pointerButton, e.buttons)) {
      if (this.tryingDragging) {
        if (exceedsDraggingThreshold(this.startX, this.startY, e.clientX, e.clientY)) {
          this.startDragging(e)
        }
      }
      else if (this.dragStarted) {
        this.dragOver(e)
      }
      else if (this.clickable) {
        this.clickingOver(e)
      }
    }
    else {
      if (this.dragStarted) {
        this.cancelDragging()
        this.reset()
      }
      else if (this.clickable || this.tryingDragging) {
        this.reset()
      }
    }
  }

  protected onPointerUp(e: PointerEvent): void {
    // Finish gesture before release/reset so sync `lostpointercapture` cannot cancel a drop.
    if (this.draggingOver) {
      this.drop(e)
      this.finishDragging()
    }
    else if (this.dragStarted) {
      this.finishDragging()
    }
    else if (this.clickable) {
      this.click(e)
    }
    this.reset()
  }

  protected onLostPointerCapture(e: PointerEvent): void {
    if (this._ignoreLostPointerCapture) {
      return
    }
    if (this.dragStarted || this.clickable || this.tryingDragging) {
      this.cancelDragging()
      this.reset()
    }
  }

  protected onKeyDown(e: KeyboardEvent): void {
    if (e.key === "Escape" && (this.dragStarted || this.clickable || this.tryingDragging)) {
      this.cancelDragging()
      this.reset()
    }
  }

  @transaction @options({ logging: LoggingLevel.Off })
  protected moveOver(e: PointerEvent): void {
    this.immediatePositionX = e.clientX
    this.immediatePositionY = e.clientY
  }

  @transaction @options({ logging: LoggingLevel.Off })
  protected tryClickingOrDragging(e: PointerEvent): void {
    this.preventDefault = false
    this.stopPropagation = false
    const targetPath = e.composedPath()
    const pressKeys: Array<"click" | "draggable"> = ["click", "draggable"]
    let data: ReturnType<typeof findTargetElementData>["data"]
    let window: unknown
    let underPointer: any[]
    if (pathHasSensorPayload(targetPath, pressKeys)) {
      underPointer = document.elementsFromPoint(e.clientX, e.clientY)
      ;({ data, window } = findTargetElementData(targetPath, underPointer, SymDataForSensor, pressKeys))
    }
    else {
      underPointer = []
      ;({ window } = findTargetElementData(targetPath, underPointer, SymDataForSensor, pressKeys))
      data = undefined
    }
    // Only an explicit click/draggable publisher starts a press — not the sensor host.
    const clickable = data?.click
    const draggable = data?.draggable
    if (clickable || draggable) {
      this.clickable = clickable
      this.clicking = clickable
      this.draggableData = draggable
      this.tryingDragging = draggable !== undefined
      this.dragSource = findTargetElementData(targetPath, underPointer, SymDataForSensor, ["drag"], true).data?.drag
      this.pointerButton = extractPointerButton(e)
      this.startX = e.clientX
      this.startY = e.clientY
      this.modifiers = extractModifierKeys(e)
      this.positionX = e.clientX
      this.positionY = e.clientY
      this.dropped = false
      this.dragTarget = undefined
      this.dragTargetWindow = undefined
      this.previousDragTarget = undefined
      // If this sensor's host published `draggable`, capture now so pending
      // move/up survive leaving a small hit target. If `draggable` lives on a
      // descendant while the sensor is on an ancestor, keep capture deferred
      // until startDragging so nested click targets still receive pointerup.
      // `dragStarted` still requires exceeding DraggingThreshold either way.
      if (draggable !== undefined) {
        const handle = findTargetElementAndData(
          targetPath, underPointer, SymDataForSensor, ["draggable"]).element
        if (handle !== undefined && handle === this.sourceElement) {
          this.capturePointer(e.pointerId)
        }
      }
    }
    // Window from path (may be undefined) even when no press/drag starts.
    Transaction.isolate(() => {
      this.windowSensor?.setActiveWindow(window, "pointer")
    })
    this.revision++
  }

  @transaction @options({ reentrance: Reentrance.cancelPrevious, logging: LoggingLevel.Off })
  protected clickingOver(e: PointerEvent): void {
    this.updateClicking(e)
    this.revision++
  }

  @transaction @options({ logging: LoggingLevel.Off })
  protected click(e: PointerEvent): void {
    if (this.updateClicking(e)) {
      this.modifiers = this.immediateModifiers
      this.clickX = e.clientX
      this.clickY = e.clientY
      this.clicked = this.clicking
    }
    this.clickable = undefined
    this.revision++
  }

  @transaction @options({ logging: LoggingLevel.Off })
  protected startDragging(e: PointerEvent): void {
    this.capturePointer(e.pointerId)
    this.updateDragTarget(e)
    this.clickable = undefined
    this.dragStarted = true
    this.dragFinished = false
    this.tryingDragging = false
    this.dropped = false
    this.revision++
  }

  @transaction @options({ logging: LoggingLevel.Off })
  protected dragOver(e: PointerEvent): void {
    this.updateDragTarget(e)
    this.draggingOver = true
    this.dropped = false
    this.revision++
  }

  @transaction @options({ logging: LoggingLevel.Off })
  protected drop(e: PointerEvent): void {
    this.updateDragTarget(e)
    this.modifiers = this.immediateModifiers
    this.dropX = e.clientX
    this.dropY = e.clientY
    this.dropped = true
    this.revision++
  }

  @transaction @options({ logging: LoggingLevel.Off })
  protected finishDragging(): void {
    this.dragFinished = true
    this.tryingDragging = false
    this.revision++
  }

  @transaction @options({ logging: LoggingLevel.Off })
  protected cancelDragging(): void {
    this.dragFinished = true
    this.tryingDragging = false
    this.dropped = false
    this.revision++
  }

  @transaction @options({ logging: LoggingLevel.Off })
  protected reset(): void {
    this.detachPointerMove()
    this.releaseCapturedPointer()
    this.pointerButton = PointerButton.none
    this.clickable = undefined
    this.clicking = undefined
    this.clicked = undefined
    this.clickX = Infinity
    this.clickY = Infinity
    this.tryingDragging = false
    this.draggableData = undefined
    this.dragSource = undefined
    this.dragTarget = undefined
    this.dragTargetWindow = undefined
    this.previousDragTarget = undefined
    this.dragStarted = false
    this.dragFinished = false
    this.startX = Infinity
    this.startY = Infinity
    this.draggingData = undefined
    this.dropAllowed = false
    this.draggingOver = false
    this.positionX = Infinity
    this.positionY = Infinity
    this.modifiers = KeyboardModifiers.none
    this.dropX = Infinity
    this.dropY = Infinity
    this.dropped = false
    this.immediatePositionX = Infinity
    this.immediatePositionY = Infinity
    this.immediateModifiers = KeyboardModifiers.none
    this.hotPositionX = Infinity
    this.hotPositionY = Infinity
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
    this._capturedPointerId = undefined
    const element = this.sourceElement
    if (element === undefined || !element.hasPointerCapture?.(pointerId)) {
      return
    }
    // `releasePointerCapture` may dispatch `lostpointercapture` synchronously.
    this._ignoreLostPointerCapture = true
    try {
      element.releasePointerCapture(pointerId)
    }
    finally {
      this._ignoreLostPointerCapture = false
    }
  }

  protected updateClicking(e: PointerEvent): boolean {
    const targetPath = e.composedPath()
    const clickable = resolveTargetElementData(
      targetPath, e.clientX, e.clientY, SymDataForSensor, ["click"]).data?.click
    const isSameClickable = this.clickable === clickable
    if (isSameClickable)
      this.clicking = clickable
    this.immediateModifiers = extractModifierKeys(e)
    this.immediatePositionX = e.clientX
    this.immediatePositionY = e.clientY
    return isSameClickable
  }

  protected updateDragTarget(e: PointerEvent): void {
    // Under pointer capture the event path retargets to the capturer; geometric
    // retarget still needs elementsFromPoint when a drag publisher is on the path.
    const targetPath = e.composedPath()
    const { data, window } = resolveTargetElementData(
      targetPath, e.clientX, e.clientY, SymDataForSensor, ["drag"])
    const dragTarget = data?.drag
    if (dragTarget !== this.dragTarget) {
      this.previousDragTarget = this.dragTarget
      this.dragTarget = dragTarget
      this.dragTargetWindow = window
    }
    this.immediateModifiers = extractModifierKeys(e)
    this.immediatePositionX = e.clientX
    this.immediatePositionY = e.clientY
  }

  @reaction @options({ throttling: 0 })
  protected whenClickingOrDragging(): void {
    if (this.draggingOver || this.clickable) {
      this.positionX = this.immediatePositionX
      this.positionY = this.immediatePositionY
      this.modifiers = this.immediateModifiers
    }
  }

  @reaction @options({ throttling: 0 })
  protected whenMoving(): void {
    if (Number.isFinite(this.immediatePositionX) && Number.isFinite(this.immediatePositionY)) {
      this.hotPositionX = this.immediatePositionX
      this.hotPositionY = this.immediatePositionY
    }
  }

  // @reaction
  // protected debug(): void {
  //   this.revision // subscribe
  //   const status = this.getDebugStatus()
  //   console.log(`ClickDragSensor: (${status.join(', ')}), revision=${this.revision}`)
  //   if (this.clicking || this.clicked)
  //     console.log(`  ^==> clicking=${this.clicking}, clicked=${this.clicked}, start=(${this.startX}, ${this.startY}), pos=(${this.positionX}, ${this.positionY})`)
  //   if (this.dragStarted || this.draggingOver || this.dropped || this.dragFinished)
  //     console.log(`  ^==> dragSource=${this.dragSource}, dragTarget=${this.dragTarget}, start=(${this.startX}, ${this.startY}), pos=(${this.positionX}, ${this.positionY})`)
  // }

  // private getDebugStatus(): string[] {
  //   const status: string[] = []
  //   if (this.clicking)
  //     status.push('clicking')
  //   if (this.clicked)
  //     status.push('clicked')
  //   if (this.dragStarted)
  //     status.push('dragStarted')
  //   if (this.draggingOver)
  //     status.push('dragging')
  //   if (this.dropped)
  //     status.push('dropped')
  //   if (this.dragFinished)
  //     status.push('dragFinished')
  //   return status
  // }
}
