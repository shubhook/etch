import { motion } from 'motion/react'
import clsx from 'clsx'
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { FitIcon, MinusIcon, PlusIcon } from './icons.tsx'
import { IconButton } from './controls.tsx'
import { useNarrow } from '../shell.ts'
import { MOVE, TAP, TAP_TRANSITION } from '../motion.ts'

const ZOOM_STEPS = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 6, 8]
/** Space kept clear around the frame inside the canvas. */
const MARGIN = 48
const NARROW_MARGIN = 16
/** Extra clearance at the bottom for the zoom toolbar. */
const TOOLBAR_CLEARANCE = 56

export interface Zoom {
  mode: 'fit' | number
  scale: number
  /** Natural (unscaled) size of the frame, in CSS pixels. */
  size: { width: number; height: number }
  zoomIn: () => void
  zoomOut: () => void
  fit: () => void
  actual: () => void
  /** Internal: Stage reports measurements through these. */
  _setFitScale: (s: number) => void
  _setSize: (s: { width: number; height: number }) => void
  maxFit: number
}

/** `maxFit` caps how far "fit" may enlarge a small frame (1 = never upscale). */
export function useZoom(maxFit: number): Zoom {
  const [mode, setMode] = useState<'fit' | number>('fit')
  const [fitScale, setFitScale] = useState(1)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const scale = mode === 'fit' ? fitScale : mode

  return {
    mode,
    scale,
    size,
    maxFit,
    zoomIn: () => setMode(ZOOM_STEPS.find((s) => s > scale + 0.001) ?? ZOOM_STEPS.at(-1)!),
    zoomOut: () => setMode([...ZOOM_STEPS].reverse().find((s) => s < scale - 0.001) ?? ZOOM_STEPS[0]),
    fit: () => setMode('fit'),
    actual: () => setMode(1),
    _setFitScale: setFitScale,
    _setSize: setSize,
  }
}

/**
 * Centers its child on the canvas and scales it. The child keeps its natural
 * size for export. `frameClassName` styles an unscaled wrapper (border, shadow,
 * padding) so frame chrome stays the same at every zoom level.
 */
export function Stage({
  zoom,
  children,
  frameClassName,
}: {
  zoom: Zoom
  children: ReactNode
  frameClassName?: string
}) {
  const margin = useNarrow() ? NARROW_MARGIN : MARGIN
  const stageRef = useRef<HTMLDivElement>(null)
  const innerRef = useRef<HTMLDivElement>(null)
  const frameRef = useRef<HTMLDivElement>(null)
  const { _setFitScale, _setSize, maxFit } = zoom

  useLayoutEffect(() => {
    const stage = stageRef.current
    const inner = innerRef.current
    const scroller = stage?.parentElement
    if (!stage || !inner || !scroller) return

    const measure = () => {
      const width = inner.offsetWidth
      const height = inner.offsetHeight
      _setSize({ width, height })
      const cs = getComputedStyle(scroller)
      // The frame's own padding and border don't scale, so fit only what's inside them.
      const fs = frameRef.current ? getComputedStyle(frameRef.current) : null
      const px = (v?: string) => (v ? parseFloat(v) : 0)
      const chromeW = px(fs?.paddingLeft) + px(fs?.paddingRight) + px(fs?.borderLeftWidth) + px(fs?.borderRightWidth)
      const chromeH = px(fs?.paddingTop) + px(fs?.paddingBottom) + px(fs?.borderTopWidth) + px(fs?.borderBottomWidth)
      const availW =
        scroller.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - margin * 2 - chromeW
      const availH = scroller.clientHeight - margin * 2 - TOOLBAR_CLEARANCE - chromeH
      if (width > 0 && height > 0) {
        _setFitScale(Math.max(0.1, Math.min(maxFit, availW / width, availH / height)))
      }
    }

    const ro = new ResizeObserver(measure)
    ro.observe(inner)
    ro.observe(scroller)
    return () => ro.disconnect()
  }, [_setFitScale, _setSize, maxFit, margin])

  const { width, height } = zoom.size
  return (
    <div
      ref={stageRef}
      className="flex min-h-full min-w-full"
      style={{ padding: margin, paddingBottom: margin + TOOLBAR_CLEARANCE }}
    >
      {/* Motion eases --s, the canvas zoom, so fit-to-screen changes and the
          zoom buttons glide instead of jumping. */}
      <motion.div
        ref={frameRef}
        className={clsx('m-auto shrink-0', frameClassName)}
        initial={false}
        animate={{ '--s': zoom.scale } as Record<string, number>}
        transition={MOVE}
      >
        <div style={{ width: `calc(${width}px * var(--s))`, height: `calc(${height}px * var(--s))` }}>
          <div ref={innerRef} className="w-max origin-top-left" style={{ transform: 'scale(var(--s))' }}>
            {children}
          </div>
        </div>
      </motion.div>
    </div>
  )
}

/**
 * Canvas-wide actions only: zoom and fit. A 36px floating bar of 32px buttons.
 */
export function ZoomToolbar({ zoom }: { zoom: Zoom }) {
  const pct = `${Math.round(zoom.scale * 100)}%`
  return (
    <div className="flex h-bar items-center gap-0.5 rounded-float border border-line bg-app p-[1px]">
      <IconButton label="Zoom out" onClick={zoom.zoomOut}>
        <MinusIcon />
      </IconButton>
      <motion.button
        whileTap={TAP}
        transition={TAP_TRANSITION}
        type="button"
        onClick={zoom.actual}
        title="Actual size"
        className="hit h-control min-w-14 rounded-control px-2 font-mono text-[12px] tabular-nums text-mute hover:bg-hover hover:text-ink"
      >
        {pct}
      </motion.button>
      <IconButton label="Zoom in" onClick={zoom.zoomIn}>
        <PlusIcon />
      </IconButton>
      <IconButton
        label="Fit to screen"
        onClick={zoom.fit}
        aria-pressed={zoom.mode === 'fit'}
        className={zoom.mode === 'fit' ? 'text-ink' : undefined}
      >
        <FitIcon />
      </IconButton>
    </div>
  )
}
