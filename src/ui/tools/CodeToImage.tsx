import clsx from 'clsx'
import { motion } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { canCopyImages, copyBlobToClipboard, downloadBlob, nodeToPngBlob } from '../../core/export.ts'
import { highlightToHtml, themeColors, themePalette, type ThemePalette } from '../../core/highlight.ts'
import {
  CODE_ASPECTS,
  CODE_GRADIENTS,
  CODE_LANGS,
  CODE_THEMES,
  codeBackgroundCss,
  exportBaseName,
  type CodeAspect,
  type CodeGradient,
  type CodeLang,
  type CodeState,
  type CodeTheme,
} from '../../core/types.ts'
import {
  Readout,
  Row,
  Segmented,
  Select,
  Slider,
  SwatchList,
  Toggle,
  TextInput,
} from '../components/controls.tsx'
import type { ExportAction } from '../components/ExportMenu.tsx'
import { AspectIcon, FillIcon, GradientIcon, PlusIcon, ThemeIcon } from '../components/icons.tsx'
import type { PanelSection } from '../components/SettingsPanel.tsx'
import { Stage, useZoom, ZoomToolbar } from '../components/Stage.tsx'
import { ToolLayout } from '../components/ToolLayout.tsx'
import { nextPaint, useSmooth, useSmoothNumber } from '../useSmooth.ts'
import type { ToolProps } from './types.ts'
import { MOVE, TAP, TAP_TRANSITION } from '../motion.ts'

const BACKGROUNDS = [
  { value: '#d8dee9', name: 'Frost' },
  { value: '#f4efe6', name: 'Paper' },
  { value: '#ffffff', name: 'White' },
  { value: '#e8dcc6', name: 'Sand' },
  { value: '#cdebd8', name: 'Mint' },
  { value: '#ddd3f2', name: 'Lilac' },
  { value: '#f5c6cf', name: 'Rose' },
  { value: '#ff8a5b', name: 'Coral' },
  { value: '#2f6bff', name: 'Cobalt' },
  { value: '#3b4252', name: 'Slate' },
  { value: '#111111', name: 'Ink' },
]
const GRADIENT_NAMES: Record<CodeGradient, string> = {
  dusk: 'Dusk',
  lagoon: 'Lagoon',
  peach: 'Peach',
  meadow: 'Meadow',
  orchid: 'Orchid',
  steel: 'Steel',
}
const ASPECT_NAMES: Record<CodeAspect, string> = {
  auto: 'Fit to code',
  '1:1': 'Square',
  '4:5': 'Portrait',
  '16:9': 'Wide',
  '3:2': 'Classic',
  '9:16': 'Story',
}
const SCALES = [1, 2, 3, 4] as const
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
  'one-dark-pro': 'One Dark Pro',
  'tokyo-night': 'Tokyo Night',
  'catppuccin-mocha': 'Catppuccin Mocha',
  'catppuccin-latte': 'Catppuccin Latte',
  'rose-pine': 'Rosé Pine',
  'vitesse-dark': 'Vitesse Dark',
  'vitesse-light': 'Vitesse Light',
  'min-light': 'Min Light',
}

export function CodeToImage({ state, onChange }: ToolProps<'code'>) {
  const set = <K extends keyof CodeState>(key: K, value: CodeState[K]) => onChange({ ...state, [key]: value })

  const { html, colors } = useHighlighted(state)
  const frameRef = useRef<HTMLDivElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const zoom = useZoom(1)

  // The aspect ratio grows the backdrop around the card. Its minimum size is
  // computed from the card's measured size and eased with a CSS transition
  // (ease-in-out, on-screen movement); padding eases with a spring.
  const card = useElementSize(cardRef)
  const target = aspectBox(card, state.padding, state.aspect)
  const padding = useSmooth(state.padding)
  // Everything else a slider drives eases the same way.
  const [fontSize, settleFont] = useSmoothNumber(state.fontSize)
  const [lineHeight, settleLine] = useSmoothNumber(state.lineHeight, 0.005)
  const [cardPadding, settleCardPad] = useSmoothNumber(state.cardPadding)
  const [cardRadius, settleRadius] = useSmoothNumber(state.cardRadius)
  const [shadowBlur, settleBlur] = useSmoothNumber(state.shadowBlur)
  const [shadowOpacity, settleOpacity] = useSmoothNumber(state.shadowOpacity)
  const [shadowOffset, settleOffset] = useSmoothNumber(state.shadowOffset)
  // Motion can't animate min-width/min-height directly, so the aspect box eases
  // through the same springs and is written as plain style.
  const [frameMinW, settleMinW] = useSmoothNumber(target.width)
  const [frameMinH, settleMinH] = useSmoothNumber(target.height)
  const settleAll = () =>
    [settleFont, settleLine, settleCardPad, settleRadius, settleBlur, settleOpacity, settleOffset, settleMinW, settleMinH].forEach((f) => f())

  function renderPng() {
    const frame = frameRef.current
    if (!frame) return Promise.reject(new Error('Nothing to export yet'))
    // Export the final values even if the springs are still settling.
    padding.jump(state.padding)
    frame.style.padding = `${state.padding}px`
    settleAll()
    // Returned synchronously as a promise, so clipboard writes keep the click's permission.
    return nextPaint().then(() => {
      return nodeToPngBlob(frame, {
        scale: state.scale,
        // The editing textarea sits over the code; leave it out of the image.
        filter: (node) => !(node instanceof HTMLTextAreaElement),
      })
    })
  }

  // "debounce.ts" exports as "debounce.png", not "debounce.ts.png".
  // Named after the document; otherwise the window title ("debounce.ts" -> "debounce").
  const filename = exportBaseName(state.name, state.title.trim().replace(/\.[a-z0-9]{1,5}$/i, '') || 'code') + '.png'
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
  const isHex = /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(state.background)
  const isCustom = isHex && !BACKGROUNDS.some((bg) => bg.value === state.background)
  const customValue = /^#[0-9a-f]{6}$/i.test(state.background) ? state.background : '#000000'
  const customInput = useRef<HTMLInputElement>(null)
  const background = codeBackgroundCss(state.background)

  const left: PanelSection[] = [
    {
      id: 'aspect',
      icon: AspectIcon,
      title: 'Aspect ratio',
      controls: 1,
      content: (
        <SwatchList
          label="Aspect ratio"
          value={state.aspect}
          onChange={(v) => set('aspect', v)}
          options={CODE_ASPECTS.map((a) => ({
            value: a,
            name: ASPECT_NAMES[a],
            hint: a === 'auto' ? undefined : a,
            swatch: <AspectGlyph aspect={a} />,
          }))}
        />
      ),
    },
    {
      id: 'theme',
      icon: ThemeIcon,
      title: 'Theme',
      controls: 1,
      content: (
        <SwatchList
          label="Syntax theme"
          value={state.theme}
          onChange={(v) => set('theme', v)}
          options={CODE_THEMES.map((t) => ({ value: t, name: THEME_NAMES[t], swatch: <ThemeSwatch palette={palettes[t]} /> }))}
        />
      ),
    },
    {
      id: 'background',
      icon: FillIcon,
      title: 'Background',
      controls: 1,
      action: (
        <motion.button
          whileTap={TAP}
          transition={TAP_TRANSITION}
          type="button"
          aria-label="Add custom background"
          title="Custom color"
          onClick={() => customInput.current?.click()}
          className="flex size-8 items-center justify-center rounded-control text-mute hover:bg-sunken hover:text-ink"
        >
          <PlusIcon />
        </motion.button>
      ),
      content: (
        <>
          <SwatchList
            label="Background"
            value={state.background}
            onChange={(v) => set('background', v)}
            options={[
              { value: 'transparent', name: 'None', swatch: <span className="checker size-4 shrink-0 rounded-[4px] border border-black/10" /> },
              ...BACKGROUNDS,
              ...(isCustom ? [{ value: state.background, name: customValue.toUpperCase() }] : []),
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
    {
      id: 'gradient',
      icon: GradientIcon,
      title: 'Gradient',
      controls: 1,
      content: (
        <SwatchList
          label="Gradient background"
          value={state.background}
          onChange={(v) => set('background', v)}
          options={(Object.keys(CODE_GRADIENTS) as CodeGradient[]).map((g) => ({
            value: `gradient:${g}`,
            name: GRADIENT_NAMES[g],
            swatch: (
              <span
                className="size-4 shrink-0 rounded-[4px] border border-black/10"
                style={{ background: codeBackgroundCss(`gradient:${g}`) }}
              />
            ),
          }))}
        />
      ),
    },
  ]

  // More than 8 controls, so the panel groups sections into tabs.
  const right: PanelSection[] = [
    {
      id: 'syntax',
      title: 'Syntax',
      tab: 'Code',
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
      id: 'type',
      title: 'Typography',
      tab: 'Code',
      controls: 2,
      content: (
        <>
          <Slider id="code-font-size" label="Font size" value={state.fontSize} min={10} max={24} step={1} unit="px" onChange={(v) => set('fontSize', v)} />
          <Slider id="code-line-height" label="Line height" value={state.lineHeight} min={1.2} max={2} step={0.1} onChange={(v) => set('lineHeight', Math.round(v * 10) / 10)} />
        </>
      ),
    },
    {
      id: 'window',
      title: 'Window',
      tab: 'Code',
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
      id: 'card',
      title: 'Card',
      tab: 'Style',
      controls: 2,
      content: (
        <>
          <Slider id="code-card-radius" label="Corner radius" value={state.cardRadius} min={0} max={24} step={4} unit="px" onChange={(v) => set('cardRadius', v)} />
          <Slider id="code-card-padding" label="Inner padding" value={state.cardPadding} min={8} max={48} step={4} unit="px" onChange={(v) => set('cardPadding', v)} />
        </>
      ),
    },
    {
      id: 'shadow',
      title: 'Shadow',
      tab: 'Style',
      controls: 3,
      content: (
        <>
          <Slider id="code-shadow-blur" label="Blur" value={state.shadowBlur} min={0} max={96} step={4} unit="px" onChange={(v) => set('shadowBlur', v)} />
          <Slider id="code-shadow-opacity" label="Opacity" value={state.shadowOpacity} min={0} max={100} step={5} unit="%" onChange={(v) => set('shadowOpacity', v)} />
          <Slider id="code-shadow-offset" label="Offset" value={state.shadowOffset} min={0} max={48} step={4} unit="px" onChange={(v) => set('shadowOffset', v)} />
        </>
      ),
    },
    {
      id: 'frame',
      title: 'Frame',
      tab: 'Style',
      controls: 1,
      content: (
        <Slider id="code-padding" label="Padding" value={state.padding} min={0} max={128} step={4} unit="px" onChange={(v) => set('padding', v)} />
      ),
    },
    {
      id: 'export',
      title: 'Export',
      tab: 'Export',
      controls: 1,
      content: (
        <>
          <Row label="Scale">
            <Segmented
              label="PNG scale"
              value={String(state.scale)}
              options={SCALES.map((n) => ({ value: String(n), label: `${n}x` }))}
              onChange={(v) => set('scale', Number(v))}
            />
          </Row>
          <Readout label="Frame" value={`${width} × ${height}`} />
          <Readout label={`PNG @${state.scale}x`} value={`${width * state.scale} × ${height * state.scale}`} />
        </>
      ),
    },
  ]

  const lineCount = state.code.split('\n').length

  const cardShadow =
    shadowOpacity > 0.5
      ? `0 ${shadowOffset}px ${shadowBlur}px ${-shadowBlur / 4}px rgb(0 0 0 / ${shadowOpacity / 100})`
      : 'none'

  const canvas = (
    <Stage
      zoom={zoom}
      frameClassName={clsx('overflow-hidden rounded-frame shadow-frame', state.background === 'transparent' && 'checker')}
    >
      <div>
        <motion.div
          ref={frameRef}
          className="flex items-center justify-center"
          style={{ padding, background, minWidth: frameMinW, minHeight: frameMinH }}
        >
          <div
            ref={cardRef}
            className="min-w-[320px] overflow-hidden"
            style={{ background: colors?.bg, color: colors?.fg, borderRadius: cardRadius, boxShadow: cardShadow }}
          >
            {state.windowChrome && (
              <div className="relative flex h-10 items-center gap-2" style={{ paddingInline: cardPadding }}>
                <span className="size-3 rounded-full bg-[#ff5f57]" />
                <span className="size-3 rounded-full bg-[#febc2e]" />
                <span className="size-3 rounded-full bg-[#28c840]" />
                {state.title && (
                  <span className="absolute inset-x-20 truncate text-center text-xs opacity-60">{state.title}</span>
                )}
              </div>
            )}
            <div
              style={{
                paddingInline: cardPadding,
                paddingBottom: cardPadding,
                paddingTop: state.windowChrome ? 0 : cardPadding,
              }}
            >
              {html ? (
                <motion.div
                  className="code-editor"
                  // --ln runs 0 -> 1: the gutter slides in and the code eases over (see index.css).
                  initial={false}
                  animate={{ '--ln': state.showLineNumbers ? 1 : 0 } as Record<string, number>}
                  transition={MOVE}
                  style={
                    {
                      '--ln-width': `${String(lineCount).length}ch`,
                      '--code-fg': colors?.fg,
                      caretColor: colors?.fg,
                      fontSize,
                      lineHeight,
                    } as React.CSSProperties
                  }
                >
                  <div dangerouslySetInnerHTML={{ __html: html }} />
                  <CodeInput value={state.code} onChange={(v) => set('code', v)} />
                </motion.div>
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

/** 16px theme swatch: the theme's background with a dot in its function-name color. */
function ThemeSwatch({ palette }: { palette?: ThemePalette }) {
  return (
    <span
      className="flex size-4 shrink-0 items-center justify-center rounded-[4px] border border-black/10 bg-sunken"
      style={palette ? { background: palette.bg } : undefined}
    >
      {palette && <span className="size-2 rounded-full" style={{ background: palette.tokens[1] }} />}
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

/** Untransformed size of an element (offsetWidth ignores the canvas zoom). */
function useElementSize(ref: React.RefObject<HTMLElement | null>) {
  const [size, setSize] = useState({ width: 0, height: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => setSize({ width: el.offsetWidth, height: el.offsetHeight })
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])
  return size
}

/**
 * Minimum frame size for an aspect ratio: the card plus padding, grown along
 * one axis until the ratio holds. Never crops; "auto" adds nothing.
 */
function aspectBox(card: { width: number; height: number }, padding: number, aspect: CodeAspect) {
  if (aspect === 'auto' || !card.width) return { width: 0, height: 0 }
  const [a, b] = aspect.split(':').map(Number)
  const ratio = a / b
  const w = card.width + padding * 2
  const h = card.height + padding * 2
  return w / h < ratio ? { width: Math.ceil(h * ratio), height: h } : { width: w, height: Math.ceil(w / ratio) }
}

/** 16px glyph: an outline rectangle in the ratio's proportions. */
function AspectGlyph({ aspect }: { aspect: CodeAspect }) {
  if (aspect === 'auto') {
    return <span className="size-4 shrink-0 rounded-[4px] border border-dashed border-mute/60" />
  }
  const [a, b] = aspect.split(':').map(Number)
  const w = a >= b ? 16 : Math.round((16 * a) / b)
  const h = a >= b ? Math.round((16 * b) / a) : 16
  return (
    <span className="flex size-4 shrink-0 items-center justify-center">
      <span className="rounded-[2px] border border-mute/70" style={{ width: w, height: h }} />
    </span>
  )
}
