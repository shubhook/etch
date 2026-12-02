// Shiki highlighter singleton. Created on first use; themes and grammars are
// imported individually so the bundle only carries what the app offers.

import { createHighlighterCore, type HighlighterCore } from 'shiki/core'
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript'
import type { CodeLang, CodeTheme } from './types.ts'

let highlighterPromise: Promise<HighlighterCore> | null = null

export function getHighlighter(): Promise<HighlighterCore> {
  highlighterPromise ??= createHighlighterCore({
    themes: [
      import('shiki/themes/nord.mjs'),
      import('shiki/themes/dracula.mjs'),
      import('shiki/themes/github-dark.mjs'),
      import('shiki/themes/github-light.mjs'),
    ],
    langs: [
      import('shiki/langs/typescript.mjs'),
      import('shiki/langs/javascript.mjs'),
      import('shiki/langs/tsx.mjs'),
      import('shiki/langs/jsx.mjs'),
      import('shiki/langs/python.mjs'),
      import('shiki/langs/json.mjs'),
      import('shiki/langs/html.mjs'),
      import('shiki/langs/css.mjs'),
      import('shiki/langs/bash.mjs'),
      import('shiki/langs/go.mjs'),
      import('shiki/langs/rust.mjs'),
      import('shiki/langs/sql.mjs'),
      import('shiki/langs/yaml.mjs'),
      import('shiki/langs/markdown.mjs'),
    ],
    engine: createJavaScriptRegexEngine(),
  })
  return highlighterPromise
}

export async function highlightToHtml(code: string, lang: CodeLang, theme: CodeTheme): Promise<string> {
  const highlighter = await getHighlighter()
  return highlighter.codeToHtml(code, { lang, theme })
}

/** Background and foreground colors of a theme, for styling the card around the code. */
export async function themeColors(theme: CodeTheme): Promise<{ bg: string; fg: string }> {
  const highlighter = await getHighlighter()
  const t = highlighter.getTheme(theme)
  return { bg: t.bg, fg: t.fg }
}
