// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import { cache } from "reactronic"
import { css } from "@emotion/css"
import { Styling } from "../../../components/theme/Styling.js"

/** Minimal button chrome for v2 {@link Button}. */
export type ButtonStyling = {
  main: string
  icon: string
  label: string
}

export class DefaultButtonStyling extends Styling implements ButtonStyling {

  @cache
  get main(): string { return css`
    display: inline-flex;
    align-items: center;
    gap: ${this.$.outlinePadding};
    cursor: pointer;
    border-radius: ${this.$.borderRadius};
    user-select: none;
  `}

  @cache
  get icon(): string { return css`
    min-width: auto;
  `}

  @cache
  get label(): string { return css`
    min-width: auto;
  `}
}
