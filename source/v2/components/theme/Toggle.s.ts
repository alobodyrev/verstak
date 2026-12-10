// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import { cache } from "reactronic"
import { css } from "@emotion/css"
import { Styling } from "../../../components/theme/Styling.js"

/** Minimal toggle / checkbox chrome for v2 controls. */
export type ToggleStyling = {
  main: string
  icon: string
  label: string
}

export class DefaultToggleStyling extends Styling implements ToggleStyling {

  @cache
  get main(): string { return css`
    display: inline-flex;
    align-items: center;
    gap: ${this.$.outlinePadding};
    cursor: pointer;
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
