// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import { ReactiveTreeNode, ReactiveTreeNodeDecl } from "reactronic"
import { El } from "../../core/El.js"
import { ToggleModelBase, checkedControl } from "./Toggle.v.js"

/**
 * Checkbox preset of the toggle control: same {@link ToggleModelBase} and
 * primary click, with a ☐ / ☑ indicator instead of the switch glyph.
 */
export function Checkbox<M extends ToggleModelBase = ToggleModelBase>(
  declaration?: ReactiveTreeNodeDecl<El<HTMLElement, M>>,
): ReactiveTreeNode<El<HTMLElement, M>> {
  return checkedControl(checkboxGlyph, declaration)
}

function checkboxGlyph(model: ToggleModelBase): string {
  return model.checked ? "☑" : "☐"
}
