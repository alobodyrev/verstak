// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import {
  type DataForSensor,
  SymHtmlSensors,
  SymDataForSensor,
  SymResizeObserver,
  EmptyDataArray,
  grabElementDataList,
} from "../../core/sensors/DataForSensor.js"

export type { DataForSensor }
export {
  SymHtmlSensors,
  SymDataForSensor,
  SymResizeObserver,
  EmptyDataArray,
  grabElementDataList,
}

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
