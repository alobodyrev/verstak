// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2022-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

import { inherit, ConfOrScript, RtNode } from "reactronic"
import Md from "markdown-it"
import * as prism from "prismjs"
import { Element } from "../core/elements/api.js"
import { El } from "../core/El.js"

// Markdown

/** Renders Markdown `content` as formatted HTML (markdown-it + Prism highlight). */
export function Markdown<D = unknown>(
  content: string,
  conf?: ConfOrScript<El<HTMLElement, void, D>>): RtNode<El<HTMLElement, void, D>> {
  return Element<void, D>(inherit(conf, {
    caption: Markdown.name,
    creation(el, base) {
      this.contentWrapping = true
      base()
    },
    setup() {
      this.textIsFormatted = true
      this.text = md.render(content)
    },
  }))
}

const md = new Md({
  html: true,
  highlight: (str: string, lang: string, _attrs: string) => {
    const highlighted = prism.highlight(str, prism.languages[lang], lang)
    return `<pre class="language-${lang}"><code>${highlighted}</code></pre>`
  },
})
