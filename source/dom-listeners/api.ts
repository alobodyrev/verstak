// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

/**
 * Compatibility re-export of DOM click/scroll/wheel handlers and Button/Toggle/Input.
 * Canonical implementations live in the main `verstak` package
 * (`core/dom-handlers`, `components`). Prefer
 * `import { OnClick, Button, … } from "verstak"` for new code.
 */

export type {
  ClickButtonFilter, ClickAction, ClickActionAsync, ClickOptions,
  ScrollAction, ScrollOptions,
  WheelAction, WheelOptions,
} from "../core/dom-handlers/api.js"
export { OnClick, OnClickAsync, OnScroll, OnWheel } from "../core/dom-handlers/api.js"

export type { ButtonModel, ToggleModel, InputModel } from "../components/api.js"
export {
  Button, ButtonModelBase, composeButtonModel,
  Toggle, composeToggleModel,
  Input, composeInputModel,
} from "../components/api.js"
