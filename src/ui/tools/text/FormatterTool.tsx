import { useMemo } from 'react'
import { formatCss, minifyCss } from '../../../core/text/css.ts'
import { formatHtml, minifyHtml } from '../../../core/text/html.ts'
import { formatSql, minifySql } from '../../../core/text/sql.ts'
import { FORMAT_MODES, type FormatterState } from '../../../core/types.ts'
import { Toggle } from '../../components/controls.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import type { ToolProps } from '../types.ts'
import { INDENT_STRINGS, IndentRow, optionSection } from './kit.tsx'

type Lang = 'html' | 'css' | 'sql'

const LANGS: Record<
  Lang,
  {
    label: string
    extension: string
    mime: string
    format: (s: FormatterState) => string
    minify: (s: FormatterState) => string
    placeholder: string
  }
> = {
  html: {
    label: 'HTML',
    extension: 'html',
    mime: 'text/html',
    format: (s) => formatHtml(s.input, INDENT_STRINGS[s.indent]),
    minify: (s) => minifyHtml(s.input, s.keepComments),
    placeholder: 'Paste HTML',
  },
  css: {
    label: 'CSS',
    extension: 'css',
    mime: 'text/css',
    format: (s) => formatCss(s.input, INDENT_STRINGS[s.indent]),
    minify: (s) => minifyCss(s.input, s.keepComments),
    placeholder: 'Paste CSS',
  },
  sql: {
    label: 'SQL',
    extension: 'sql',
    mime: 'application/sql',
    format: (s) => formatSql(s.input, { indent: INDENT_STRINGS[s.indent], uppercase: s.uppercase }),
    minify: (s) => minifySql(s.input, s.keepComments),
    placeholder: 'Paste SQL',
  },
}

/** HTML, CSS and SQL formatters share one view; only the functions differ. */
function makeFormatter<L extends Lang>(lang: L) {
  const info = LANGS[lang]
  function FormatterTool({ state, onChange }: ToolProps<L>) {
    const s = state as FormatterState
    const set = <K extends keyof FormatterState>(k: K, v: FormatterState[K]) =>
      (onChange as (x: FormatterState) => void)({ ...s, [k]: v })
    const output = useMemo(() => {
      try {
        return { text: s.mode === 'format' ? info.format(s) : info.minify(s), error: null }
      } catch (err) {
        return { text: '', error: { message: err instanceof Error ? err.message : String(err) } }
      }
    }, [s])
    const saved = s.input.length - output.text.length
    return (
      <TextTool
        toolId={lang}
        docName={s.name}
        fallbackName={s.mode === 'minify' ? `${lang}.min` : lang}
        extension={info.extension}
        mime={info.mime}
        input={s.input}
        onInput={(v) => set('input', v)}
        inputPlaceholder={info.placeholder}
        outputLabel={s.mode === 'format' ? 'Formatted' : 'Minified'}
        outputText={output.text}
        error={output.error}
        onUseOutput={() => set('input', output.text)}
        outputMeta={
          s.mode === 'minify' && output.text && s.input
            ? `${output.text.length.toLocaleString()} chars · ${saved >= 0 ? `${Math.round((saved / s.input.length) * 100)}% smaller` : 'larger'}`
            : undefined
        }
        left={[
          optionSection({
            id: 'mode',
            title: 'Mode',
            value: s.mode,
            options: FORMAT_MODES.map((m) => ({ value: m, name: m === 'format' ? 'Format' : 'Minify', glyph: m === 'format' ? '≡' : '—' })),
            onChange: (v) => set('mode', v),
          }),
        ]}
        right={[
          {
            id: 'options',
            title: 'Options',
            controls: 3,
            content: (
              <>
                {s.mode === 'format' && <IndentRow value={s.indent} onChange={(v) => set('indent', v)} />}
                {lang === 'sql' && s.mode === 'format' && (
                  <Toggle label="Uppercase keywords" checked={s.uppercase} onChange={(v) => set('uppercase', v)} />
                )}
                {s.mode === 'minify' && (
                  <Toggle label="Keep comments" checked={s.keepComments} onChange={(v) => set('keepComments', v)} />
                )}
              </>
            ),
          },
        ]}
      />
    )
  }
  return FormatterTool
}

export const HtmlTool = makeFormatter('html')
export const CssTool = makeFormatter('css')
export const SqlTool = makeFormatter('sql')
