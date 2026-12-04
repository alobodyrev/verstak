// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import test from "ava"
import {
  isAllowedClickEvent,
  wantsAuxiliaryClickListener,
  wantsPrimaryClickListener,
} from "../source/dom-listeners/core/handlers/clickHelpers.js"

test("wantsPrimaryClickListener", t => {
  t.true(wantsPrimaryClickListener("left"))
  t.true(wantsPrimaryClickListener("both"))
  t.false(wantsPrimaryClickListener("right"))
})

test("wantsAuxiliaryClickListener", t => {
  t.false(wantsAuxiliaryClickListener("left"))
  t.true(wantsAuxiliaryClickListener("right"))
  t.true(wantsAuxiliaryClickListener("both"))
})

test("isAllowedClickEvent filters by type and button", t => {
  const leftClick = { type: "click", button: 0 } as MouseEvent
  const rightAux = { type: "auxclick", button: 2 } as MouseEvent
  const middleAux = { type: "auxclick", button: 1 } as MouseEvent

  t.true(isAllowedClickEvent(leftClick, "left"))
  t.false(isAllowedClickEvent(rightAux, "left"))
  t.false(isAllowedClickEvent(leftClick, "right"))
  t.true(isAllowedClickEvent(rightAux, "right"))
  t.false(isAllowedClickEvent(middleAux, "right"))
  t.true(isAllowedClickEvent(leftClick, "both"))
  t.true(isAllowedClickEvent(rightAux, "both"))
  t.false(isAllowedClickEvent(middleAux, "both"))
})
