// Shiki highlighter singleton. Created on first use; themes and grammars are
// imported individually so the bundle only carries what the app offers.

// Shiki itself is imported dynamically too, so it stays out of the main bundle
// until something is highlighted.
import type { HighlighterCore } from 'shiki/core'
import type { CodeLang, CodeTheme } from './types.ts'

export const APP_THEME = 'etch'

let highlighterPromise: Promise<HighlighterCore> | null = null

export function getHighlighter(): Promise<HighlighterCore> {
  highlighterPromise ??= loadHighlighter()
  return highlighterPromise
}

async function loadHighlighter(): Promise<HighlighterCore> {
  const [{ createHighlighterCore, createCssVariablesTheme }, { createJavaScriptRegexEngine }] = await Promise.all([
    import('shiki/core'),
    import('shiki/engine/javascript'),
  ])
  return createHighlighterCore({
    themes: [
      // The app's own colors, from --code-* in index.css.
      createCssVariablesTheme({ name: APP_THEME, variablePrefix: '--code-' }),
      import('shiki/themes/nord.mjs'),
      import('shiki/themes/dracula.mjs'),
      import('shiki/themes/github-dark.mjs'),
      import('shiki/themes/github-light.mjs'),
      import('shiki/themes/one-dark-pro.mjs'),
      import('shiki/themes/tokyo-night.mjs'),
      import('shiki/themes/catppuccin-mocha.mjs'),
      import('shiki/themes/catppuccin-latte.mjs'),
      import('shiki/themes/rose-pine.mjs'),
      import('shiki/themes/vitesse-dark.mjs'),
      import('shiki/themes/vitesse-light.mjs'),
      import('shiki/themes/min-light.mjs'),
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
}

export async function highlightToHtml(code: string, lang: CodeLang, theme: CodeTheme | typeof APP_THEME): Promise<string> {
  const highlighter = await getHighlighter()
  return highlighter.codeToHtml(code, { lang, theme })
}

/** Background and foreground colors of a theme, for styling the card around the code. */
export async function themeColors(theme: CodeTheme): Promise<{ bg: string; fg: string }> {
  const highlighter = await getHighlighter()
  const t = highlighter.getTheme(theme)
  return { bg: t.bg, fg: t.fg }
}

export interface ThemePalette {
  bg: string
  fg: string
  /** Token colors for keyword, function name and string, falling back to fg. */
  tokens: [string, string, string]
}

/** Colors for a small theme swatch. */
export async function themePalette(theme: CodeTheme): Promise<ThemePalette> {
  const highlighter = await getHighlighter()
  const t = highlighter.getTheme(theme)
  const find = (scope: string) => {
    for (const rule of t.settings ?? []) {
      const scopes = Array.isArray(rule.scope) ? rule.scope : rule.scope ? [rule.scope] : []
      if (rule.settings?.foreground && scopes.some((s) => s === scope || s.startsWith(scope + '.') || scope.startsWith(s + '.'))) {
        return rule.settings.foreground
      }
    }
    return t.fg
  }
  return { bg: t.bg, fg: t.fg, tokens: [find('keyword'), find('entity.name.function'), find('string')] }
}
