import clsx from 'clsx'
import { AnimatePresence, motion, useTransform } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { canCopyImages, copyBlobToClipboard, downloadBlob, nodeToPngBlob } from '../../core/export.ts'
import {
  codeBackgroundCss,
  exportBaseName,
  SHOT_BORDERS,
  SHOT_CHROMES,
  SHOT_TILTS,
  type ShotBorder,
  type ShotChrome,
  type ShotState,
  type ShotTilt,
  type ToolId,
} from '../../core/types.ts'
import { Button, Readout, Row, Segmented, Slider, SwatchList, TextInput } from '../components/controls.tsx'
import type { ExportAction } from '../components/ExportMenu.tsx'
import { ImageIcon, TiltIcon, WindowIcon } from '../components/icons.tsx'
import type { PanelSection } from '../components/SettingsPanel.tsx'
import { Stage, useZoom, ZoomToolbar } from '../components/Stage.tsx'
import { ToolLayout } from '../components/ToolLayout.tsx'
import { ENTER, EXIT, MOVE } from '../motion.ts'
import { nextPaint, useSmooth, useSmoothNumber } from '../useSmooth.ts'
import { aspectBox, frameSections, SCALES, useElementSize } from './frame.tsx'
import type { ToolProps } from './types.ts'

/** Screenshots wider than this are shown (and exported at 1x) at this width; retina shots stay sharp at 2x. */
const MAX_DISPLAY_WIDTH = 1024
/** Size of the empty drop area before an image is added. */
const EMPTY_SIZE = { width: 720, height: 450 }

const CHROME_NAMES: Record<ShotChrome, string> = { none: 'None', mac: 'macOS window', browser: 'Browser' }
const TILT_NAMES: Record<ShotTilt, string> = { flat: 'Flat', left: 'Tilt left', right: 'Tilt right', top: 'Tilt back' }
const BORDER_NAMES: Record<ShotBorder, string> = { none: 'None', light: 'Light', dark: 'Dark' }
/** Card rotation per tilt preset, seen through a 1600px perspective. */
const TILTS: Record<ShotTilt, { rotateX: number; rotateY: number }> = {
  flat: { rotateX: 0, rotateY: 0 },
  left: { rotateX: 4, rotateY: 14 },
  right: { rotateX: 4, rotateY: -14 },
  top: { rotateX: 18, rotateY: 0 },
}
const BORDER_RING: Record<ShotBorder, string | null> = {
  none: null,
  light: 'rgb(255 255 255 / 0.55)',
  dark: 'rgb(0 0 0 / 0.18)',
}

/**
 * Screenshot beautifier: puts an image in an optional window frame on a
 * backdrop, with the same frame presets as code to image. The image arrives by
 * drag and drop, paste, or a file picker; it is held outside the state (see
 * ToolProps.asset) because it is too large for a share link.
 */
export function Screenshot(props: ToolProps<'shot'>) {
  return <ShotEditor toolId="shot" {...props} />
}

/**
 * Where the image comes from, for a tool that frames something other than
 * a file you drop in (Webpage shot). It replaces the Image section, drop and
 * paste.
 */
export interface ShotSource {
  /** Extra panel sections. Give them a `tab`; they come before the frame's tabs. */
  sections: PanelSection[]
  /** Sections after the frame's own (e.g. the API, in the Export tab). Image and Style share one tab. */
  after?: PanelSection[]
  /** The panel tab shown first. */
  startTab?: string
  /** Replaces the framed preview, e.g. a picker. */
  canvas?: ReactNode
  /** Floats over the canvas's top center. */
  canvasTop?: ReactNode
  /** Shown inside the frame while there is no image. */
  empty: ReactNode
}

/** The screenshot frame: the image in a card, a window, a background, tilt and shadow. */
export function ShotEditor({
  toolId,
  state,
  onChange,
  asset = null,
  onAssetChange,
  source,
}: {
  toolId: ToolId
  state: ShotState
  onChange: (state: ShotState) => void
  asset?: Blob | null
  onAssetChange?: (asset: Blob | null) => void
  source?: ShotSource
}) {
  const set = <K extends keyof ShotState>(key: K, value: ShotState[K]) => onChange({ ...state, [key]: value })
  const setImage = (blob: Blob | null) => onAssetChange?.(blob)

  const image = useObjectUrl(asset)
  const natural = useImageSize(image)
  const display = natural ? fitWidth(natural, MAX_DISPLAY_WIDTH) : EMPTY_SIZE

  const frameRef = useRef<HTMLDivElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const zoom = useZoom(1)
  const [dragging, setDragging] = useState(false)

  // Every slider-driven value eases into place (same springs as code to image).
  const card = useElementSize(cardRef)
  const target = aspectBox(card, state.padding, state.aspect)
  // Slider values are Motion values bound straight to styles, so easing them
  // doesn't re-render the tool each frame (that is what made it feel laggy).
  const padding = useSmooth(state.padding)
  const radius = useSmooth(state.cardRadius)
  const inset = useSmooth(state.inset)
  const imgScale = useTransform(useSmooth(state.zoom), (z) => z / 100)
  const blur = useSmooth(state.shadowBlur)
  const opacity = useSmooth(state.shadowOpacity)
  const offset = useSmooth(state.shadowOffset)
  const ring = BORDER_RING[state.border]
  const cardShadow = useTransform([blur, opacity, offset], ([b, o, y]: number[]) => {
    const drop = o > 0.5 ? `0 ${y}px ${b}px ${-b / 4}px rgb(0 0 0 / ${o / 100})` : null
    return [ring && `0 0 0 1px ${ring}`, drop].filter(Boolean).join(', ') || 'none'
  })
  // Inner corners follow the card's, minus half the inset.
  const innerRadius = useTransform([radius, inset], ([r, i]: number[]) => (i > 0 ? Math.max(0, r - i / 2) : 0))
  // The aspect box changes rarely (ratio, image or padding), so React state is fine here.
  const [frameMinW, settleMinW] = useSmoothNumber(target.width)
  const [frameMinH, settleMinH] = useSmoothNumber(target.height)
  const springs = [radius, inset, blur, opacity, offset]
  const targets = [state.cardRadius, state.inset, state.shadowBlur, state.shadowOpacity, state.shadowOffset]
  const settleAll = () => {
    springs.forEach((v, i) => v.jump(targets[i]))
    settleMinW()
    settleMinH()
  }

  // Paste an image from the clipboard anywhere in the tool.
  useEffect(() => {
    if (source) return
    const onPaste = (e: ClipboardEvent) => {
      const file = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/'))
      if (!file) return
      e.preventDefault()
      onAssetChange?.(file)
    }
    document.addEventListener('paste', onPaste)
    return () => document.removeEventListener('paste', onPaste)
  }, [onAssetChange, source])

  function takeFile(files: FileList | null | undefined) {
    const file = [...(files ?? [])].find((f) => f.type.startsWith('image/'))
    if (file) setImage(file)
  }

  function renderPng() {
    const frame = frameRef.current
    if (!frame || !asset) return Promise.reject(new Error('Add a screenshot first'))
    padding.jump(state.padding)
    frame.style.padding = `${state.padding}px`
    settleAll()
    // No cache-busting: it appends a query string, which breaks blob: URLs.
    return nextPaint().then(() => nodeToPngBlob(frame, { scale: state.scale, cacheBust: false }))
  }

  const filename = exportBaseName(state.name, 'screenshot') + '.png'
  const exports: ExportAction[] = [
    {
      id: 'png',
      label: 'Download PNG',
      done: `Downloaded ${filename}`,
      disabled: !asset,
      run: async () => downloadBlob(await renderPng(), filename),
    },
    {
      id: 'copy',
      label: 'Copy image',
      done: 'Image copied',
      disabled: !asset || !canCopyImages(),
      run: () => copyBlobToClipboard(renderPng()),
    },
  ]

  const frame = frameSections({
    aspect: state.aspect,
    background: state.background,
    fitLabel: 'Fit to image',
    setAspect: (v) => set('aspect', v),
    setBackground: (v) => set('background', v),
  })

  const left: PanelSection[] = [
    ...(source
      ? []
      : [
          {
            id: 'image',
            icon: ImageIcon,
            title: 'Image',
            controls: 1,
            content: (
              <>
                {asset && natural && <Readout label="Source" value={`${natural.width} × ${natural.height}`} />}
                <div className="flex gap-2">
                  <Button variant={asset ? 'default' : 'primary'} onClick={() => fileInput.current?.click()}>
                    {asset ? 'Replace' : 'Choose image'}
                  </Button>
                  {asset && <Button onClick={() => setImage(null)}>Remove</Button>}
                </div>
                <p className="m-0 text-[12px] text-mute">You can also drop or paste an image.</p>
              </>
            ),
          },
        ]),
    {
      id: 'window',
      icon: WindowIcon,
      title: 'Window',
      controls: 1,
      content: (
        <SwatchList
          label="Window frame"
          value={state.chrome}
          onChange={(v) => set('chrome', v)}
          options={SHOT_CHROMES.map((c) => ({ value: c, name: CHROME_NAMES[c], swatch: <ChromeGlyph chrome={c} /> }))}
        />
      ),
    },
    frame.aspect,
    frame.background,
    frame.gradient,
    {
      id: 'tilt',
      icon: TiltIcon,
      title: 'Tilt',
      controls: 1,
      content: (
        <SwatchList
          label="Tilt"
          value={state.tilt}
          onChange={(v) => set('tilt', v)}
          options={SHOT_TILTS.map((t) => ({ value: t, name: TILT_NAMES[t], swatch: <TiltGlyph tilt={t} /> }))}
        />
      ),
    },
  ]

  const { width, height } = zoom.size
  // More than 8 controls, so the panel groups sections into tabs.
  const right: PanelSection[] = [
    ...(source?.sections ?? []),
    {
      id: 'card',
      title: 'Card',
      tab: source ? 'Style' : 'Image',
      controls: 4,
      content: (
        <>
          <Slider id="shot-radius" label="Corner radius" value={state.cardRadius} min={0} max={24} step={4} unit="px" onChange={(v) => set('cardRadius', v)} />
          <Slider id="shot-inset" label="Inset" value={state.inset} min={0} max={64} step={4} unit="px" onChange={(v) => set('inset', v)} />
          <Slider id="shot-zoom" label="Zoom" value={state.zoom} min={100} max={200} step={5} unit="%" onChange={(v) => set('zoom', v)} />
          <Row label="Border">
            <Segmented
              label="Border"
              value={state.border}
              options={SHOT_BORDERS.map((b) => ({ value: b, label: BORDER_NAMES[b] }))}
              onChange={(v) => set('border', v)}
            />
          </Row>
        </>
      ),
    },
    {
      id: 'browser',
      title: 'Address bar',
      tab: source ? 'Style' : 'Image',
      controls: 1,
      content: (
        <Row label="URL" htmlFor="shot-url">
          <TextInput id="shot-url" value={state.url} onChange={(v) => set('url', v)} placeholder="example.com" />
        </Row>
      ),
    },
    {
      id: 'shadow',
      title: 'Shadow',
      tab: 'Style',
      controls: 3,
      content: (
        <>
          <Slider id="shot-shadow-blur" label="Blur" value={state.shadowBlur} min={0} max={96} step={4} unit="px" onChange={(v) => set('shadowBlur', v)} />
          <Slider
            id="shot-shadow-opacity"
            label="Opacity"
            value={state.shadowOpacity}
            min={0}
            max={100}
            step={5}
            unit="%"
            onChange={(v) => set('shadowOpacity', v)}
          />
          <Slider
            id="shot-shadow-offset"
            label="Offset"
            value={state.shadowOffset}
            min={0}
            max={48}
            step={4}
            unit="px"
            onChange={(v) => set('shadowOffset', v)}
          />
        </>
      ),
    },
    {
      id: 'frame',
      title: 'Frame',
      tab: 'Style',
      controls: 1,
      content: <Slider id="shot-padding" label="Padding" value={state.padding} min={0} max={128} step={4} unit="px" onChange={(v) => set('padding', v)} />,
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
    ...(source?.after ?? []),
  ].filter((s) => s.id !== 'browser' || state.chrome === 'browser')

  const tilt = TILTS[state.tilt]

  const canvas = (
    <div
      className="relative min-h-full"
      onDragOver={(e) => {
        if (source || ![...e.dataTransfer.items].some((i) => i.kind === 'file')) return
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        takeFile(e.dataTransfer.files)
      }}
    >
      <Stage zoom={zoom} frameClassName={clsx('overflow-hidden rounded-frame shadow-frame', state.background === 'transparent' && 'checker')}>
        <div>
          <motion.div
            ref={frameRef}
            className="flex items-center justify-center"
            style={{
              padding,
              background: codeBackgroundCss(state.background),
              minWidth: frameMinW,
              minHeight: frameMinH,
              perspective: 1600,
            }}
          >
            <motion.div
              ref={cardRef}
              className="overflow-hidden bg-white will-change-transform"
              style={{ borderRadius: radius, boxShadow: cardShadow }}
              initial={false}
              animate={tilt}
              transition={MOVE}
            >
              {/* The title bar folds open/closed instead of popping the card's height. */}
              <AnimatePresence initial={false}>
                {state.chrome !== 'none' && (
                  <motion.div
                    key="chrome"
                    className="overflow-hidden"
                    initial={{ height: 0 }}
                    animate={{ height: 'auto' }}
                    exit={{ height: 0 }}
                    transition={MOVE}
                  >
                    <ChromeBar chrome={state.chrome} url={state.url} />
                  </motion.div>
                )}
              </AnimatePresence>
              <motion.div style={{ padding: inset }}>
                <motion.div
                  className="relative overflow-hidden"
                  style={{ borderRadius: innerRadius }}
                  // A new image eases the box to its size instead of popping.
                  initial={false}
                  animate={{ width: display.width, height: display.height }}
                  transition={MOVE}
                >
                  {/* Image and empty state crossfade in the same box. */}
                  <AnimatePresence initial={false}>
                    {image ? (
                      <motion.img
                        key={image}
                        src={image}
                        alt=""
                        draggable={false}
                        decoding="async"
                        className="absolute inset-0 block size-full object-cover"
                        style={{ scale: imgScale }}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1, transition: ENTER }}
                        exit={{ opacity: 0, transition: EXIT }}
                      />
                    ) : source ? (
                      <motion.div key="empty" className="absolute inset-0" exit={{ opacity: 0, transition: EXIT }}>
                        {source.empty}
                      </motion.div>
                    ) : (
                      <EmptyDrop key="empty" onChoose={() => fileInput.current?.click()} />
                    )}
                  </AnimatePresence>
                </motion.div>
              </motion.div>
            </motion.div>
          </motion.div>
        </div>
      </Stage>

      {dragging && (
        <div className="pointer-events-none absolute inset-3 flex items-center justify-center rounded-pill border-2 border-dashed border-accent/50 bg-panel/60 text-[14px] font-medium">
          Drop to add the screenshot
        </div>
      )}

      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          takeFile(e.target.files)
          e.target.value = ''
        }}
      />
    </div>
  )

  return (
    <ToolLayout
      toolId={toolId}
      canvas={source?.canvas ?? canvas}
      canvasTop={source?.canvasTop}
      startTab={source?.startTab}
      toolbar={source?.canvas ? undefined : <ZoomToolbar zoom={zoom} />}
      left={left}
      right={right}
      exports={exports}
    />
  )
}

/** Title bar for the window frame: traffic lights, plus a URL pill for the browser. Always light. */
function ChromeBar({ chrome, url }: { chrome: ShotChrome; url: string }) {
  return (
    <div className={clsx('relative flex items-center gap-2 bg-[#f3f3f2] px-4', chrome === 'browser' ? 'h-12' : 'h-10')}>
      <span className="size-3 rounded-full bg-[#ff5f57]" />
      <span className="size-3 rounded-full bg-[#febc2e]" />
      <span className="size-3 rounded-full bg-[#28c840]" />
      {chrome === 'browser' && (
        <span className="absolute inset-x-24 flex h-7 items-center justify-center truncate rounded-[8px] bg-white px-3 text-[12px] text-[#6a6a66]">
          {url || 'example.com'}
        </span>
      )}
    </div>
  )
}

function EmptyDrop({ onChoose }: { onChoose: () => void }) {
  return (
    <motion.div
      className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-[#f7f7f6] text-[#6a6a66]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: ENTER }}
      exit={{ opacity: 0, transition: EXIT }}
    >
      <ImageIcon size={32} />
      <p className="m-0 text-[14px]">Drop, paste or choose a screenshot</p>
      <Button variant="primary" onClick={onChoose}>
        Choose image
      </Button>
    </motion.div>
  )
}

function ChromeGlyph({ chrome }: { chrome: ShotChrome }) {
  return (
    <span className="flex size-4 shrink-0 flex-col overflow-hidden rounded-[4px] border border-mute/60">
      {chrome !== 'none' && <span className={clsx('w-full bg-mute/40', chrome === 'browser' ? 'h-1.5' : 'h-1')} />}
    </span>
  )
}

function TiltGlyph({ tilt }: { tilt: ShotTilt }) {
  const t = TILTS[tilt]
  return (
    <span className="flex size-4 shrink-0 items-center justify-center" style={{ perspective: 40 }}>
      <span className="size-3 rounded-[4px] border border-mute/70" style={{ transform: `rotateX(${t.rotateX * 2}deg) rotateY(${t.rotateY * 2}deg)` }} />
    </span>
  )
}

/**
 * An object URL for a Blob. Created and revoked in the same effect, so React's
 * development double-mount can't revoke a URL that is still on screen.
 */
function useObjectUrl(blob: Blob | null): string | null {
  const [entry, setEntry] = useState<{ blob: Blob; url: string } | null>(null)
  useEffect(() => {
    if (!blob) return
    const url = URL.createObjectURL(blob)
    setEntry({ blob, url })
    return () => URL.revokeObjectURL(url)
  }, [blob])
  return blob && entry?.blob === blob ? entry.url : null
}

function useImageSize(url: string | null): { width: number; height: number } | null {
  const [size, setSize] = useState<{ url: string; width: number; height: number } | null>(null)
  useEffect(() => {
    if (!url) return
    const img = new Image()
    img.onload = () => setSize({ url, width: img.naturalWidth, height: img.naturalHeight })
    img.src = url
  }, [url])
  return size && size.url === url ? size : null
}

function fitWidth(size: { width: number; height: number }, max: number) {
  if (size.width <= max) return size
  return { width: max, height: Math.round((size.height * max) / size.width) }
}
