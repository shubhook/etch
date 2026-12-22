import { useDeferredValue, useMemo } from 'react'
import { copyTextToClipboard, downloadText } from '../../../core/export.ts'
import { markdownPage, markdownToHtml } from '../../../core/text/markdown.ts'
import { exportBaseName } from '../../../core/types.ts'
import { TextTool } from '../../components/TextTool.tsx'
import type { ToolProps } from '../types.ts'
import { optionSection } from './kit.tsx'

/** Markdown beside its live preview or its HTML. */
export function MarkdownTool({ state, onChange }: ToolProps<'markdown'>) {
  const input = useDeferredValue(state.input)
  const html = useMemo(() => markdownToHtml(input), [input])
  const words = state.input.split(/\s+/).filter(Boolean).length
  const file = exportBaseName(state.name, 'document')

  return (
    <TextTool
      toolId="markdown"
      bar
      docName={state.name}
      fallbackName="document"
      extension="html"
      mime="text/html"
      input={state.input}
      onInput={(v) => onChange({ ...state, input: v })}
      onDropFile={(f) => void f.text().then((v) => onChange({ ...state, input: v }))}
      wrapInput="words"
      inputLabel="Markdown"
      inputPlaceholder="Write Markdown"
      outputLabel={state.view === 'html' ? 'HTML' : 'Preview'}
      outputMeta={`${words.toLocaleString()} words`}
      outputText={html}
      language="html"
      output={
        state.view === 'preview' ? (
          // Sandboxed: scripts in the Markdown can't run, and links open in a new tab.
          <iframe title="Preview" sandbox="allow-popups" srcDoc={markdownPage(html, true)} className="block size-full border-0" />
        ) : undefined
      }
      left={[
        optionSection({
          id: 'view',
          title: 'Show',
          value: state.view,
          options: [
            { value: 'preview', name: 'Preview' },
            { value: 'html', name: 'HTML' },
          ],
          onChange: (view) => onChange({ ...state, view }),
        }),
      ]}
      exports={[
        { id: 'copy', label: 'Copy HTML', done: 'HTML copied', disabled: !html, run: () => copyTextToClipboard(html) },
        { id: 'rich', label: 'Copy formatted text', done: 'Formatted text copied', disabled: !html, run: () => copyTextToClipboard(state.input, html) },
        { id: 'html', label: 'Download .html', done: `Downloaded ${file}.html`, disabled: !html, run: () => downloadText(markdownPage(html), `${file}.html`, 'text/html') },
        { id: 'md', label: 'Download .md', done: `Downloaded ${file}.md`, disabled: !html, run: () => downloadText(state.input, `${file}.md`, 'text/markdown') },
      ]}
    />
  )
}
