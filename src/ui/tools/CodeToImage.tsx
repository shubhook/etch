import clsx from 'clsx'
import { useEffect, useRef, useState } from 'react'
import { canCopyImages, copyBlobToClipboard, downloadBlob, nodeToPngBlob } from '../../core/export.ts'
import { highlightToHtml, themeColors } from '../../core/highlight.ts'
import { CODE_LANGS, CODE_THEMES, type CodeState } from '../../core/types.ts'
import { Button, Checkbox, Readout, Row, Select, TextInput } from '../components/controls.tsx'
import { useRunAction, type ExportAction } from '../components/ExportMenu.tsx'
import { PIXEL_LOADING, PixelIcon } from '../components/icons.tsx'
import type { PanelSection } from '../components/SettingsPanel.tsx'
import { Stage, useZoom, ZoomToolbar } from '../components/Stage.tsx'
import { ToolLayout } from '../components/ToolLayout.tsx'
import type { ToolProps } from './types.ts'

const PNG_SCALE = 2
const BACKGROUNDS = [
  { value: '#d8dee9', name: 'Frost' },
  { value: '#f4efe6', name: 'Paper' },
  { value: '#ff8a5b', name: 'Coral' },
  { value: '#2f6bff', name: 'Cobalt' },
  { value: '#111111', name: 'Ink' },
]

export function CodeToImage({ state, onChange }: ToolProps<'code'>) {
  const set = <K extends keyof CodeState>(key: K, value: CodeState[K]) => onChange({ ...state, [key]: value })

  const { html, colors } = useHighlighted(state)
  const frameRef = useRef<HTMLDivElement>(null)
  const zoom = useZoom(1)
  const runAction = useRunAction()

  function renderPng() {
    if (!frameRef.current) return Promise.reject(new Error('Nothing to export yet'))
    return nodeToPngBlob(frameRef.current, {
      scale: PNG_SCALE,
      // The editing textarea sits over the code; leave it out of the image.
      filter: (node) => !(node instanceof HTMLTextAreaElement),
    })
  }

  const filename = (state.title.trim() || 'code').replace(/[^\w.-]+/g, '-') + '.png'
  const exports: ExportAction[] = [
    {
      id: 'png',
      label: 'Download PNG',
      done: `Downloaded ${filename}`,
      run: async () => downloadBlob(await renderPng(), filename),
    },
    {
      id: 'copy',
      label: 'Copy image',
      done: 'Image copied',
      disabled: !canCopyImages(),
      run: () => copyBlobToClipboard(renderPng()),
    },
  ]

  const { width, height } = zoom.size
  const sections: PanelSection[] = [
    {
      id: 'syntax',
      title: 'Syntax',
      tab: 'Style',
      controls: 3,
      content: (
        <>
          <Row label="Language" htmlFor="code-lang">
            <Select id="code-lang" value={state.lang} options={CODE_LANGS} onChange={(v) => set('lang', v)} />
          </Row>
          <Row label="Theme" htmlFor="code-theme">
            <Select id="code-theme" value={state.theme} options={CODE_THEMES} onChange={(v) => set('theme', v)} />
          </Row>
          <Row label="Gutter">
            <Checkbox checked={state.showLineNumbers} onChange={(v) => set('showLineNumbers', v)}>
              Line numbers
            </Checkbox>
          </Row>
        </>
      ),
    },
    {
      id: 'window',
      title: 'Window',
      tab: 'Style',
      controls: 2,
      content: (
        <>
          <Row label="Chrome">
            <Checkbox checked={state.windowChrome} onChange={(v) => set('windowChrome', v)}>
              Title bar
            </Checkbox>
          </Row>
          <Row label="Title" htmlFor="code-title">
            <TextInput id="code-title" value={state.title} onChange={(v) => set('title', v)} placeholder="file.ts" />
          </Row>
        </>
      ),
    },
    {
      id: 'frame',
      title: 'Frame',
      tab: 'Style',
      controls: 2,
      content: (
        <>
          <Row label="Padding" htmlFor="code-padding">
            <div className="flex h-9 items-center gap-3">
              <input
                id="code-padding"
                type="range"
                min={0}
                max={128}
                step={8}
                value={state.padding}
                onChange={(e) => set('padding', Number(e.target.value))}
                className="min-w-0 flex-1"
              />
              <span className="w-8 text-right font-mono text-xs tabular-nums">{state.padding}</span>
            </div>
          </Row>
          <Row label="Background">
            <div className="flex items-center gap-1 py-1.5">
              {BACKGROUNDS.map((bg) => (
                <button
                  key={bg.value}
                  type="button"
                  title={bg.name}
                  aria-label={`${bg.name} background`}
                  aria-pressed={state.background === bg.value}
                  onClick={() => set('background', bg.value)}
                  className={clsx(
                    'size-[22px] shrink-0 rounded-[3px] border border-line',
                    state.background === bg.value && 'outline-2 outline-offset-2 outline-ink',
                  )}
                  style={{ background: bg.value }}
                />
              ))}
              <input
                type="color"
                aria-label="Custom background"
                value={/^#[0-9a-f]{6}$/i.test(state.background) ? state.background : '#000000'}
                onChange={(e) => set('background', e.target.value)}
                className="h-[22px] w-[26px] shrink-0 cursor-pointer rounded-[3px] border border-line bg-transparent p-0"
              />
            </div>
          </Row>
        </>
      ),
    },
    {
      id: 'export',
      title: 'Export',
      tab: 'Export',
      controls: 1,
      content: (
        <>
          <Readout label="Frame" value={`${width} × ${height}`} />
          <Readout label={`PNG @${PNG_SCALE}x`} value={`${width * PNG_SCALE} × ${height * PNG_SCALE}`} />
          <div className="mt-2 grid grid-cols-2 gap-2">
            {exports.map((a, i) => (
              <Button key={a.id} variant={i === 0 ? 'primary' : 'default'} disabled={a.disabled} onClick={() => runAction(a)}>
                {a.label}
              </Button>
            ))}
          </div>
        </>
      ),
    },
  ]

  const lineCount = state.code.split('\n').length

  const canvas = (
    <Stage zoom={zoom} frameClassName="overflow-hidden rounded-frame shadow-hard">
      <div>
        <div ref={frameRef} style={{ padding: state.padding, background: state.background }}>
          <div
            className="min-w-[320px] overflow-hidden rounded-xl shadow-[0_20px_50px_-12px_rgb(0_0_0/0.45)]"
            style={{ background: colors?.bg, color: colors?.fg }}
          >
            {state.windowChrome && (
              <div className="relative flex h-10 items-center gap-2 px-4">
                <span className="size-3 rounded-full bg-[#ff5f57]" />
                <span className="size-3 rounded-full bg-[#febc2e]" />
                <span className="size-3 rounded-full bg-[#28c840]" />
                {state.title && (
                  <span className="absolute inset-x-20 truncate text-center text-xs opacity-60">{state.title}</span>
                )}
              </div>
            )}
            <div className={clsx('px-5 pb-5', !state.windowChrome && 'pt-5')}>
              {html ? (
                <div
                  className={clsx('code-editor', state.showLineNumbers && 'with-line-numbers')}
                  style={
                    {
                      '--ln-width': `${String(lineCount).length}ch`,
                      '--code-fg': colors?.fg,
                      caretColor: colors?.fg,
                    } as React.CSSProperties
                  }
                >
                  <div dangerouslySetInnerHTML={{ __html: html }} />
                  <CodeInput value={state.code} onChange={(v) => set('code', v)} />
                </div>
              ) : (
                <div className="flex h-24 items-center justify-center opacity-50">
                  <PixelIcon rows={PIXEL_LOADING} size={20} className="animate-pulse" />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </Stage>
  )

  return (
    <ToolLayout
      toolId="code"
      canvas={canvas}
      toolbar={<ZoomToolbar zoom={zoom} />}
      sections={sections}
      exports={exports}
    />
  )
}

/** Transparent textarea laid over the highlighted code, so editing happens on the image. */
function CodeInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key !== 'Tab' || e.shiftKey || e.metaKey || e.ctrlKey || e.altKey) return
    e.preventDefault()
    const el = e.currentTarget
    el.setRangeText('  ', el.selectionStart, el.selectionEnd, 'end')
    onChange(el.value)
  }
  return (
    <textarea
      aria-label="Code"
      value={value}
      rows={1}
      cols={1}
      wrap="off"
      spellCheck={false}
      autoCorrect="off"
      autoCapitalize="off"
      autoComplete="off"
      data-gramm="false"
      placeholder="Paste or type code"
      onKeyDown={onKeyDown}
      onChange={(e) => onChange(e.target.value)}
    />
  )
}

/** Highlight asynchronously; keep the last result on screen while the next one renders. */
function useHighlighted(state: CodeState) {
  const [html, setHtml] = useState('')
  const [colors, setColors] = useState<{ bg: string; fg: string } | null>(null)

  useEffect(() => {
    let cancelled = false
    // A single space keeps an empty editor one line tall.
    Promise.all([highlightToHtml(state.code || ' ', state.lang, state.theme), themeColors(state.theme)]).then(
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
