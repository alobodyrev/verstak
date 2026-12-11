// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import { Mode, Transaction, type ReactiveTreeNode } from "reactronic"
import { El } from "../../core/El.js"
import { PseudoElement } from "../../core/Elements.js"
import { passesClickTokenGate } from "../dom-handlers/clickHelpers.js"

/**
 * One native `click` listener on the component element.
 * Runs `action` only — no button filter or auxclick.
 * Skips clicks that belong to a nested element with its own `dataForSensor.click`.
 */
type ClickBinding = {
  native: Element | undefined
  action: () => void
  onClick: (event: Event) => void
}

export function HostClick(
  native: Element,
  action: () => void,
): ReactiveTreeNode<El<void, ClickBinding>> {
  return PseudoElement<ClickBinding>({
    key: "click",
    mode: Mode.autonomous,
    signalArgs: { native, action },
    preparation() {
      const binding = createClickBinding(action)
      this.model = binding
      attachClick(binding, native)
    },
    body() {
      const binding = this.model
      if (binding === undefined) {
        return
      }
      binding.action = action
      if (native !== binding.native) {
        detachClick(binding)
        attachClick(binding, native)
      }
    },
    finalization() {
      const binding = this.model
      if (binding === undefined) {
        return
      }
      detachClick(binding)
      binding.action = noop
    },
  })
}

function createClickBinding(action: () => void): ClickBinding {
  const binding: ClickBinding = {
    native: undefined,
    action,
    onClick: (event: Event) => {
      if (binding.native !== undefined && !passesClickTokenGate(binding.native, event as MouseEvent)) {
        return
      }
      Transaction.run(null, () => {
        binding.action()
      })
    },
  }
  return binding
}

function attachClick(binding: ClickBinding, native: Element): void {
  binding.native = native
  native.addEventListener("click", binding.onClick)
}

function detachClick(binding: ClickBinding): void {
  const native = binding.native
  if (native !== undefined) {
    native.removeEventListener("click", binding.onClick)
    binding.native = undefined
  }
}

function noop(): void {
  // Drop the action closure when the listener is gone.
}
