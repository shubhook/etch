import { useEffect, useState } from 'react'
import { APP_THEME, highlightToHtml } from '../../core/highlight.ts'
import type { CodeLang } from '../../core/types.ts'

export type HighlightLang = CodeLang

/** Longer text stays plain: coloring it would block typing. */
const MAX = 40_000

/** Text colored as code, inside a <pre>. It shows plain at once and gains color when the highlighter is ready. */
export function Highlighted({ text, lang }: { text: string; lang?: HighlightLang }) {
  const [done, setDone] = useState<{ text: string; lang: HighlightLang; html: string } | null>(null)
  useEffect(() => {
    if (!lang || text.length > MAX) return
    let live = true
    highlightToHtml(text, lang, APP_THEME).then(
      (html) => {
        // Only the lines; the caller's <pre> sets the type and background.
        const inner = html.slice(html.indexOf('<code>') + 6, html.lastIndexOf('</code>'))
        if (live) setDone({ text, lang, html: inner })
      },
      () => {}, // The plain text stays.
    )
    return () => {
      live = false
    }
  }, [text, lang])
  // Shiki escapes the text, so this HTML holds only its own spans.
  if (done?.text === text && done.lang === lang) return <code dangerouslySetInnerHTML={{ __html: done.html }} />
  return <>{text}</>
}
