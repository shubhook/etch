import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { formatColor, simulateImageData, toHex, visionFilterMatrix, VISION_INFO, type Rgba } from '../../../core/color/color.ts'
import { downloadBlob } from '../../../core/export.ts'
import { extractPalette, paletteTokens } from '../../../core/color/palette.ts'
import { exportBaseName, IMAGE_COLOR_MODES, PALETTE_FORMAT_IDS, VISION_IDS, type ImageColorsState } from '../../../core/types.ts'
import { Button, Row, Select, Slider } from '../../components/controls.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import type { ToolProps } from '../types.ts'
import { CodeSection, PreviewHeading } from '../design/kit.tsx'
import { optionSection } from '../text/kit.tsx'
import { ValueRows } from '../net/ValueRows.tsx'
import { Chip } from './kit.tsx'

const MODE_INFO = {
  palette: { name: 'Palette and picker', glyph: '●●●' },
  simulate: { name: 'Color vision', glyph: 'eye' },
} as const

const FORMAT_LABEL = { css: 'CSS variables', tailwind: 'Tailwind v4 @theme', scss: 'Sass variables', json: 'JSON' } as const

/** Pixels of the image scaled down to at most this many on the long side (enough for colors, fast). */
const SAMPLE_SIZE = 200

interface Loaded {
  url: string
  name: string
  width: number
  height: number
  /** Downscaled RGBA pixels and their size, for the palette and the picker. */
  pixels: ImageData
}

async function loadImage(file: File): Promise<Loaded> {
  const url = URL.createObjectURL(file)
  const img = new Image()
  img.src = url
  await img.decode()
  const scale = Math.min(1, SAMPLE_SIZE / Math.max(img.naturalWidth, img.naturalHeight))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  return { url, name: file.name, width: img.naturalWidth, height: img.naturalHeight, pixels: ctx.getImageData(0, 0, canvas.width, canvas.height) }
}

/** The full-size image with the simulation applied to every pixel. */
async function simulatedPng(url: string, vision: ImageColorsState['vision']): Promise<Blob> {
  const img = new Image()
  img.src = url
  await img.decode()
  const canvas = document.createElement('canvas')
  canvas.width = img.naturalWidth
  canvas.height = img.naturalHeight
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(img, 0, 0)
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height)
  simulateImageData(data.data, vision)
  ctx.putImageData(data, 0, 0)
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG export failed'))), 'image/png'))
}

/** The main colors of an image, a click-to-pick eyedropper, and color-vision previews. The image never leaves the tab. */
export function ImageColorsTool({ state, onChange }: ToolProps<'imagecolors'>) {
  const set = <K extends keyof ImageColorsState>(k: K, v: ImageColorsState[K]) => onChange({ ...state, [k]: v })
  const [image, setImage] = useState<Loaded | null>(null)
  const [picked, setPicked] = useState<Rgba | null>(null)
  const [error, setError] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const filterId = useId().replace(/:/g, '')

  // Release the previous object URL when the image changes or the tool closes.
  useEffect(
    () => () => {
      if (image) URL.revokeObjectURL(image.url)
    },
    [image],
  )

  const open = (file: File | undefined) => {
    if (!file) return
    if (!file.type.startsWith('image/')) return setError(`${file.name} is not an image.`)
    loadImage(file).then(
      (img) => {
        setImage(img)
        setPicked(null)
        setError(null)
      },
      () => setError(`Couldn't open ${file.name}.`),
    )
  }

  const palette = useMemo(() => (image ? extractPalette(image.pixels.data, state.count) : []), [image, state.count])
  const entries = palette.map((p, i) => ({ name: `image-${i + 1}`, color: p.color }))
  const code = paletteTokens(entries, state.format)
  const matrix = visionFilterMatrix(state.vision)

  const pick = (e: React.MouseEvent<HTMLImageElement>) => {
    if (!image) return
    const r = e.currentTarget.getBoundingClientRect()
    const x = Math.floor(((e.clientX - r.left) / r.width) * image.pixels.width)
    const y = Math.floor(((e.clientY - r.top) / r.height) * image.pixels.height)
    const i = (Math.min(y, image.pixels.height - 1) * image.pixels.width + Math.min(x, image.pixels.width - 1)) * 4
    const d = image.pixels.data
    setPicked({ r: d[i] / 255, g: d[i + 1] / 255, b: d[i + 2] / 255, a: d[i + 3] / 255 })
  }

  const drop = (
    <div
      className="flex min-h-64 flex-1 flex-col items-center justify-center gap-3 bg-sunken p-4 text-center text-[13px] text-mute"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault()
        open(e.dataTransfer.files[0])
      }}
      onPaste={(e) => open([...e.clipboardData.files][0])}
    >
      {image ? (
        <>
          <svg className="absolute size-0" aria-hidden="true">
            {matrix && (
              <filter id={filterId}>
                <feColorMatrix type="matrix" values={matrix} />
              </filter>
            )}
          </svg>
          <img
            src={image.url}
            alt={image.name}
            onClick={state.mode === 'palette' ? pick : undefined}
            className={`max-h-[420px] max-w-full rounded-control object-contain ${state.mode === 'palette' ? 'cursor-crosshair' : ''}`}
            style={state.mode === 'simulate' && matrix ? { filter: `url(#${filterId})` } : undefined}
          />
          <span>
            {image.name} · {image.width} × {image.height}
            {state.mode === 'palette' && ' · click to pick a color'}
          </span>
        </>
      ) : (
        <span>{error ?? 'Drop, paste or choose an image. It stays in this tab and is never uploaded.'}</span>
      )}
      <Button onClick={() => fileInput.current?.click()}>{image ? 'Choose another' : 'Choose image'}</Button>
      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          open(e.target.files?.[0])
          e.target.value = ''
        }}
      />
    </div>
  )

  return (
    <TextTool
      toolId="imagecolors"
      docName={state.name}
      fallbackName="image-palette"
      extension="css"
      inputView={drop}
      inputLabel="Image"
      outputLabel={state.mode === 'palette' ? `${palette.length} colors` : VISION_INFO[state.vision].name}
      outputMeta={state.mode === 'simulate' ? VISION_INFO[state.vision].note : null}
      outputText={state.mode === 'palette' ? code : ''}
      output={
        state.mode === 'palette' ? (
          image ? (
            <>
              <div className="flex h-28 gap-1 p-4">
                {palette.map((p, i) => (
                  <div key={i} className="flex min-w-0 flex-col gap-1" style={{ flex: Math.max(p.share, 0.06) }}>
                    <Chip color={p.color} className="min-h-0 flex-1 rounded-float" />
                    <span className="truncate text-center font-mono text-[12px] text-mute">{Math.round(p.share * 100)}%</span>
                  </div>
                ))}
              </div>
              {picked && (
                <>
                  <PreviewHeading meta="from the image">Picked color</PreviewHeading>
                  <div className="flex gap-3 px-4 pt-3">
                    <Chip color={picked} className="size-10 shrink-0 rounded-float" />
                  </div>
                  <ValueRows rows={(['hex', 'rgb', 'hsl', 'oklch'] as const).map((f) => ({ label: f.toUpperCase(), value: formatColor(picked, f) }))} />
                </>
              )}
              <CodeSection title={FORMAT_LABEL[state.format]} code={code} what="Palette" />
            </>
          ) : (
            <p className="m-0 px-4 py-3 text-[13px] text-mute">The palette shows here once you add an image.</p>
          )
        ) : (
          <div className="flex flex-col gap-2 p-4 text-[13px]">
            <p className="m-0 text-mute">
              The image on the left shows how it looks with {VISION_INFO[state.vision].name.toLowerCase()} ({VISION_INFO[state.vision].note || 'no change'}). Pick another
              type in the panel. Based on Machado et al. (2009).
            </p>
            {palette.length > 0 && (
              <div className="flex h-bar gap-1">
                {palette.map((p, i) => (
                  <span key={i} className="flex-1 rounded-[6px]" style={{ background: toHex(p.color), filter: matrix ? `url(#${filterId})` : undefined }} />
                ))}
              </div>
            )}
          </div>
        )
      }
      exports={
        state.mode === 'palette'
          ? undefined
          : [
              {
                id: 'png',
                label: 'Download simulated PNG',
                done: 'Downloaded the simulated image',
                disabled: !image || state.vision === 'normal',
                run: async () => {
                  const blob = await simulatedPng(image!.url, state.vision)
                  downloadBlob(blob, `${exportBaseName(image!.name.replace(/\.[^.]+$/, ''), 'image')}-${state.vision}.png`)
                },
              },
            ]
      }
      left={[
        optionSection({
          id: 'mode',
          title: 'Mode',
          value: state.mode,
          options: IMAGE_COLOR_MODES.map((m) => ({ value: m, ...MODE_INFO[m] })),
          onChange: (v) => set('mode', v),
        }),
        ...(state.mode === 'simulate'
          ? [
              optionSection({
                id: 'vision',
                title: 'Vision',
                value: state.vision,
                options: VISION_IDS.map((v) => ({ value: v, name: VISION_INFO[v].name, glyph: v.slice(0, 3) })),
                onChange: (v) => set('vision', v),
              }),
            ]
          : []),
      ]}
      right={
        state.mode === 'palette'
          ? [
              {
                id: 'palette',
                title: 'Palette',
                controls: 2,
                content: (
                  <>
                    <Slider id="ic-count" label="Colors" value={state.count} min={2} max={12} step={1} onChange={(v) => set('count', v)} />
                    <Row label="Format">
                      <Select value={state.format} options={PALETTE_FORMAT_IDS} labels={FORMAT_LABEL} onChange={(v) => set('format', v)} />
                    </Row>
                  </>
                ),
              },
            ]
          : []
      }
    />
  )
}
