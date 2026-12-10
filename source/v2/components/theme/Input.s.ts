// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import { cache } from "reactronic"
import { css } from "@emotion/css"
import { Styling } from "../../../components/theme/Styling.js"

/** Minimal input chrome for v2 {@link Input}. Heirs override presets, not these tokens. */
export type InputStyling = {
  main: string
  icon: string
  field: string
  popup: string
}

export class DefaultInputStyling extends Styling implements InputStyling {

  @cache
  get main(): string { return css`
    display: inline-flex;
    align-items: center;
    gap: ${this.$.outlinePadding};
    border-radius: ${this.$.borderRadius};
    outline: ${this.$.outlineWidth} solid ${this.$.outlineColor};
    outline-offset: -${this.$.outlineWidth};
  `}

  @cache
  get icon(): string { return css`
    min-width: 1.25em;
    text-align: center;
    color: ${this.$.outlineColor};
  `}

  @cache
  get field(): string { return css`
    padding: ${this.$.outlinePadding};
    cursor: text;
  `}

  @cache
  get popup(): string { return css`
    border-radius: ${this.$.borderRadius};
    outline: ${this.$.outlineWidth} solid ${this.$.outlineColor};
    outline-offset: -${this.$.outlineWidth};
    padding: ${this.$.outlinePadding};
    background-color: ${this.$.fillColor};
    box-shadow: ${this.$.shadow};
  `}
}
