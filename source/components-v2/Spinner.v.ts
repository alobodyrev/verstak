// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2022-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import { inherit, Mode, ConfOrScript, RtNode } from "reactronic"
import { Element } from "../core/elements/api.js"
import { El } from "../core/El.js"
import { rxModel, ValuesOrRefs } from "../components/common/Utils.js"

export type SpinnerModel = {
  active: boolean
  color: string
}

// Spinner

/** Busy indicator; shows a label while {@link SpinnerModel.active} is true. */
export function Spinner<D = unknown>(
  conf?: ConfOrScript<El<HTMLElement, SpinnerModel, D>>): RtNode<El<HTMLElement, SpinnerModel, D>> {
  return Element<SpinnerModel, D>(inherit(conf, {
    caption: Spinner.name,
    creation() {
      this.model ??= composeSpinnerModel()
    },
    setup() {
      const m = this.model
      if (m.active)
        Element({
          mode: Mode.primitive,
          setup() {
            this.text = "loading..."
            if (m.color)
              this.style.color = m.color
          },
        })
    },
  }))
}

/** Builds a reactive {@link SpinnerModel}, optionally seeded from `props`. */
export function composeSpinnerModel(props?: Partial<ValuesOrRefs<SpinnerModel>>): SpinnerModel {
  return rxModel({
    active: props?.active ?? false,
    color: props?.color ?? "",
  })
}
