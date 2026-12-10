// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import { ReactiveTreeNode } from "reactronic"
import { El } from "../../core/El.js"

/**
 * Resolves the DOM host for a listener: the explicit target, or the nearest
 * ancestor element whose native node is an `HTMLElement` or `SVGElement`.
 */
export function resolveNative(
  node: ReactiveTreeNode<El>,
  nativeTarget: Element | undefined,
): Element | undefined {
  if (nativeTarget !== undefined) {
    return nativeTarget
  }
  const hostNode = ReactiveTreeNode.findMatchingHost<El, El>(node, n =>
    n.element.native instanceof HTMLElement || n.element.native instanceof SVGElement)
  return hostNode?.element.native as Element | undefined
}
