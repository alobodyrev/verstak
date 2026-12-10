// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import { options, reaction, transaction, signal, Transaction, LoggingLevel } from "reactronic"
import { findTargetElementData, pathHasSensorPayload, resolveTargetElementData, SymDataForSensor } from "./DataForSensor.js"
import { HtmlElementSensor } from "../../core/sensors/HtmlElementSensor.js"
import { extractModifierKeys, KeyboardModifiers } from "./KeyboardSensor.js"
import { WindowSensor } from "../../core/sensors/WindowSensor.js"

export type DragEffectAllowed = "none" | "copy" | "copyLink" | "copyMove" | "link" | "linkMove" | "move" | "all" | "uninitialized"
export type DropEffect = "none" | "copy" | "link" | "move"

export class HtmlDragSensor extends HtmlElementSensor {
  draggable: unknown
  dragSource: unknown
  dragTarget: unknown
  dragTargetWindow: unknown
  previousDragTarget: unknown
  dragStarted: boolean
  dragFinished: boolean
  startX: number // position relative to browser's viewport
  startY: number // position relative to browser's viewport
  @signal(false) private dataByFormat: Map<string, unknown>
  @signal(false) private draggingImage: HTMLElement | undefined
  @signal(false) private draggingImageX: number
  @signal(false) private draggingImageY: number
  @signal(false) dropEffect: DropEffect
  @signal(false) dataTypesAllowed: string[]
  @signal(false) effectAllowed: DragEffectAllowed
  @signal(false) dropAllowed: boolean
  draggingOver: boolean
  draggingDataTypes: string[]
  positionX: number // position relative to browser's viewport
  positionY: number // position relative to browser's viewport
  modifiers: KeyboardModifiers
  dropX: number // position relative to browser's viewport
  dropY: number // position relative to browser's viewport
  dropped: boolean
  immediatePositionX: number // position relative to browser's viewport
  immediatePositionY: number // position relative to browser's viewport
  immediateModifiers: KeyboardModifiers
  @signal(false) private _isListening: boolean
  @signal(false) private readonly _onDragStart: (e: DragEvent) => void
  @signal(false) private readonly _onDrag: (e: DragEvent) => void
  @signal(false) private readonly _onDragEnter: (e: DragEvent) => void
  @signal(false) private readonly _onDragLeave: (e: DragEvent) => void
  @signal(false) private readonly _onDragOver: (e: DragEvent) => void
  @signal(false) private readonly _onDrop: (e: DragEvent) => void
  @signal(false) private readonly _onDragEnd: (e: DragEvent) => void

  constructor(element: HTMLElement | SVGElement, windowSensor: WindowSensor) {
    super(element, windowSensor)
    this.draggable = undefined
    this.dragSource = undefined
    this.dragTarget = undefined
    this.dragTargetWindow = undefined
    this.previousDragTarget = undefined
    this.dragStarted = false
    this.dragFinished = false
    this.startX = Infinity
    this.startY = Infinity
    this.dataByFormat = new Map<string, unknown>()
    this.draggingImage = undefined
    this.draggingImageX = Infinity
    this.draggingImageY = Infinity
    this.dropEffect = "none"
    this.dataTypesAllowed = []
    this.effectAllowed = "uninitialized"
    this.dropAllowed = false
    this.draggingOver = false
    this.draggingDataTypes = []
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
    this._onDragStart = this.onDragStart.bind(this)
    this._onDrag = this.onDrag.bind(this)
    this._onDragEnter = this.onDragEnter.bind(this)
    this._onDragLeave = this.onDragLeave.bind(this)
    this._onDragOver = this.onDragOver.bind(this)
    this._onDrop = this.onDrop.bind(this)
    this._onDragEnd = this.onDragEnd.bind(this)
  }

  getData(format: string): unknown {
    return this.dataByFormat.get(format)
  }

  setData(format: string, value: unknown): void {
    this.dataByFormat.set(format, value)
  }

  clearData(format?: string): void {
    if (format)
      this.dataByFormat.delete(format)
    else
      this.dataByFormat.clear()
  }

  setDragImage(value: HTMLElement, x: number, y: number): void {
    this.draggingImage = value
    this.draggingImageX = x
    this.draggingImageY = y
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
          element.addEventListener("dragstart", this._onDragStart, { capture: true })
          element.addEventListener("drag", this._onDrag, { capture: true })
          element.addEventListener("dragenter", this._onDragEnter, { capture: false })
          element.addEventListener("dragleave", this._onDragLeave, { capture: false })
          element.addEventListener("dragover", this._onDragOver, { capture: true })
          element.addEventListener("drop", this._onDrop, { capture: true })
          element.addEventListener("dragend", this._onDragEnd, { capture: true })
        }
        else {
          element.removeEventListener("dragstart", this._onDragStart, { capture: true })
          element.removeEventListener("drag", this._onDrag, { capture: true })
          element.removeEventListener("dragenter", this._onDragEnter, { capture: false })
          element.removeEventListener("dragleave", this._onDragLeave, { capture: false })
          element.removeEventListener("dragover", this._onDragOver, { capture: true })
          element.removeEventListener("drop", this._onDrop, { capture: true })
          element.removeEventListener("dragend", this._onDragEnd, { capture: true })
        }
      }, e => { /* nop */ })
    })
  }

  protected onDragStart(e: DragEvent): void {
    this.startDragging(e)
    this.updateEventOnDragStart(e)
  }

  protected onDrag(e: DragEvent): void {
    this.dragging(e)
  }

  protected onDragEnter(e: DragEvent): void {
    this.enterTarget(e)
    this.updateEventOnDropAllowed(e)
  }

  protected onDragLeave(e: DragEvent): void {
    this.leaveTarget(e)
  }

  protected onDragOver(e: DragEvent): void {
    this.dragOver(e)
    this.updateEventOnDropAllowed(e)
  }

  protected onDrop(e: DragEvent): void {
    this.drop(e)
  }

  protected onDragEnd(e: DragEvent): void {
    this.finishDragging(e)
    this.reset()
  }

  @transaction @options({ logging: LoggingLevel.Off })
  protected startDragging(e: DragEvent): void {
    this.preventDefault = false
    this.stopPropagation = false
    const targetPath = e.composedPath()
    const startKeys: Array<"htmlDraggable" | "htmlDrag"> = ["htmlDraggable", "htmlDrag"]
    let window: unknown
    let underPointer: any[]
    if (pathHasSensorPayload(targetPath, startKeys)) {
      underPointer = document.elementsFromPoint(e.clientX, e.clientY)
      const resolved = findTargetElementData(targetPath, underPointer, SymDataForSensor, ["htmlDraggable"])
      this.draggable = resolved.data?.htmlDraggable
      window = resolved.window
      this.dragSource = findTargetElementData(targetPath, underPointer, SymDataForSensor, ["htmlDrag"], true).data?.htmlDrag
    }
    else {
      underPointer = []
      ;({ window } = findTargetElementData(targetPath, underPointer, SymDataForSensor, ["htmlDraggable"]))
      this.draggable = undefined
      this.dragSource = undefined
    }
    this.dragStarted = true
    this.dragFinished = false
    this.startX = e.clientX
    this.startY = e.clientY
    this.modifiers = extractModifierKeys(e)
    this.positionX = e.clientX
    this.positionY = e.clientY
    this.dropped = false
    this.dragTarget = undefined
    this.dragTargetWindow = undefined
    this.previousDragTarget = undefined
    this.revision++
    Transaction.isolate(() => {
      this.windowSensor?.setActiveWindow(window, "htmlDrag")
    })
  }

  @transaction @options({ logging: LoggingLevel.Off })
  protected dragging(e: DragEvent): void {
    this.dragStarted = true
    this.dragFinished = false
    this.revision++
  }

  @transaction @options({ logging: LoggingLevel.Off })
  protected finishDragging(e: DragEvent): void {
    this.dragFinished = true
    this.revision++
  }

  @transaction @options({ logging: LoggingLevel.Off })
  protected enterTarget(e: DragEvent): void {
    this.updateDragTarget(e)
    this.dropped = false
    this.revision++
  }

  @transaction @options({ logging: LoggingLevel.Off })
  protected leaveTarget(e: DragEvent): void {
    // Nothing to do
  }

  @transaction @options({ logging: LoggingLevel.Off })
  protected dragOver(e: DragEvent): void {
    this.updateDragTarget(e)
    this.dropped = false
    this.revision++
  }

  @transaction @options({ logging: LoggingLevel.Off })
  protected drop(e: DragEvent): void {
    this.updateDragTarget(e)
    this.modifiers = this.immediateModifiers
    this.dropX = e.clientX
    this.dropY = e.clientY
    this.dropped = true
    const dt = e.dataTransfer
    if (dt) {
      let dataByFormat = this.dataByFormat
      dt.types.forEach(type => {
        if (!dataByFormat.has(type)) {
          const data = dt.getData(type)
          if (data !== "") {
            this.dataByFormat = dataByFormat = dataByFormat.toMutable()
            dataByFormat.set(type, data)
          }
        }
      })
    }
    this.revision++
  }

  @transaction @options({ logging: LoggingLevel.Off })
  protected updateEventOnDragStart(e: DragEvent): void {
    const dt = e.dataTransfer
    if (dt) {
      dt.dropEffect = this.dropEffect
      dt.effectAllowed = this.effectAllowed
      this.dataByFormat.forEach((data, format) => {
        if (typeof data === "string")
          dt.setData(format, data)
      })
      if (this.draggingImage) {
        dt.setDragImage(this.draggingImage, this.draggingImageX, this.draggingImageY)
      }
    }
  }

  @transaction @options({ logging: LoggingLevel.Off })
  protected updateEventOnDropAllowed(e: DragEvent): void {
    if (this.dropAllowed)
      e.preventDefault()
  }

  @transaction @options({ logging: LoggingLevel.Off })
  protected reset(): void {
    this.draggable = undefined
    this.dragSource = undefined
    this.dragTarget = undefined
    this.dragTargetWindow = undefined
    this.previousDragTarget = undefined
    this.dragStarted = false
    this.dragFinished = false
    this.startX = Infinity
    this.startY = Infinity
    this.dataByFormat.clear()
    this.draggingImage = undefined
    this.draggingImageX = Infinity
    this.draggingImageY = Infinity
    this.dropEffect = "none"
    this.dataTypesAllowed = []
    this.effectAllowed = "uninitialized"
    this.dropAllowed = false
    this.draggingOver = false
    this.draggingDataTypes = []
    this.positionX = Infinity
    this.positionY = Infinity
    this.modifiers = KeyboardModifiers.none
    this.dropX = Infinity
    this.dropY = Infinity
    this.dropped = false
    this.immediatePositionX = Infinity
    this.immediatePositionY = Infinity
    this.immediateModifiers = KeyboardModifiers.none
    this.revision++
  }

  protected updateDragTarget(e: DragEvent): void {
    const targetPath = e.composedPath()
    const { data, window } = resolveTargetElementData(
      targetPath, e.clientX, e.clientY, SymDataForSensor, ["htmlDrag"])
    const dragTarget = data?.htmlDrag
    if (dragTarget !== this.dragTarget) {
      this.previousDragTarget = this.dragTarget
      this.dragTarget = dragTarget
      this.dragTargetWindow = window
    }
    const types = e.dataTransfer?.types
    if (types) {
      if (!areEqualArrays(types, this.draggingDataTypes)) {
        const draggingDataTypes = new Array<string>()
        for (let i = 0; i < types.length; i++)
          draggingDataTypes.push(types[i])
        this.draggingDataTypes = draggingDataTypes
      }
    }
    this.immediateModifiers = extractModifierKeys(e)
    this.immediatePositionX = e.clientX
    this.immediatePositionY = e.clientY
    this.draggingOver = true
  }

  @reaction @options({ throttling: 0 })
  protected whenDragging(): void {
    if (this.draggingOver) {
      this.positionX = this.immediatePositionX
      this.positionY = this.immediatePositionY
      this.modifiers = this.immediateModifiers
    }
  }

  // @reaction
  // protected debug(): void {
  //   const status: string[] = []
  //   if (this.dragStarted)
  //     status.push('started')
  //   if (this.draggingOver)
  //     status.push('dragging')
  //   if (this.dropped)
  //     status.push('dropped')
  //   if (this.dragFinished)
  //     status.push('finished')
  //   console.log(`HtmlDragSensor: (${status.join(', ')})`)
  //   console.log(`    dragSource=${this.dragSource}, dragTarget=${this.dragTarget}, start=(${this.startX}, ${this.startY}), pos=(${this.positionX}, ${this.positionY})`)
  // }
}

function areEqualArrays(array1: readonly string[], array2: string[]): boolean {
  let result = true
  for (let i = 0; i < array1.length; i++) {
    if (array1[i] !== array2[i]) {
      result = false
      break
    }
  }
  return result
}
