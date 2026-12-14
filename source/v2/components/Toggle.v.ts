// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import { ReactiveTreeNode, ReactiveTreeNodeDecl, Mode, RxObject, transaction } from "reactronic"
import { El } from "../../core/El.js"
import { Block } from "../../core/Elements.js"
import { Span } from "../../html/HtmlElements.js"
import { Theme } from "./Theme.js"
import { HostClick } from "./HostClick.js"

/**
 * View model of {@link Toggle} and the checkbox preset.
 *
 * - `checked` — flipped on every click; subscribers watch this field (no click counter).
 * - `color` — applied to the checked indicator when set; unchecked clears the color.
 * - `action` — optional; runs after `checked` flips.
 */
export type ToggleModel = {
  label?: string
  checked: boolean
  color?: string
  action?(): void
}

/**
 * Default {@link ToggleModel}. Subclass it when a toggle needs extra click behavior.
 *
 * {@link toggle} is what the view calls: flip {@link checked}, then run {@link action}.
 */
export class ToggleModelBase extends RxObject implements ToggleModel {
  label: string | undefined
  checked: boolean
  color: string | undefined
  action: (() => void) | undefined

  constructor(props?: Partial<ToggleModel>) {
    super()
    this.label = props?.label
    this.checked = props?.checked ?? false
    this.color = props?.color
    this.action = props?.action
  }

  /**
   * Primary click: flip {@link checked}, then run {@link action}.
   * An override should call `super.toggle()` and should not add its own `@transaction`.
   */
  @transaction
  toggle(): void {
    this.checked = !this.checked
    this.action?.()
  }
}

/** Creates a default {@link ToggleModelBase} (`checked: false`, no baked-in color). */
export function composeToggleModel(
  props?: Partial<ToggleModel>,
): ToggleModelBase {
  return new ToggleModelBase(props)
}

/** Presentation options for {@link Toggle} / {@link checkedControl}. */
export interface ToggleOptions<M extends ToggleModelBase = ToggleModelBase> {
  /** When set, replaces the default glyph indicator. */
  renderIndicator?: (model: M) => void
  /** Where the indicator is placed relative to the label. Default: `"before"`. */
  indicatorPosition?: "before" | "after"
}

/** Resolves a reactive {@link ToggleModelBase} from an element that may hold adapted props. */
export type ToggleModelResolver<P, M extends ToggleModelBase = ToggleModelBase> =
  (element: El<HTMLElement, P>) => M

/**
 * Shared chrome for boolean controls. `glyph` is the only visual difference
 * between {@link Toggle} and checkbox.
 */
export function checkedControl<M extends ToggleModelBase = ToggleModelBase>(
  glyph: (model: ToggleModelBase) => string,
  declaration?: ReactiveTreeNodeDecl<El<HTMLElement, M>>,
  options?: ToggleOptions<M>,
): ReactiveTreeNode<El<HTMLElement, M>>
export function checkedControl<P, M extends ToggleModelBase>(
  glyph: (model: ToggleModelBase) => string,
  declaration: ReactiveTreeNodeDecl<El<HTMLElement, P>> | undefined,
  options: ToggleOptions<M> | undefined,
  resolveModel: ToggleModelResolver<P, M>,
): ReactiveTreeNode<El<HTMLElement, P>>
export function checkedControl<P, M extends ToggleModelBase = ToggleModelBase>(
  glyph: (model: ToggleModelBase) => string,
  declaration?: ReactiveTreeNodeDecl<El<HTMLElement, P>>,
  options?: ToggleOptions<M>,
  resolveModel?: ToggleModelResolver<P, M>,
): ReactiveTreeNode<El<HTMLElement, P>> {
  const indicatorPosition = options?.indicatorPosition ?? "before"
  return Block<P>(appendBasis(declaration, {
    mode: Mode.autonomous,
    preparation() {
      if (resolveModel === undefined) {
        // Standard path: P extends ToggleModelBase (see overloads).
        this.model ??= composeToggleModel() as P
      }
    },
    body() {
      const m = resolveToggleModel(this, resolveModel)
      const toggleTheme = Theme.toggle
      this.useStylingPreset(toggleTheme.main)

      const renderIndicator = (): void => {
        if (options?.renderIndicator !== undefined) {
          options.renderIndicator(m)
        }
        else {
          renderDefaultIndicator(m, glyph)
        }
      }
      if (indicatorPosition === "before") {
        renderIndicator()
        renderToggleLabel(m)
      }
      else {
        renderToggleLabel(m)
        renderIndicator()
      }
      HostClick(this.native, () => {
        resolveToggleModel(this, resolveModel).toggle()
      })
    },
  }))
}

/**
 * Toggle with a native primary click (no PointerSensor, no right-click).
 *
 * The click handler only calls {@link ToggleModelBase.toggle}.
 * Default indicator is ● / ○. Call `base()` from `body` to keep it.
 * Custom models should extend {@link ToggleModelBase}.
 */
export function Toggle<M extends ToggleModelBase = ToggleModelBase>(
  declaration?: ReactiveTreeNodeDecl<El<HTMLElement, M>>,
  options?: ToggleOptions<M>,
): ReactiveTreeNode<El<HTMLElement, M>>

export function Toggle<P, M extends ToggleModelBase>(
  declaration: ReactiveTreeNodeDecl<El<HTMLElement, P>>,
  options: ToggleOptions<M>,
  resolveModel: ToggleModelResolver<P, M>,
): ReactiveTreeNode<El<HTMLElement, P>>

export function Toggle<P, M extends ToggleModelBase = ToggleModelBase>(
  declaration?: ReactiveTreeNodeDecl<El<HTMLElement, P>>,
  options?: ToggleOptions<M>,
  resolveModel?: ToggleModelResolver<P, M>,
): ReactiveTreeNode<El<HTMLElement, P>> {
  if (resolveModel !== undefined) {
    return checkedControl(toggleGlyph, declaration, options, resolveModel)
  }
  return checkedControl(
    toggleGlyph,
    declaration as ReactiveTreeNodeDecl<El<HTMLElement, ToggleModelBase>> | undefined,
    options as ToggleOptions<ToggleModelBase> | undefined,
  ) as ReactiveTreeNode<El<HTMLElement, P>>
}

function toggleGlyph(model: ToggleModelBase): string {
  return model.checked ? "●" : "○"
}

function renderDefaultIndicator(
  model: ToggleModelBase,
  glyph: (model: ToggleModelBase) => string,
): void {
  const toggleTheme = Theme.toggle
  Span({
    key: "indicator",
    body() {
      this.textIsFormatted = false
      this.text = glyph(model)
      this.useStylingPreset(toggleTheme.icon)
      this.style.color = model.checked && model.color !== undefined ? model.color : ""
    },
  })
}

function renderToggleLabel(model: ToggleModelBase): void {
  if (!model.label) {
    return
  }
  const toggleTheme = Theme.toggle
  Span({
    key: "label",
    body() {
      this.textIsFormatted = false
      this.text = model.label
      this.useStylingPreset(toggleTheme.label)
    },
  })
}

function resolveToggleModel<P, M extends ToggleModelBase>(
  element: El<HTMLElement, P>,
  resolveModel: ToggleModelResolver<P, M> | undefined,
): M {
  if (resolveModel !== undefined) {
    return resolveModel(element)
  }
  return element.model as unknown as M
}

/** Like {@link derivative}, but appends `basis` under an existing basis chain. */
function appendBasis<E>(
  declaration: ReactiveTreeNodeDecl<E> | undefined,
  basis: ReactiveTreeNodeDecl<E>,
): ReactiveTreeNodeDecl<E> {
  if (declaration === undefined) {
    return basis
  }
  let tail: ReactiveTreeNodeDecl<E> = declaration
  while (tail.basis !== undefined) {
    tail = tail.basis
  }
  tail.basis = basis
  return declaration
}
