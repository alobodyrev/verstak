// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import { registerHooks } from "node:module"
import { dirname, resolve } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..")

const aliases = new Map([
  ["verstak", resolve(root, "source/api.ts")],
  ["verstak/core", resolve(root, "source/core/api.ts")],
  ["verstak/html", resolve(root, "source/html/api.ts")],
  ["verstak/svg", resolve(root, "source/svg/api.ts")],
  ["verstak/v2", resolve(root, "source/v2/api.ts")],
])

registerHooks({
  resolve(specifier, context, nextResolve) {
    const target = aliases.get(specifier)
    if (target !== undefined) {
      return {
        shortCircuit: true,
        url: pathToFileURL(target).href,
      }
    }
    return nextResolve(specifier, context)
  },
})
