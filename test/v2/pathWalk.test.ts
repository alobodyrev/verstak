// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import test from "ava"
import {
  EmptyDataArray,
  SymDataForSensor,
  findTargetElementData,
  grabElementDataList,
  pathHasSensorPayload,
  resolveTargetElementData,
} from "../../source/v2/sensors/DataForSensor.js"
import type { DataForSensor } from "../../source/v2/sensors/DataForSensor.js"
import { stubHitTestFn } from "../helpers/events.js"

function node(data?: DataForSensor): object {
  const el: Record<symbol, DataForSensor | undefined> = {}
  if (data !== undefined) {
    el[SymDataForSensor] = data
  }
  return el
}

test("pathWalk A1: payload on leaf in underPointer → innermost data and window", t => {
  const win = { id: "w" }
  const leaf = node({ click: "leaf", window: win })
  const host = node({ window: win })
  const path = [leaf, host]
  const { data, window } = findTargetElementData(path, [leaf, host], SymDataForSensor, ["click"])
  t.is(data?.click, "leaf")
  t.is(window, win)
})

test("pathWalk A2: leaf not under pointer → ancestor payload wins via ∩", t => {
  const leaf = node({ click: "leaf" })
  const ancestor = node({ click: "ancestor" })
  const path = [leaf, ancestor]
  const { data } = findTargetElementData(path, [ancestor], SymDataForSensor, ["click"])
  t.is(data?.click, "ancestor")
})

test("pathWalk A3: payload on path but nobody under pointer → data undefined", t => {
  const leaf = node({ click: "leaf" })
  const { data } = findTargetElementData([leaf], [], SymDataForSensor, ["click"])
  t.is(data, undefined)
})

test("pathWalk A4: nested click tokens both under pointer → innermost", t => {
  const inner = node({ click: "inner" })
  const outer = node({ click: "outer" })
  const { data } = findTargetElementData([inner, outer], [inner, outer], SymDataForSensor, ["click"])
  t.is(data?.click, "inner")
})

test("pathWalk A5: window boundary with ignoreWindow false stops walk", t => {
  const winA = { id: "A" }
  const winB = { id: "B" }
  const inner = node({ click: "inner", window: winA })
  const outer = node({ click: "outer", window: winB })
  const { data, window } = findTargetElementData(
    [inner, outer], [inner, outer], SymDataForSensor, ["click"], false)
  t.is(data?.click, "inner")
  t.is(window, winA)
})

test("pathWalk A6: drag lookup with ignoreWindow true crosses window boundary", t => {
  const winA = { id: "A" }
  const winB = { id: "B" }
  const inner = node({ window: winA })
  const outer = node({ drag: "drag-root", window: winB })
  const { data } = findTargetElementData(
    [inner, outer], [inner, outer], SymDataForSensor, ["drag"], true)
  t.is(data?.drag, "drag-root")
})

test("pathWalk A7: path with only window → data undefined, window collected", t => {
  const win = { id: "w" }
  const host = node({ window: win })
  const { data, window } = findTargetElementData([host], [], SymDataForSensor, ["click"])
  t.is(data, undefined)
  t.is(window, win)
})

test("pathWalk A8: pathHasSensorPayload false when keys absent", t => {
  const host = node({ window: { id: "w" } })
  t.false(pathHasSensorPayload([host], ["click", "draggable"]))
})

test("pathWalk A9: pathHasSensorPayload true when key on ancestor", t => {
  const leaf = node()
  const ancestor = node({ hover: "h" })
  t.true(pathHasSensorPayload([leaf, ancestor], ["hover"]))
})

test("pathWalk A11: empty path / no SymDataForSensor → empty result", t => {
  const bare = {}
  t.false(pathHasSensorPayload([], ["click"]))
  t.false(pathHasSensorPayload([bare], ["click"]))
  const { data, window } = findTargetElementData([bare], [bare], SymDataForSensor, ["click"])
  t.is(data, undefined)
  t.is(window, undefined)
})

test("pathWalk A12: anyOf keys click|draggable matches first candidate with either", t => {
  const leaf = node({ draggable: true })
  const { data } = findTargetElementData([leaf], [leaf], SymDataForSensor, ["click", "draggable"])
  t.is(data?.draggable, true)
  t.is(data?.click, undefined)
})

test("pathWalk A10: builds ordered focus list and respects window boundary", t => {
  const win = { id: "w" }
  const a = node({ focus: "a", window: win })
  const b = node({ focus: "b", window: win })
  const other = node({ focus: "c", window: { id: "other" } })
  const { dataList, window, activeData } = grabElementDataList(
    [a, b, other], SymDataForSensor, "focus", EmptyDataArray, false, () => false)
  t.deepEqual(dataList, ["a", "b"])
  t.is(window, win)
  t.is(activeData, undefined)
})

test("pathWalk A10: catchChildrenFocus / predicate sets activeData", t => {
  const child = node()
  const parent = node({ focus: "parent", catchChildrenFocus: true })
  const { activeData } = grabElementDataList(
    [child, parent], SymDataForSensor, "focus", EmptyDataArray, true, () => false)
  t.is(activeData, "parent")
})

test("pathWalk A10: truncate when existing list diverges", t => {
  const a = node({ keyboard: "a" })
  const b = node({ keyboard: "b" })
  const existing = ["a", "old"]
  const { dataList } = grabElementDataList(
    [a, b], SymDataForSensor, "keyboard", existing, true)
  t.deepEqual(dataList, ["a", "b"])
})

test("pathWalk resolve: skips elementsFromPoint when no payload key on path; still returns window", t => {
  const win = { id: "w" }
  const host = node({ window: win })
  const spy = stubHitTestFn(() => [host as unknown as Element])
  const result = resolveTargetElementData([host], 1, 2, SymDataForSensor, ["click"])
  t.is(spy.callCount, 0)
  t.false(result.usedElementsFromPoint)
  t.is(result.data, undefined)
  t.is(result.window, win)
})

test("pathWalk resolve: calls elementsFromPoint when payload key present", t => {
  const host = node({ click: "c" })
  const spy = stubHitTestFn(() => [host as unknown as Element])
  const result = resolveTargetElementData([host], 3, 4, SymDataForSensor, ["click"])
  t.is(spy.callCount, 1)
  t.deepEqual(spy.calls[0], [3, 4])
  t.true(result.usedElementsFromPoint)
  t.is(result.data?.click, "c")
})
