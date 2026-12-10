// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import { Theme as SharedTheme, type AbstractTheme } from "../../components/Theme.js"
import { DefaultButtonStyling, type ButtonStyling } from "./theme/Button.s.js"
import { DefaultToggleStyling, type ToggleStyling } from "./theme/Toggle.s.js"

export type { ButtonStyling } from "./theme/Button.s.js"
export type { ToggleStyling } from "./theme/Toggle.s.js"

/**
 * V2 component styling presets.
 * Token values (`outlinePadding`, `borderRadius`, …) come from the shared {@link SharedTheme}.
 * Button/toggle CSS lives here so Legacy theme files stay unchanged.
 */
export class Theme {
  private static base: AbstractTheme | undefined
  private static buttonStyling: ButtonStyling | undefined
  private static toggleStyling: ToggleStyling | undefined

  static get button(): ButtonStyling {
    return Theme.resolve().button
  }

  static get toggle(): ToggleStyling {
    return Theme.resolve().toggle
  }

  private static resolve(): { button: ButtonStyling, toggle: ToggleStyling } {
    const base = SharedTheme.current
    if (Theme.base !== base || Theme.buttonStyling === undefined || Theme.toggleStyling === undefined) {
      Theme.base = base
      Theme.buttonStyling = new DefaultButtonStyling(base)
      Theme.toggleStyling = new DefaultToggleStyling(base)
    }
    return {
      button: Theme.buttonStyling,
      toggle: Theme.toggleStyling,
    }
  }
}
