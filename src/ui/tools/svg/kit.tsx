// Pieces shared by the SVG and icon tools: safe SVG previews, the icon source
// (a letter, an emoji or a dropped image), and turning icon file plans into
// PNG, ICO and ZIP bytes through the one export pipeline in core/export.ts.

import { useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { toHex, tryParseColor } from '../../../core/color/color.ts'
import { svgToPngBlob } from '../../../core/export.ts'
import { encodeIco } from '../../../core/svg/ico.ts'
import { iconSvg, type IconContent, type IconShape } from '../../../core/svg/icon.ts'
import type { IconFile } from '../../../core/svg/iconsets.ts'
import { svgDataUri, trySvg } from '../../../core/svg/svg.ts'
import { ICON_FONTS, ICON_SOURCES, SVG_BACKDROPS, type FaviconState } from '../../../core/types.ts'
import type { ZipEntry } from '../../../core/zip.ts'
import { ColorField } from '../../components/ColorField.tsx'
import { Button, Row, Select, Slider, TextInput } from '../../components/controls.tsx'
import { CHECKER } from '../../components/ColorField.tsx'
import type { PanelSection } from '../../components/SettingsPanel.tsx'
import { optionSection } from '../text/kit.tsx'

// ---- previews ----

export type Backdrop = (typeof SVG_BACKDROPS)[number]

export const BACKDROP_STYLE: Record<Backdrop, CSSProperties> = {
  checker: { background: CHECKER },
  light: { background: '#ffffff' },
  dark: { background: '#18181b' },
}

const BACKDROP_NAME: Record<Backdrop, string> = { checker: 'Transparent', light: 'Light', dark: 'Dark' }

export function backdropSection(value: Backdrop, onChange: (v: Backdrop) => void): PanelSection {
  return {
    id: 'backdrop',
    title: 'Background',
    controls: 1,
    content: (
      <div role="radiogroup" aria-label="Preview background" className="-mx-2 flex flex-col">
        {SVG_BACKDROPS.map((b) => (
          <button
            key={b}
            type="button"
            role="radio"
            aria-checked={value === b}
            onClick={() => onChange(b)}
            className={`flex h-8 items-center gap-3 rounded-float px-2 text-left text-[13px] font-medium ${value === b ? 'bg-sunken text-ink' : 'text-mute hover:bg-sunken/60 hover:text-ink'}`}
          >
            <span className="size-4 shrink-0 rounded-[4px] border border-black/10" style={BACKDROP_STYLE[b]} />
            {BACKDROP_NAME[b]}
          </button>
        ))}
      </div>
    ),
  }
}

/**
 * An SVG drawn through <img>, never injected into the page: scripts, event
 * handlers and external loads in pasted or linked markup can't run.
 */
export function SvgImg({ svg, alt = '', className, style }: { svg: string; alt?: string; className?: string; style?: CSSProperties }) {
  return <img src={svgDataUri(svg)} alt={alt} draggable={false} className={className} style={style} />
}

/** A preview area with a chosen background. */
export function PreviewBox({ backdrop, children, className = '' }: { backdrop: Backdrop; children: ReactNode; className?: string }) {
  return (
    <div className={`flex items-center justify-center overflow-hidden rounded-float border border-line p-6 ${className}`} style={BACKDROP_STYLE[backdrop]}>
      {children}
    </div>
  )
}

/** Reads a dropped .svg (or any text file) into a text input. */
export function readTextFile(file: File, onText: (text: string) => void) {
  void file.text().then(onText)
}

// ---- icon sources ----

export interface LoadedSource {
  name: string
  content: Exclude<IconContent, { kind: 'text' }>
}

function readDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

/** An image for an icon: an SVG (kept as markup) or a raster file (kept as a data: URI). It stays in memory. */
export function useIconSource() {
  const [source, setSource] = useState<LoadedSource | null>(null)
  const [error, setError] = useState<string | null>(null)

  const openText = (text: string, name = 'Pasted SVG') => {
    const r = trySvg(text.trim())
    if (r.error) return setError(`${name}: ${r.error.message} (line ${r.error.line}).`)
    setSource({ name, content: { kind: 'svg', svg: r.svg } })
    setError(null)
  }

  const openFile = async (file: File | undefined) => {
    if (!file) return
    try {
      if (file.type === 'image/svg+xml' || /\.svg$/i.test(file.name)) return openText(await file.text(), file.name)
      if (!file.type.startsWith('image/')) return setError(`${file.name} is not an image.`)
      const href = await readDataUrl(file)
      const img = new Image()
      img.src = href
      await img.decode()
      setSource({ name: file.name, content: { kind: 'image', href, width: img.naturalWidth, height: img.naturalHeight } })
      setError(null)
    } catch {
      setError(`Couldn't open ${file.name}.`)
    }
  }

  return { source, error, openText, openFile, clear: () => setSource(null) }
}

export type IconSource = ReturnType<typeof useIconSource>

/** Drop, paste or pick handlers for any element that should accept an icon image. */
export function dropHandlers(src: IconSource) {
  return {
    onDragOver: (e: React.DragEvent) => e.preventDefault(),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault()
      void src.openFile(e.dataTransfer.files[0])
    },
    onPaste: (e: React.ClipboardEvent) => {
      const file = [...e.clipboardData.files][0]
      if (file) return void src.openFile(file)
      const text = e.clipboardData.getData('text/plain')
      if (/<svg[\s>]/i.test(text)) src.openText(text)
    },
  }
}

/** The empty state of an icon canvas in image mode. */
export function DropHint({ src }: { src: IconSource }) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <div className="flex w-80 max-w-full flex-col items-center gap-3 rounded-frame border border-dashed border-line bg-panel p-8 text-center text-[13px] text-mute">
      <span>{src.error ?? 'Drop, paste or choose an SVG or image. It stays in this tab and is never uploaded.'}</span>
      <Button onClick={() => input.current?.click()}>Choose image</Button>
      <FileInput inputRef={input} src={src} />
    </div>
  )
}

function FileInput({ inputRef, src }: { inputRef: React.RefObject<HTMLInputElement | null>; src: IconSource }) {
  return (
    <input
      ref={inputRef}
      type="file"
      accept="image/*,.svg"
      className="hidden"
      onChange={(e) => {
        void src.openFile(e.target.files?.[0])
        e.target.value = ''
      }}
    />
  )
}

// ---- the icon design (shared by favicons and app icons) ----

type Glyph = Pick<FaviconState, 'source' | 'text' | 'font' | 'weight' | 'textSize' | 'fg' | 'bg' | 'padding'>

const FONT_LABEL = { sans: 'Sans serif', serif: 'Serif', mono: 'Monospace', rounded: 'Rounded' } as const

/** What the icon shows, or null in image mode before an image is chosen. */
export function iconContent(g: Glyph, src: IconSource): IconContent | null {
  if (g.source === 'text') return { kind: 'text', text: g.text, font: g.font, weight: g.weight, color: g.fg, size: g.textSize }
  return src.source?.content ?? null
}

export function sourceSection<G extends Glyph>(g: G, set: <K extends keyof G>(k: K, v: G[K]) => void): PanelSection {
  return optionSection({
    id: 'source',
    title: 'Source',
    value: g.source,
    options: ICON_SOURCES.map((s) => (s === 'text' ? { value: s, name: 'Letter or emoji', glyph: 'Aa' } : { value: s, name: 'SVG or image', glyph: 'img' })),
    onChange: (v) => set('source', v as G['source']),
  })
}

/** Right-panel sections for the icon's content: text settings, or the chosen image and its padding. */
export function glyphSections<G extends Glyph>(g: G, set: <K extends keyof G>(k: K, v: G[K]) => void, src: IconSource, id: string): PanelSection[] {
  if (g.source === 'text') {
    return [
      {
        id: 'text',
        title: 'Text',
        controls: 5,
        content: (
          <>
            <Row label="Text" htmlFor={`${id}-text`}>
              <TextInput id={`${id}-text`} value={g.text} onChange={(v) => set('text', v as G['text'])} placeholder="A or 🔥" />
            </Row>
            <Row label="Font">
              <Select value={g.font} options={ICON_FONTS} labels={FONT_LABEL} onChange={(v) => set('font', v as G['font'])} />
            </Row>
            <Slider id={`${id}-weight`} label="Weight" value={g.weight} min={100} max={900} step={100} onChange={(v) => set('weight', v as G['weight'])} />
            <Slider id={`${id}-size`} label="Size" value={g.textSize} min={10} max={120} step={1} unit="%" onChange={(v) => set('textSize', v as G['textSize'])} />
            <Row label="Color">
              <ColorField value={g.fg} onChange={(v) => set('fg', v as G['fg'])} />
            </Row>
          </>
        ),
      },
    ]
  }
  return [
    {
      id: 'image',
      title: 'Image',
      controls: 2,
      content: <ImageControls src={src} padding={g.padding} onPadding={(v) => set('padding', v as G['padding'])} id={id} />,
    },
  ]
}

function ImageControls({ src, padding, onPadding, id }: { src: IconSource; padding: number; onPadding: (v: number) => void; id: string }) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <Row label="File">
        <div className="flex min-w-0 items-center gap-2">
          <span className="min-w-0 flex-1 truncate text-[13px]" title={src.source?.name}>
            {src.source?.name ?? <span className="text-mute">None</span>}
          </span>
          <Button onClick={() => input.current?.click()}>{src.source ? 'Replace' : 'Choose'}</Button>
          <FileInput inputRef={input} src={src} />
        </div>
      </Row>
      <Slider id={`${id}-padding`} label="Padding" value={padding} min={0} max={40} step={1} unit="%" onChange={onPadding} />
    </>
  )
}

/** Draws one size of the icon. */
export function drawIcon(content: IconContent, g: Glyph, size: number, shape: IconShape, contentScale = 1): string {
  return iconSvg(content, { size, shape, bg: g.bg, box: 1 - (2 * g.padding) / 100, contentScale })
}

// ---- files ----

export async function pngBytes(svg: string): Promise<Uint8Array<ArrayBuffer>> {
  return new Uint8Array(await (await svgToPngBlob(svg, { scale: 1 })).arrayBuffer())
}

export async function icoBytes(draw: (size: number) => string, sizes: number[]): Promise<Uint8Array<ArrayBuffer>> {
  const images = await Promise.all(sizes.map(async (size) => ({ size, png: await pngBytes(draw(size)) })))
  return encodeIco(images)
}

/** Every file in an icon set, drawn and encoded. */
export async function renderIconFiles(files: IconFile[], draw: (size: number, shape: IconShape, contentScale?: number) => string): Promise<ZipEntry[]> {
  return Promise.all(
    files.map(async (f): Promise<ZipEntry> => {
      switch (f.type) {
        case 'png':
          return { name: f.path, data: await pngBytes(draw(f.size, f.shape, f.contentScale)) }
        case 'ico':
          return { name: f.path, data: await icoBytes((size) => draw(size, f.shape), f.sizes) }
        case 'svg':
          return { name: f.path, data: draw(32, f.shape) }
        case 'text':
          return { name: f.path, data: f.text }
      }
    }),
  )
}

export function bytesBlob(bytes: Uint8Array<ArrayBuffer>, type: string): Blob {
  return new Blob([bytes], { type })
}

/** A color as #rrggbb for places that only take hex (manifests, Android resources). */
export function hexOf(color: string, fallback = '#ffffff'): string {
  const c = tryParseColor(color)
  return c ? toHex(c) : fallback
}
