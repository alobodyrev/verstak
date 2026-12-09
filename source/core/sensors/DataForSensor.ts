// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

export type DataForSensor = {
  context?: unknown
  window?: unknown
  focus?: unknown
  catchChildrenFocus?: boolean
  hover?: unknown
  keyboard?: unknown
  click?: unknown
  wheel?: unknown
  resize?: unknown
  drag?: unknown
  draggable?: unknown
  htmlDrag?: unknown
  htmlDraggable?: unknown
  button?: unknown
}

export const SymHtmlSensors: unique symbol = Symbol("HtmlSensors")
export const SymDataForSensor: unique symbol = Symbol("DataForSensor")
export const SymResizeObserver: unique symbol = Symbol("ResizeObserver")

export const EmptyDataArray: any[] = []

/**
 * Lightweight path scan for sensor payload keys via SymDataForSensor.
 * Does not call elementsFromPoint and must not use the .dataForSensor getter
 * (getter auto-creates empty bags).
 */
export function pathHasSensorPayload(
  targetPath: unknown[],
  anyOfPayloadKeys: Array<keyof DataForSensor>,
): boolean {
  for (const candidate of targetPath) {
    const data = (candidate as Record<symbol, DataForSensor | undefined>)[SymDataForSensor]
    if (data === undefined) {
      continue
    }
    for (const payloadKey of anyOfPayloadKeys) {
      if (data[payloadKey] !== undefined) {
        return true
      }
    }
  }
  return false
}

/**
 * Resolve publisher data with a cheap-path gate: skip elementsFromPoint when
 * no matching payload key exists on composedPath. Window is still collected
 * from the path without a hit-test (underPointer = [] → no payload match).
 */
export function resolveTargetElementData(
  targetPath: any[],
  clientX: number,
  clientY: number,
  sym: symbol,
  anyOfPayloadKeys: Array<keyof DataForSensor>,
  ignoreWindow: boolean = false,
): { data?: DataForSensor, window: unknown, usedElementsFromPoint: boolean } {
  if (!pathHasSensorPayload(targetPath, anyOfPayloadKeys)) {
    const { window } = findTargetElementData(targetPath, EmptyDataArray, sym, anyOfPayloadKeys, ignoreWindow)
    return { data: undefined, window, usedElementsFromPoint: false }
  }
  const underPointer = document.elementsFromPoint(clientX, clientY)
  const { data, window } = findTargetElementData(targetPath, underPointer, sym, anyOfPayloadKeys, ignoreWindow)
  return { data, window, usedElementsFromPoint: true }
}

export function findTargetElementData(targetPath: any[], underPointer: any[], sym: symbol,
  anyOfPayloadKeys: Array<keyof DataForSensor>,
  ignoreWindow: boolean = false): { data?: DataForSensor, window: unknown } {
  const { data, window } = findTargetElementAndData(
    targetPath, underPointer, sym, anyOfPayloadKeys, ignoreWindow)
  return { data, window }
}

/**
 * Same resolve as `findTargetElementData`, plus the DOM node that published
 * the first matching payload key.
 */
export function findTargetElementAndData(targetPath: any[], underPointer: any[], sym: symbol,
  anyOfPayloadKeys: Array<keyof DataForSensor>,
  ignoreWindow: boolean = false): { data?: DataForSensor, element?: Element, window: unknown } {
  let result: DataForSensor | undefined = undefined
  let element: Element | undefined = undefined
  let i = 0
  let window: unknown = undefined
  while (i < targetPath.length) {
    const candidate = targetPath[i]
    const candidateData = candidate[sym] as DataForSensor | undefined
    if (candidateData !== undefined) {
      if (!ignoreWindow) {
        if (window === undefined)
          window = candidateData["window"]
        else if (window !== candidateData["window"])
          break
      }
      if (result === undefined) {
        for (const payloadKey of anyOfPayloadKeys) {
          const payload = candidateData[payloadKey]
          if (payload !== undefined && underPointer.includes(candidate)) {
            result = candidateData
            if (candidate instanceof Element) {
              element = candidate
            }
            break
          }
        }
      }
    }
    i++
  }
  return { data: result, element, window }
}

export function grabElementDataList(targetPath: any[], sym: symbol,
  payloadKey: keyof DataForSensor, existing: Array<unknown>,
  ignoreWindow: boolean = false, predicate: (element: any) => boolean = () => false): { dataList: Array<unknown>, window: unknown, activeData: unknown } {
  //
  let result = existing
  let i = 0
  let j = 0
  let window: unknown = undefined
  let activeData: unknown = undefined
  while (i < targetPath.length) {
    let payload = undefined
    const candidate = targetPath[i]
    const candidateData = candidate[sym] as DataForSensor | undefined
    if (candidateData !== undefined) {
      if (!ignoreWindow) {
        if (window === undefined)
          window = candidateData.window
        else if (window !== candidateData.window)
          break
      }
      payload = candidateData[payloadKey]
      if (payload !== undefined) {
        if (result !== existing) {
          result.push(payload)
        }
        else {
          if (payload !== existing[j]) {
            result = existing.slice(0, j)
            result.push(payload)
          }
          else
            j++
        }
      }
    }
    if (payloadKey === "focus" && activeData === undefined && (predicate(candidate) || candidateData?.catchChildrenFocus)) {
      activeData = payload
    }
    i++
  }
  if (j === 0 && result === existing && existing.length > 0)
    result = EmptyDataArray
  return { dataList: result, window, activeData }
}
