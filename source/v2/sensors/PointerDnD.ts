// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

/** Pointer-DnD activation distance — strict per-axis OR, not Euclidean. */
export const DRAGGING_THRESHOLD_PX = 4

/**
 * True when |Δx| > threshold OR |Δy| > threshold.
 * Examples: Δ=4 → false; Δ=5 → true; (3,3) → false; (5,5) → true.
 */
export function exceedsDraggingThreshold(
  startX: number,
  startY: number,
  clientX: number,
  clientY: number,
  thresholdPx: number = DRAGGING_THRESHOLD_PX,
): boolean {
  return Math.abs(clientX - startX) > thresholdPx ||
    Math.abs(clientY - startY) > thresholdPx
}
