// Shared "frame" pieces for tools that put content on a backdrop and export
// it as an image (code to image, screenshot): backdrop presets, aspect ratios,
// and the measuring/aspect math.

import { motion } from 'motion/react'
import { useLayoutEffect, useRef, useState } from 'react'
import {
  CODE_ASPECTS,
  CODE_GRADIENTS,
  codeBackgroundCss,
  type CodeAspect,
  type CodeGradient,
} from '../../core/types.ts'
import { SwatchList } from '../components/controls.tsx'
import { AspectIcon, FillIcon, GradientIcon, PlusIcon } from '../components/icons.tsx'
import type { PanelSection } from '../components/SettingsPanel.tsx'
import { TAP, TAP_TRANSITION } from '../motion.ts'

export const BACKGROUNDS = [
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

export const GRADIENT_NAMES: Record<CodeGradient, string> = {
  dusk: 'Dusk',
  lagoon: 'Lagoon',
  peach: 'Peach',
  meadow: 'Meadow',
  orchid: 'Orchid',
  steel: 'Steel',
}

const ASPECT_NAMES: Record<Exclude<CodeAspect, 'auto'>, string> = {
  '1:1': 'Square',
  '4:5': 'Portrait',
  '16:9': 'Wide',
  '3:2': 'Classic',
  '9:16': 'Story',
}

export const SCALES = [1, 2, 3, 4] as const

/** Untransformed size of an element (offsetWidth ignores the canvas zoom). */
export function useElementSize(ref: React.RefObject<HTMLElement | null>) {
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
export function aspectBox(card: { width: number; height: number }, padding: number, aspect: CodeAspect) {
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

/** "+" in the Background header: opens a color picker for a custom backdrop. */
function CustomColorAction({ value, onChange }: { value: string; onChange: (hex: string) => void }) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <span className="relative flex">
      <motion.button
        whileTap={TAP}
        transition={TAP_TRANSITION}
        type="button"
        aria-label="Add custom background"
        title="Custom color"
        onClick={() => input.current?.click()}
        className="flex size-8 items-center justify-center rounded-control text-mute hover:bg-sunken hover:text-ink"
      >
        <PlusIcon />
      </motion.button>
      {/* Kept in the layout (not display:none) so Safari opens it. */}
      <input
        ref={input}
        type="color"
        tabIndex={-1}
        aria-hidden="true"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="pointer-events-none absolute size-0 opacity-0"
      />
    </span>
  )
}

/**
 * The Aspect ratio, Background and Gradient sections for a framed tool's left
 * panel. `fitLabel` names the "auto" ratio (e.g. "Fit to code").
 */
export function frameSections({
  aspect,
  background,
  fitLabel,
  setAspect,
  setBackground,
}: {
  aspect: CodeAspect
  background: string
  fitLabel: string
  setAspect: (aspect: CodeAspect) => void
  setBackground: (background: string) => void
}): { aspect: PanelSection; background: PanelSection; gradient: PanelSection } {
  const isHex = /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(background)
  const isCustom = isHex && !BACKGROUNDS.some((bg) => bg.value === background)
  const customValue = /^#[0-9a-f]{6}$/i.test(background) ? background : '#000000'

  return {
    aspect: {
      id: 'aspect',
      icon: AspectIcon,
      title: 'Aspect ratio',
      controls: 1,
      content: (
        <SwatchList
          label="Aspect ratio"
          value={aspect}
          onChange={setAspect}
          options={CODE_ASPECTS.map((a) => ({
            value: a,
            name: a === 'auto' ? fitLabel : ASPECT_NAMES[a],
            hint: a === 'auto' ? undefined : a,
            swatch: <AspectGlyph aspect={a} />,
          }))}
        />
      ),
    },
    background: {
      id: 'background',
      icon: FillIcon,
      title: 'Background',
      controls: 1,
      action: <CustomColorAction value={customValue} onChange={setBackground} />,
      content: (
        <SwatchList
          label="Background"
          value={background}
          onChange={setBackground}
          options={[
            {
              value: 'transparent',
              name: 'None',
              swatch: <span className="checker size-4 shrink-0 rounded-[4px] border border-black/10" />,
            },
            ...BACKGROUNDS,
            ...(isCustom ? [{ value: background, name: customValue.toUpperCase() }] : []),
          ]}
        />
      ),
    },
    gradient: {
      id: 'gradient',
      icon: GradientIcon,
      title: 'Gradient',
      controls: 1,
      content: (
        <SwatchList
          label="Gradient background"
          value={background}
          onChange={setBackground}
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
  }
}
