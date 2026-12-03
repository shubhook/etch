import clsx from 'clsx'
import { motion, useReducedMotion, useSpring } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { canCopyImages, copyBlobToClipboard, downloadBlob, nodeToPngBlob } from '../../core/export.ts'
import { highlightToHtml, themeColors, themePalette, type ThemePalette } from '../../core/highlight.ts'
import { CODE_LANGS, CODE_THEMES, type CodeLang, type CodeState, type CodeTheme } from '../../core/types.ts'
import {
  Button,
  PresetGrid,
  Readout,
  Row,
  Select,
  Slider,
  SwatchList,
  Toggle,
  TextInput,
} from '../components/controls.tsx'
import { useRunAction, type ExportAction } from '../components/ExportMenu.tsx'
import { PlusIcon } from '../components/icons.tsx'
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
export const LANG_NAMES: Record<CodeLang, string> = {
  typescript: 'TypeScript',
  javascript: 'JavaScript',
  tsx: 'TSX',
  jsx: 'JSX',
  python: 'Python',
  json: 'JSON',
  html: 'HTML',
  css: 'CSS',
  bash: 'Bash',
  go: 'Go',
  rust: 'Rust',
  sql: 'SQL',
  yaml: 'YAML',
  markdown: 'Markdown',
}
const THEME_NAMES: Record<CodeTheme, string> = {
  nord: 'Nord',
  dracula: 'Dracula',
  'github-dark': 'GitHub Dark',
  'github-light': 'GitHub Light',
}

export function CodeToImage({ state, onChange }: ToolProps<'code'>) {
  const set = <K extends keyof CodeState>(key: K, value: CodeState[K]) => onChange({ ...state, [key]: value })

  const { html, colors } = useHighlighted(state)
  const padding = useSmoothPadding(state.padding)
  const frameRef = useRef<HTMLDivElement>(null)
  const zoom = useZoom(1)
  const runAction = useRunAction()

  function renderPng() {
    if (!frameRef.current) return Promise.reject(new Error('Nothing to export yet'))
    // Export the final padding even if the spring is still settling.
    padding.jump(state.padding)
    frameRef.current.style.padding = `${state.padding}px`
    return nodeToPngBlob(frameRef.current, {
      scale: PNG_SCALE,
      // The editing textarea sits over the code; leave it out of the image.
      filter: (node) => !(node instanceof HTMLTextAreaElement),
    })
  }

  // "debounce.ts" exports as "debounce.png", not "debounce.ts.png".
  const filename = (state.title.trim().replace(/\.[a-z0-9]{1,5}$/i, '') || 'code').replace(/[^\w.-]+/g, '-') + '.png'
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
  const palettes = useThemePalettes()
  const isPreset = BACKGROUNDS.some((bg) => bg.value === state.background)
  const customValue = /^#[0-9a-f]{6}$/i.test(state.background) ? state.background : '#000000'
  const customInput = useRef<HTMLInputElement>(null)

  const left: PanelSection[] = [
    {
      id: 'theme',
      title: 'Theme',
      controls: 1,
      content: (
        <PresetGrid
          label="Syntax theme"
          value={state.theme}
          onChange={(v) => set('theme', v)}
          options={CODE_THEMES.map((t) => ({ value: t, name: THEME_NAMES[t], preview: <ThemeSwatch palette={palettes[t]} /> }))}
        />
      ),
    },
    {
      id: 'background',
      title: 'Background',
      controls: 1,
      action: (
        <button
          type="button"
          aria-label="Add custom background"
          title="Custom color"
          onClick={() => customInput.current?.click()}
          className="press flex size-8 items-center justify-center rounded-control text-mute hover:bg-sunken hover:text-ink"
        >
          <PlusIcon />
        </button>
      ),
      content: (
        <>
          <SwatchList
            label="Background"
            value={state.background}
            onChange={(v) => set('background', v)}
            options={[
              ...BACKGROUNDS,
              ...(isPreset ? [] : [{ value: state.background, name: customValue.toUpperCase() }]),
            ]}
          />
          {/* Opened by the "+" in the section header; kept in the layout (not display:none) so Safari opens it. */}
          <input
            ref={customInput}
            type="color"
            tabIndex={-1}
            aria-hidden="true"
            value={customValue}
            onChange={(e) => set('background', e.target.value)}
            className="pointer-events-none absolute size-0 opacity-0"
          />
        </>
      ),
    },
  ]

  const right: PanelSection[] = [
    {
      id: 'syntax',
      title: 'Syntax',
      controls: 2,
      content: (
        <>
          <Row label="Language" htmlFor="code-lang">
            <Select id="code-lang" value={state.lang} options={CODE_LANGS} labels={LANG_NAMES} onChange={(v) => set('lang', v)} />
          </Row>
          <Toggle label="Line numbers" checked={state.showLineNumbers} onChange={(v) => set('showLineNumbers', v)} />
        </>
      ),
    },
    {
      id: 'window',
      title: 'Window',
      controls: 2,
      content: (
        <>
          <Toggle label="Title bar" checked={state.windowChrome} onChange={(v) => set('windowChrome', v)} />
          <Row label="Title" htmlFor="code-title">
            <TextInput id="code-title" value={state.title} onChange={(v) => set('title', v)} placeholder="file.ts" />
          </Row>
        </>
      ),
    },
    {
      id: 'frame',
      title: 'Frame',
      controls: 1,
      content: (
        <Slider
          id="code-padding"
          label="Padding"
          value={state.padding}
          min={0}
          max={128}
          step={4}
          unit="px"
          onChange={(v) => set('padding', v)}
        />
      ),
    },
    {
      id: 'export',
      title: 'Export',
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
    <Stage zoom={zoom} frameClassName="overflow-hidden rounded-frame shadow-frame">
      <div>
        <motion.div ref={frameRef} style={{ padding, background: state.background }}>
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
                <div className="flex h-24 items-center justify-center text-[13px] opacity-50">Loading highlighter…</div>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </Stage>
  )

  return (
    <ToolLayout
      toolId="code"
      canvas={canvas}
      toolbar={<ZoomToolbar zoom={zoom} />}
      left={left}
      right={right}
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

/** Small theme chip: the theme background with three token-colored bars. */
function ThemeSwatch({ palette }: { palette?: ThemePalette }) {
  if (!palette) return <span className="size-full bg-sunken" />
  return (
    <span className="flex size-full items-center gap-1 px-2" style={{ background: palette.bg }}>
      <span className="h-1 w-3" style={{ background: palette.tokens[0] }} />
      <span className="h-1 w-4" style={{ background: palette.tokens[1] }} />
      <span className="h-1 w-2.5" style={{ background: palette.tokens[2] }} />
    </span>
  )
}

function useThemePalettes(): Partial<Record<CodeTheme, ThemePalette>> {
  const [palettes, setPalettes] = useState<Partial<Record<CodeTheme, ThemePalette>>>({})
  useEffect(() => {
    let cancelled = false
    Promise.all(CODE_THEMES.map((t) => themePalette(t).then((p) => [t, p] as const))).then((entries) => {
      if (!cancelled) setPalettes(Object.fromEntries(entries))
    })
    return () => {
      cancelled = true
    }
  }, [])
  return palettes
}

/**
 * Frame padding eased with a critically damped spring, so slider steps and
 * click-to-jump changes glide instead of snapping. The canvas fit-zoom follows
 * the measured size, so it eases along. Reduced motion: jumps straight there.
 */
function useSmoothPadding(target: number) {
  const reduce = useReducedMotion()
  const padding = useSpring(target, { stiffness: 900, damping: 60, restDelta: 0.5 })
  useEffect(() => {
    if (reduce) padding.jump(target)
    else padding.set(target)
  }, [target, reduce, padding])
  return padding
}
