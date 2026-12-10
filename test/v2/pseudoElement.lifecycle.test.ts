// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

/**
 * D2: Mode.autonomous PseudoElement lifecycle for DOM handlers is not assumed
 * equivalent to Mode.fragment Fragment. This suite checks the real stages used
 * by OnClick on Legacy: preparation (attach), body (refresh/rebind), finalization (detach).
 */
import test from "ava"
import { Mode, ReactiveTreeNode, RxObject, Transaction, signal } from "reactronic"
import { OnClick } from "verstak/v2"
import type { El } from "../../source/core/El.js"
import { Div } from "verstak/html"
import {
  destroyRoot,
  flush,
  mountOn,
  relaunchBody,
} from "../helpers/harness.js"
import { trackElement } from "../helpers/listeners.js"
import "verstak/html"

class LifecycleKnobs extends RxObject {
  @signal(false) label = "a"
  @signal(false) host: Element | undefined = undefined
}

let mountedRoot: ReactiveTreeNode<El<HTMLElement>> | undefined
let mountedHost: HTMLElement | undefined

test.afterEach.always(() => {
  if (mountedRoot !== undefined) {
    destroyRoot(mountedRoot)
    mountedRoot = undefined
  }
  mountedHost?.remove()
  mountedHost = undefined
})

test("PseudoElement OnClick: preparation attaches; finalization detaches", async t => {
  let clicks = 0
  let target: HTMLElement | undefined
  let track: ReturnType<typeof trackElement> | undefined
  mountedHost = document.createElement("div")
  mountedRoot = mountOn(mountedHost, () => {
    Div({
      key: "pe-attach",
      mode: Mode.autonomous,
      body() {
        target = this.native
        if (track === undefined) {
          track = trackElement(target)
        }
        OnClick(() => {
          clicks++
        }, { key: "c", nativeTarget: target })
      },
    })
  })
  await flush()
  t.is(track!.active("click"), 1)
  target!.dispatchEvent(new MouseEvent("click", { bubbles: true }))
  t.is(clicks, 1)

  destroyRoot(mountedRoot)
  mountedRoot = undefined
  await flush()
  t.is(track!.active("click"), 0)
  target!.dispatchEvent(new MouseEvent("click", { bubbles: true }))
  t.is(clicks, 1)
  track!.restore()
})

test("PseudoElement OnClick: body refreshes action without reattach; rebinds on host change", async t => {
  const knobs = Transaction.run(null, () => new LifecycleKnobs())
  let last = ""
  let trackA: ReturnType<typeof trackElement> | undefined
  let trackB: ReturnType<typeof trackElement> | undefined
  let divNode!: ReactiveTreeNode<El<HTMLDivElement>>
  const hostA = document.createElement("div")
  const hostB = document.createElement("div")
  document.body.appendChild(hostA)
  document.body.appendChild(hostB)
  knobs.host = hostA

  mountedHost = document.createElement("div")
  mountedRoot = mountOn(mountedHost, () => {
    divNode = Div({
      key: "pe-rebind",
      mode: Mode.autonomous,
      signalArgs: { label: knobs.label, host: knobs.host },
      body() {
        const host = knobs.host!
        if (host === hostA && trackA === undefined) {
          trackA = trackElement(hostA)
        }
        if (host === hostB && trackB === undefined) {
          trackB = trackElement(hostB)
        }
        const label = knobs.label
        OnClick(() => {
          last = label
        }, { key: "c", nativeTarget: host })
      },
    })
  })
  await flush()
  t.is(trackA!.active("click"), 1)
  hostA.dispatchEvent(new MouseEvent("click", { bubbles: true }))
  t.is(last, "a")

  await Transaction.run(null, () => {
    knobs.label = "b"
  })
  relaunchBody(divNode, { label: knobs.label, host: knobs.host })
  await flush()
  t.is(trackA!.active("click"), 1)
  hostA.dispatchEvent(new MouseEvent("click", { bubbles: true }))
  t.is(last, "b")

  await Transaction.run(null, () => {
    knobs.host = hostB
  })
  relaunchBody(divNode, { label: knobs.label, host: knobs.host })
  await flush()
  t.is(trackA!.active("click"), 0)
  t.is(trackB!.active("click"), 1)
  hostB.dispatchEvent(new MouseEvent("click", { bubbles: true }))
  t.is(last, "b")

  trackA!.restore()
  trackB!.restore()
  hostA.remove()
  hostB.remove()
})
