import clsx from 'clsx'
import { useEffect, useRef, useState } from 'react'
import { canCopyImages, copyBlobToClipboard, downloadBlob, nodeToPngBlob } from '../../core/export.ts'
import { highlightToHtml, themeColors } from '../../core/highlight.ts'
import { CODE_LANGS, CODE_THEMES, type CodeState } from '../../core/types.ts'
import { CodeArea } from '../components/CodeArea.tsx'
import { ExportBar } from '../components/ExportBar.tsx'
import { Field, Select, TextInput, Toggle } from '../components/Field.tsx'
import { HistoryPanel } from '../components/HistoryPanel.tsx'
import type { ToolProps } from './types.ts'

export function CodeToImage({ state, onChange }: ToolProps<'code'>) {
  const set = <K extends keyof CodeState>(key: K, value: CodeState[K]) =>
    onChange({ ...state, [key]: value })

  const { html, colors } = useHighlighted(state)
  const frameRef = useRef<HTMLDivElement>(null)

  function renderPng() {
    if (!frameRef.current) return Promise.reject(new Error('Nothing to export'))
    return nodeToPngBlob(frameRef.current, { scale: 2 })
  }

  const filename = (state.title.trim() || 'code').replace(/[^\w.-]+/g, '-') + '.png'

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="flex min-w-0 flex-col gap-4">
        <CodeArea value={state.code} onChange={(v) => set('code', v)} ariaLabel="Code" />

        <div className="flex flex-wrap items-end gap-4">
          <Field label="Language">
            <Select value={state.lang} options={CODE_LANGS} onChange={(v) => set('lang', v)} />
          </Field>
          <Field label="Theme">
            <Select value={state.theme} options={CODE_THEMES} onChange={(v) => set('theme', v)} />
          </Field>
          <Field label="Title">
            <TextInput value={state.title} onChange={(v) => set('title', v)} placeholder="file.ts" />
          </Field>
          <Field label={`Padding ${state.padding}px`}>
            <input
              type="range"
              min={0}
              max={128}
              step={8}
              value={state.padding}
              onChange={(e) => set('padding', Number(e.target.value))}
            />
          </Field>
          <Field label="Background">
            <input
              type="color"
              value={state.background}
              onChange={(e) => set('background', e.target.value)}
              className="h-8 w-12"
            />
          </Field>
          <Toggle label="Window chrome" checked={state.windowChrome} onChange={(v) => set('windowChrome', v)} />
          <Toggle label="Line numbers" checked={state.showLineNumbers} onChange={(v) => set('showLineNumbers', v)} />
        </div>

        <ExportBar
          actions={[
            {
              id: 'png',
              label: 'Download PNG',
              run: async () => downloadBlob(await renderPng(), filename),
            },
            {
              id: 'copy',
              label: 'Copy image',
              doneLabel: 'Copied',
              disabled: !canCopyImages(),
              run: () => copyBlobToClipboard(renderPng()),
            },
          ]}
        />

        <div className="overflow-auto rounded-md border border-zinc-200 bg-zinc-100 p-4">
          <div
            ref={frameRef}
            className="w-fit"
            style={{ padding: state.padding, background: state.background }}
          >
            <div
              className="code-card overflow-hidden rounded-xl shadow-2xl"
              style={{ background: colors?.bg, color: colors?.fg }}
            >
              {state.windowChrome && (
                <div className="relative flex h-10 items-center gap-2 px-4">
                  <span className="size-3 rounded-full bg-[#ff5f57]" />
                  <span className="size-3 rounded-full bg-[#febc2e]" />
                  <span className="size-3 rounded-full bg-[#28c840]" />
                  {state.title && (
                    <span className="absolute inset-x-16 truncate text-center text-xs opacity-60">
                      {state.title}
                    </span>
                  )}
                </div>
              )}
              <div
                className={clsx(
                  'code-body px-5 pb-5',
                  !state.windowChrome && 'pt-5',
                  state.showLineNumbers && 'with-line-numbers',
                )}
                style={{ '--ln-width': `${String(state.code.split('\n').length).length}ch` } as React.CSSProperties}
                dangerouslySetInnerHTML={{ __html: html }}
              />
            </div>
          </div>
        </div>
      </div>

      <aside>
        <HistoryPanel
          tool="code"
          current={state}
          onRestore={onChange}
          describe={(s) => `${s.lang}, ${s.code.split('\n').length} lines`}
        />
      </aside>
    </div>
  )
}

/** Highlight asynchronously; keep the last result on screen while the next one renders. */
function useHighlighted(state: CodeState) {
  const [html, setHtml] = useState('')
  const [colors, setColors] = useState<{ bg: string; fg: string } | null>(null)

  useEffect(() => {
    let cancelled = false
    const code = state.code.replace(/\n$/, '')
    Promise.all([highlightToHtml(code, state.lang, state.theme), themeColors(state.theme)]).then(
      ([nextHtml, nextColors]) => {
        if (cancelled) return
        setHtml(nextHtml)
        setColors(nextColors)
      },
    )
    return () => {
      cancelled = true
    }
  }, [state.code, state.lang, state.theme])

  return { html, colors }
}
