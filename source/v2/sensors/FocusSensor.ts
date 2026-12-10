// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import { options, signal, transaction, LoggingLevel, ToggleRef, Transaction } from "reactronic"
import { objectHasMember } from "../../core/ElUtils.js"
import {
  EmptyDataArray,
  grabElementDataList,
  pathHasSensorPayload,
  SymDataForSensor,
} from "./DataForSensor.js"
import { HtmlElementSensor } from "../../core/sensors/HtmlElementSensor.js"
import { WindowSensor } from "../../core/sensors/WindowSensor.js"

export type FocusModel = {
  isEditMode: boolean
  onFocusIn?: (focus: FocusSensor) => void
  onFocusOut?: (focus: FocusSensor) => void
}

export type ContextModel = {
  contextToggle?: ToggleRef
  onContextIn?: (focus: FocusSensor) => void
  onContextOut?: (focus: FocusSensor) => void
}

export class FocusSensor extends HtmlElementSensor {
  activeData: unknown
  oldActiveData: unknown
  contextElementDataList: unknown[]
  @signal(false) private _isListening: boolean
  @signal(false) private readonly _onFocusIn: (e: FocusEvent) => void
  @signal(false) private readonly _onFocusOut: (e: FocusEvent) => void
  @signal(false) private readonly _onMouseDown: (e: MouseEvent) => void

  constructor(element: HTMLElement | SVGElement, windowSensor: WindowSensor) {
    super(element, windowSensor)
    this.activeData = undefined
    this.oldActiveData = undefined
    this.contextElementDataList = []
    this._isListening = false
    this._onFocusIn = this.onFocusIn.bind(this)
    this._onFocusOut = this.onFocusOut.bind(this)
    this._onMouseDown = this.onMouseDown.bind(this)
  }

  @transaction
  setActiveData(data: unknown, debugHint: string = ""): void {
    if (data !== this.activeData) {
      const activeData = this.activeData
      if (activeData !== undefined && objectHasMember<FocusModel>(activeData, "isEditMode")) {
        // console.log(`${activeData.constructor.name}.isEditMode = %cfalse`, "color: #BB0000")
        activeData.isEditMode = false
        activeData.onFocusOut?.(this)
      }
      if (data !== undefined) {
        if (objectHasMember<FocusModel>(data, "isEditMode")) {
          // console.log(`${data.constructor.name}.isEditMode = %ctrue`, "color: #00BB00")
          data.isEditMode = true
          data.onFocusIn?.(this)
        }
      }
      this.oldActiveData = activeData
      this.activeData = data
    }
  }

  @transaction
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
          element.addEventListener("focusin", this._onFocusIn, { capture: true })
          element.addEventListener("focusout", this._onFocusOut, { capture: true })
          element.addEventListener("mousedown", this._onMouseDown, { capture: true })
        }
        else {
          element.removeEventListener("focusin", this._onFocusIn, { capture: true })
          element.removeEventListener("focusout", this._onFocusOut, { capture: true })
          element.removeEventListener("mousedown", this._onMouseDown, { capture: true })
        }
      }, e => { /* nop */ })
    })
  }

  reset(): void {
    this.preventDefault = false
    this.stopPropagation = false
    this.revision++
  }

  protected onFocusIn(e: FocusEvent): void {
    // console.group(`focusin [%c${(e.target as any).key}%c]`, "color: #44AAAA", "color:")
    this.doFocusIn(e)
    this.setPreventDefaultAndStopPropagation(e)
    // console.groupEnd()
  }

  protected onFocusOut(e: FocusEvent): void {
    // console.group(`focusout [%c${(e.target as any).key}%c]`, "color: #44AAAA", "color:")
    this.doFocusOut(e)
    this.setPreventDefaultAndStopPropagation(e)
    // console.groupEnd()
  }

  protected onMouseDown(e: MouseEvent): void {
    // console.group(`mousedown [%c${(e.target as any).key}%c]`, "color: #44AAAA", "color:")
    this.doMouseDown(e)
    // console.groupEnd()
  }

  @transaction @options({ logging: LoggingLevel.Off })
  protected doFocusIn(e: FocusEvent): void {
    // console.log(e)
    const path = e.composedPath()
    // Focus (+ window): always walk — window may exist without focus payload
    const { dataList: focusDataList, activeData: focusActiveData, window } = grabElementDataList(path, SymDataForSensor, "focus", this.elementDataList, false, el => document.activeElement === el)
    this.elementDataList = focusDataList
    // console.log("[info]: active data =", focusActiveData)
    this.setActiveData(focusActiveData)
    this.windowSensor?.setActiveWindow(window)
    // Context: skip grab when path has no context publishers (same empty-list result)
    this.contextElementDataList = toggleContextRefs(
      this, this.contextElementDataList, grabContextDataList(path, this.contextElementDataList))
    this.reset()
  }

  @transaction
  protected doFocusOut(e: FocusEvent): void {
    // console.log(e)
    const isLosingFocus = e.relatedTarget === null
    if (isLosingFocus) {
      // console.log("[info]: browser is losing focus")
      const path = e.composedPath()
      // Focus: skip grab when no focus publishers on path
      const { dataList } = pathHasSensorPayload(path, ["focus"])
        ? grabElementDataList(path, SymDataForSensor, "focus", this.elementDataList, true)
        : { dataList: EmptyDataArray as unknown[] }
      this.elementDataList = dataList
      const filteredElementDataList = dataList.filter(x => x !== this.activeData /* && x !== this.oldActiveData */)
      // console.log(filteredElementDataList)
      if (filteredElementDataList.length > 0) {
        // console.log("└─ [info]: focus data found")
        this.trySetEditMode(filteredElementDataList[0], "  └─")
      }
      else {
        // console.log("├─ [info]: no focus data found")
        const defaultData = this.getDefaultSensorData()
        if (defaultData?.focus !== undefined) {
          // console.log("└─ [info]: default data is used")
          this.trySetEditMode(defaultData.focus, "    └─")
        }
        else {
          // console.log("└─ [skip]: no default data found")
          this.setActiveData(undefined)
        }
        this.windowSensor?.setActiveWindow(defaultData?.window)
      }
      // Context
      this.contextElementDataList = toggleContextRefs(this, this.contextElementDataList, [])
      this.reset()
    }
    else {
      // console.log("[skip]: focus is not lost")
    }
  }

  @transaction @options({ logging: LoggingLevel.Off })
  protected doMouseDown(e: MouseEvent): void {
    // console.log(this)
    const path = e.composedPath() as Array<HTMLElement>
    const isClickInsideTabIndexedElement =
      path.find(el => el !== document.body && el.tabIndex >= 0) !== undefined
    if (path.length > 0 && !isClickInsideTabIndexedElement) {
      // console.log("[info]: a path does not contain any editable elements")
      // Focus: skip grab when no focus publishers on path
      const dataList = pathHasSensorPayload(path, ["focus"])
        ? grabElementDataList(path, SymDataForSensor, "focus", this.elementDataList, true).dataList
        : EmptyDataArray as unknown[]
      this.elementDataList = dataList
      if (dataList.length > 0) {
        this.trySetEditMode(dataList[0], "└─")
        e.preventDefault()
      }
      // Context: skip grab when path has no context publishers
      this.contextElementDataList = toggleContextRefs(
        this, this.contextElementDataList, grabContextDataList(path, this.contextElementDataList))
      this.reset()
    }
    else {
      // console.log("[skip]: editable element found")
    }
  }

  private trySetEditMode(candidateData: unknown, indent: string = ""): void {
    if (candidateData !== undefined && objectHasMember<FocusModel>(candidateData, "isEditMode")) {
      // console.log(`${indent}try focus: ${candidateData.constructor.name}.isEditMode = %ctrue`, "color: #00BB00")
      candidateData.isEditMode = true
    }
  }
}

/**
 * Collect context payloads from the event path, or return an empty list when
 * no context publisher is present (same outcome as a full grab over a cold path).
 */
function grabContextDataList(path: unknown[], existing: unknown[]): unknown[] {
  if (!pathHasSensorPayload(path, ["context"])) {
    return EmptyDataArray
  }
  return grabElementDataList(path, SymDataForSensor, "context", existing, true).dataList
}

function toggleContextRefs(focusSensor: FocusSensor, existing: unknown[], updated: unknown[]): unknown[] {
  if (updated !== existing) {
    existing.forEach(x => {
      if (objectHasMember<ContextModel>(x, "contextToggle") && x.contextToggle && x.contextToggle.valueOn !== x.contextToggle.valueOff)
        x.contextToggle.variable = x.contextToggle.valueOff
      if (objectHasMember<ContextModel>(x, "onContextOut"))
        x.onContextOut?.(focusSensor)
    })
    updated.forEach(x => {
      if (objectHasMember<ContextModel>(x, "contextToggle") && x.contextToggle)
        x.contextToggle.variable = x.contextToggle.valueOn
      if (objectHasMember<ContextModel>(x, "onContextIn"))
        x.onContextIn?.(focusSensor)
    })
  }
  return updated
}
