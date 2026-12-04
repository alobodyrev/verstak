// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import { DataForSensor, SymDataForSensor } from "../../../core/sensors/DataForSensor.js"

/** Which pointer buttons invoke the click action. Default for OnClick is `"left"`. */
export type ClickButtonFilter = "left" | "right" | "both"

/**
 * Returns the innermost `dataForSensor.click` token on the event path,
 * without creating empty `dataForSensor` bags on unrelated nodes.
 */
export function findInnermostClickToken(event: MouseEvent): unknown {
  const path = event.composedPath()
  for (const node of path) {
    if (!(node instanceof Element)) {
      continue
    }
    const data = (node as Element & { [SymDataForSensor]?: DataForSensor })[SymDataForSensor]
    if (data?.click !== undefined) {
      return data.click
    }
  }
  return undefined
}

/**
 * True when the element's published click token is absent or equals the
 * innermost click token on the event path (nested-target parity with sensor OnClick).
 */
export function passesClickTokenGate(host: Element, event: MouseEvent): boolean {
  const data = (host as Element & { [SymDataForSensor]?: DataForSensor })[SymDataForSensor]
  const published = data?.click
  if (published === undefined) {
    return true
  }
  return findInnermostClickToken(event) === published
}

/** Whether a `click` listener should be attached for the given filter. */
export function wantsPrimaryClickListener(buttons: ClickButtonFilter): boolean {
  return buttons === "left" || buttons === "both"
}

/** Whether an `auxclick` listener should be attached for the given filter. */
export function wantsAuxiliaryClickListener(buttons: ClickButtonFilter): boolean {
  return buttons === "right" || buttons === "both"
}

/**
 * Filters `auxclick` to the right button when the filter includes right clicks.
 * Primary `click` events are always treated as left.
 */
export function isAllowedClickEvent(event: MouseEvent, buttons: ClickButtonFilter): boolean {
  if (event.type === "click") {
    return wantsPrimaryClickListener(buttons)
  }
  if (event.type === "auxclick") {
    return wantsAuxiliaryClickListener(buttons) && event.button === 2
  }
  return false
}
