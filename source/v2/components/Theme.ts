// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import { Theme as SharedTheme, type AbstractTheme } from "../../components/Theme.js"
import { DefaultButtonStyling, type ButtonStyling } from "./theme/Button.s.js"
import { DefaultInputStyling, type InputStyling } from "./theme/Input.s.js"
import { DefaultToggleStyling, type ToggleStyling } from "./theme/Toggle.s.js"

export type { ButtonStyling } from "./theme/Button.s.js"
export type { InputStyling } from "./theme/Input.s.js"
export type { ToggleStyling } from "./theme/Toggle.s.js"

/**
 * V2 component styling presets.
 * Token values (`outlinePadding`, `borderRadius`, …) come from the shared {@link SharedTheme}.
 * Button, toggle, and input CSS live here so Legacy theme files stay unchanged.
 */
export class Theme {
  private static base: AbstractTheme | undefined
  private static buttonStyling: ButtonStyling | undefined
  private static toggleStyling: ToggleStyling | undefined
  private static inputStyling: InputStyling | undefined

  static get button(): ButtonStyling {
    return Theme.resolve().button
  }

  static get toggle(): ToggleStyling {
    return Theme.resolve().toggle
  }

  static get input(): InputStyling {
    return Theme.resolve().input
  }

  private static resolve(): { button: ButtonStyling, toggle: ToggleStyling, input: InputStyling } {
    const base = SharedTheme.current
    if (
      Theme.base !== base
      || Theme.buttonStyling === undefined
      || Theme.toggleStyling === undefined
      || Theme.inputStyling === undefined
    ) {
      Theme.base = base
      Theme.buttonStyling = new DefaultButtonStyling(base)
      Theme.toggleStyling = new DefaultToggleStyling(base)
      Theme.inputStyling = new DefaultInputStyling(base)
    }
    return {
      button: Theme.buttonStyling,
      toggle: Theme.toggleStyling,
      input: Theme.inputStyling,
    }
  }
}
