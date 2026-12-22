import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { useRef, useState, type PointerEvent } from 'react'
import { hsvToRgb, rgbToHsv, toHex, tryParseColor, type Rgba } from '../../core/color/color.ts'
import { ENTER, EXIT, TAP, TAP_TRANSITION } from '../motion.ts'

/** Checkerboard behind translucent colors. */
export const CHECKER = 'repeating-conic-gradient(#1c1c1c 0% 25%, #0e0e0e 0% 50%) 50% / 16px 16px'

/**
 * A color text field with a swatch. The swatch opens an inline picker under
 * the field (saturation/brightness area, hue and alpha strips). Any CSS color
 * can be typed; the picker writes hex. `resolve` maps tool-specific names to a
 * CSS color first (e.g. badge presets like "brightgreen").
 */
export function ColorField({
  id,
  value,
  onChange,
  alpha = true,
  resolve,
}: {
  id?: string
  value: string
  onChange: (v: string) => void
  alpha?: boolean
  resolve?: (v: string) => string
}) {
  const [open, setOpen] = useState(false)
  const parsed = tryParseColor(resolve ? resolve(value) : value)
  return (
    <div className="flex flex-col gap-2">
      <div className="flex h-control items-center gap-2 rounded-control border border-line bg-field pr-3 pl-1 hover:border-line-strong focus-within:border-mute">
        <motion.button
          whileTap={TAP}
          transition={TAP_TRANSITION}
          type="button"
          aria-label={open ? 'Close color picker' : 'Open color picker'}
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className="relative size-6 shrink-0 overflow-hidden rounded-[6px] border border-white/15"
          style={{ background: CHECKER }}
        >
          <span className="absolute inset-0" style={{ background: parsed ? toHex(parsed) : 'transparent' }} />
        </motion.button>
        <input
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          spellCheck={false}
          autoComplete="off"
          className={clsx('h-full min-w-0 flex-1 bg-transparent font-mono text-[13px] outline-none', !parsed && 'text-del-ink')}
        />
      </div>
      <AnimatePresence initial={false}>
        {open && parsed && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto', transition: ENTER }}
            exit={{ opacity: 0, height: 0, transition: EXIT }}
            className="overflow-hidden"
          >
            <Picker color={parsed} alpha={alpha} onChange={(c) => onChange(toHex(c))} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/** Drag on an element and get the pointer position as 0..1 fractions. */
function useDrag(onMove: (x: number, y: number) => void) {
  const ref = useRef<HTMLDivElement>(null)
  const move = (e: PointerEvent) => {
    const r = ref.current!.getBoundingClientRect()
    onMove(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)))
  }
  return {
    ref,
    onPointerDown: (e: PointerEvent) => {
      e.currentTarget.setPointerCapture(e.pointerId)
      move(e)
    },
    onPointerMove: (e: PointerEvent) => {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e)
    },
  }
}

export function Picker({ color, alpha, onChange }: { color: Rgba; alpha: boolean; onChange: (c: Rgba) => void }) {
  // Hue is kept here so it survives passing through gray (where it is undefined).
  const hsv = rgbToHsv(color)
  const [hue, setHue] = useState(hsv.h)
  const h = hsv.s > 0.001 && hsv.v > 0.001 ? hsv.h : hue
  const emit = (hh: number, s: number, v: number, a = color.a) => onChange({ ...hsvToRgb(hh, s, v), a })

  const area = useDrag((x, y) => emit(h, x, 1 - y))
  const hueStrip = useDrag((x) => {
    setHue(x * 360)
    emit(x * 360, hsv.s, hsv.v)
  })
  const alphaStrip = useDrag((x) => emit(h, hsv.s, hsv.v, Math.round(x * 100) / 100))
  const key = (e: React.KeyboardEvent, apply: (dx: number, dy: number) => void) => {
    const step = e.shiftKey ? 0.1 : 0.01
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[e.key]
    if (!d) return
    e.preventDefault()
    apply(d[0], d[1])
  }
  const clamp = (n: number) => Math.min(1, Math.max(0, n))

  return (
    <div className="flex flex-col gap-2 pb-1">
      <div
        {...area}
        role="slider"
        tabIndex={0}
        aria-label="Saturation and brightness"
        aria-valuetext={`saturation ${Math.round(hsv.s * 100)}%, brightness ${Math.round(hsv.v * 100)}%`}
        onKeyDown={(e) => key(e, (dx, dy) => emit(h, clamp(hsv.s + dx), clamp(hsv.v + dy)))}
        className="relative h-36 cursor-crosshair touch-none rounded-control outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        style={{ background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl(${h} 100% 50%))` }}
      >
        <span
          className="pointer-events-none absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgb(0_0_0/0.3)]"
          style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: toHex({ ...color, a: 1 }) }}
        />
      </div>
      <Strip
        drag={hueStrip}
        label="Hue"
        value={h / 360}
        text={`${Math.round(h)}°`}
        background="linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)"
        onKey={(e) => key(e, (dx) => {
          const nh = (h + dx * 360 + 360) % 360
          setHue(nh)
          emit(nh, hsv.s, hsv.v)
        })}
      />
      {alpha && (
        <Strip
          drag={alphaStrip}
          label="Opacity"
          value={color.a}
          text={`${Math.round(color.a * 100)}%`}
          background={`linear-gradient(to right, transparent, ${toHex({ ...color, a: 1 })}), ${CHECKER}`}
          onKey={(e) => key(e, (dx) => emit(h, hsv.s, hsv.v, Math.round(clamp(color.a + dx) * 100) / 100))}
        />
      )}
    </div>
  )
}

function Strip({
  drag,
  label,
  value,
  text,
  background,
  onKey,
}: {
  drag: ReturnType<typeof useDrag>
  label: string
  value: number
  text: string
  background: string
  onKey: (e: React.KeyboardEvent) => void
}) {
  return (
    <div
      {...drag}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuetext={text}
      onKeyDown={onKey}
      className="relative h-4 cursor-ew-resize touch-none rounded-full outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      style={{ background }}
    >
      <span
        className="pointer-events-none absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgb(0_0_0/0.3)]"
        style={{ left: `${value * 100}%` }}
      />
    </div>
  )
}
