// Panel controls. Rows use a fixed 96px label column plus a control column,
// except numeric values, which use the inline Slider. Size scale (2px grid):
// every control is `h-control` (32px, the cap); anything nested inside one is
// `h-inner` (28px). On touch screens `.hit` (index.css) widens the hit area to
// 44px without changing how the control looks.

import clsx from 'clsx'
import { motion, type HTMLMotionProps } from 'motion/react'
import { useId, useState } from 'react'
import { MOVE, SLIDE, TAP, TAP_TRANSITION } from '../motion.ts'
import type { ReactNode } from 'react'

export function Row({ label, htmlFor, children }: { label: string; htmlFor?: string; children: ReactNode }) {
  return (
    <div className="grid min-h-control grid-cols-[96px_minmax(0,1fr)] items-center gap-2">
      {htmlFor ? (
        <label htmlFor={htmlFor} className="truncate text-[13px] text-mute">
          {label}
        </label>
      ) : (
        <span className="truncate text-[13px] text-mute">{label}</span>
      )}
      <div className="min-w-0">{children}</div>
    </div>
  )
}

export const fieldClass =
  'h-control w-full rounded-control border border-line bg-sunken px-3 text-[13px] outline-none focus:border-mute/50 focus:bg-panel'

/**
 * The main input at the top of a tool (URL, CIDR, pattern, mode): 36px, 14px
 * mono, up to 640px wide. Add the border color and focus style at the use site
 * (an invalid value tints the border).
 */
export const mainFieldClass = 'h-bar w-full max-w-[640px] rounded-float border bg-panel px-3 font-mono text-[14px]'

export { Select } from './Select.tsx'

export function TextInput({
  id,
  value,
  onChange,
  placeholder,
  mono,
}: {
  id?: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  mono?: boolean
}) {
  return (
    <input
      id={id}
      value={value}
      placeholder={placeholder}
      spellCheck={false}
      autoComplete="off"
      onChange={(e) => onChange(e.target.value)}
      className={clsx(fieldClass, mono && 'font-mono')}
    />
  )
}

/**
 * A free-form number (widths, DPI) where a slider's range would be arbitrary.
 * Keeps what you type while it isn't a number yet ("", "1."), commits every
 * valid value, and clamps to min/max when the field loses focus.
 */
export function NumberInput({
  id,
  value,
  onChange,
  min = -Infinity,
  max = Infinity,
  step,
  unit,
}: {
  id?: string
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
  step?: number
  unit?: string
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const clamp = (n: number) => Math.min(max, Math.max(min, n))
  return (
    <div className="relative">
      <input
        id={id}
        type="text"
        inputMode="decimal"
        value={draft ?? String(value)}
        spellCheck={false}
        autoComplete="off"
        onChange={(e) => {
          setDraft(e.target.value)
          const n = Number(e.target.value)
          if (e.target.value.trim() && Number.isFinite(n) && n >= min && n <= max) onChange(n)
        }}
        onBlur={() => {
          const n = Number(draft)
          if (draft !== null && draft.trim() && Number.isFinite(n)) onChange(clamp(n))
          setDraft(null)
        }}
        onKeyDown={(e) => {
          if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
          e.preventDefault()
          const delta = (step ?? 1) * (e.shiftKey ? 10 : 1) * (e.key === 'ArrowUp' ? 1 : -1)
          setDraft(null)
          onChange(clamp(Math.round((value + delta) * 1e6) / 1e6))
        }}
        className={clsx(fieldClass, 'font-mono tabular-nums', unit && 'pr-10')}
      />
      {unit && <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[12px] text-mute">{unit}</span>}
    </div>
  )
}

/**
 * On/off switch, after sombra.design: one full-width row with the label on the
 * left and the switch on the right. The whole row is the click target.
 */
export function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  /** `track` is the switch itself, e.g. to start an animation from where it sits. */
  onChange: (checked: boolean, track: HTMLElement) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={(e) => onChange(!checked, e.currentTarget.lastElementChild as HTMLElement)}
      className="group flex h-control w-full items-center justify-between rounded-control text-left text-[13px] text-mute hover:text-ink"
    >
      {label}
      <span
        aria-hidden="true"
        className={clsx(
          'flex h-[18px] w-8 shrink-0 items-center rounded-full p-0.5 transition-colors duration-150 ease-out',
          checked ? 'raised-primary bg-primary' : 'bg-fill',
        )}
      >
        <motion.span
          className="size-3.5 rounded-full bg-panel shadow-[0_1px_2px_rgb(0_0_0/0.2)]"
          initial={false}
          animate={{ x: checked ? 14 : 0 }}
          transition={MOVE}
        />
      </span>
    </button>
  )
}

/**
 * Outer track of a segmented group (also the settings panel's tab bar). The
 * hairline is an inset ring rather than a border so 2px padding + 28px options
 * land exactly on 32px.
 */
export const segmentedClass = 'flex h-control rounded-control bg-sunken p-0.5 ring-1 ring-line ring-inset'
/** One option inside it: 28px, split evenly, at least 48px wide. */
export const segmentClass =
  'group relative h-inner min-w-12 flex-1 rounded-inner px-2 text-[13px] font-medium'

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
  label: string
}) {
  const group = useId()
  return (
    <div role="radiogroup" aria-label={label} className={segmentedClass}>
      {options.map((o) => (
        <motion.button
          whileTap={TAP}
          transition={TAP_TRANSITION}
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={segmentClass}
        >
          {o.value === value && <ActivePill group={group} />}
          {/* The label recolors over the same 200ms the pill slides. */}
          <span className={clsx('relative transition-colors duration-200 ease-in-out', o.value === value ? 'text-on-primary' : 'text-mute group-hover:text-ink')}>
            {o.label}
          </span>
        </motion.button>
      ))}
    </div>
  )
}

export function Button({
  variant = 'default',
  className,
  ...rest
}: HTMLMotionProps<'button'> & { variant?: 'default' | 'primary' | 'ghost' }) {
  return (
    <motion.button
      whileTap={TAP}
      transition={TAP_TRANSITION}
      type="button"
      {...rest}
      className={clsx(
        'hit inline-flex h-control min-w-16 max-w-[200px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-control px-3 text-[13px] disabled:opacity-40',
        variant === 'primary' && 'raised-primary bg-primary font-medium text-on-primary hover:bg-primary-hover',
        variant === 'default' && 'raised border border-line bg-panel font-medium hover:bg-sunken',
        variant === 'ghost' && 'text-mute hover:bg-sunken hover:text-ink',
        className,
      )}
    />
  )
}

export function IconButton({
  label,
  className,
  ...rest
}: HTMLMotionProps<'button'> & { label: string }) {
  return (
    <motion.button
      whileTap={TAP}
      transition={TAP_TRANSITION}
      type="button"
      aria-label={label}
      title={label}
      {...rest}
      className={clsx(
        'hit inline-flex size-control shrink-0 items-center justify-center rounded-control text-mute hover:bg-sunken hover:text-ink disabled:opacity-40',
        className,
      )}
    />
  )
}

/** Read-only key/value line for measurements in the Export section. */
export function Readout({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="grid min-h-inner grid-cols-[96px_minmax(0,1fr)] items-center gap-2 text-[13px]">
      <span className="text-mute">{label}</span>
      <span className="font-mono tabular-nums">{value}</span>
    </div>
  )
}

/**
 * Numeric control, after sombra.design: one 32px track that fills left to
 * right with the value. The label sits inside the track on the left, the value
 * on the right. A native range input covers the track for pointer and keyboard.
 */
export function Slider({
  id,
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  onChange,
}: {
  id: string
  label: string
  value: number
  min: number
  max: number
  step?: number
  unit?: string
  onChange: (value: number) => void
}) {
  const pct = max === min ? 0 : ((value - min) / (max - min)) * 100
  return (
    <div className="group relative h-control overflow-hidden rounded-control bg-sunken has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent">
      {/* The fill is a full-width layer slid left by the unfilled share, so value
          changes animate on transform only (a short, interruptible transition
          that glides between steps while dragging). The marker rides its edge. */}
      <motion.div
        className="absolute inset-0 bg-fill"
        initial={false}
        animate={{ x: `${pct - 100}%` }}
        transition={SLIDE}
      >
        <div className="absolute inset-y-2 right-0 w-1 rounded-full bg-accent/40 opacity-0 transition-opacity duration-100 ease-out group-hover:opacity-100" />
      </motion.div>
      <label
        htmlFor={id}
        className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-[13px] text-mute"
      >
        {label}
      </label>
      <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center font-mono text-[13px] tabular-nums">
        {step < 1 ? value.toFixed(1) : value}
        {unit}
      </span>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="absolute inset-0 size-full cursor-ew-resize opacity-0"
      />
    </div>
  )
}

/**
 * Single-choice list, after sombra.design's layer list: 32px rows with a 16px
 * swatch and the name. The selected row gets a soft fill. Used for colors,
 * code themes and presets; rows stay one height whatever the name length.
 *
 * `actions` makes it a list of one-shot buttons instead of a radio group (e.g.
 * presets that apply several values at once, with no single "selected" one);
 * `value` then only highlights a row if it matches. `swatches={false}` drops the
 * leading square for text-only rows.
 */
export function SwatchList<T extends string>({
  label,
  value,
  options,
  onChange,
  actions = false,
  swatches = true,
}: {
  label: string
  value?: T | null
  /** `swatch` replaces the default color square, e.g. a theme's colors. */
  options: { value: T; name: string; swatch?: ReactNode; hint?: ReactNode; title?: string }[]
  onChange: (value: T) => void
  actions?: boolean
  swatches?: boolean
}) {
  return (
    // A list in a narrow panel; once the section is 448px wide (@md), a grid
    // of cards with the swatch on top, the name and the hint under it.
    <div className="@container">
      <div
        role={actions ? 'group' : 'radiogroup'}
        aria-label={label}
        className={clsx('-mx-2 flex flex-col', swatches && '@md:mx-0 @md:grid @md:grid-cols-3 @md:gap-2')}
      >
        {options.map((o) => {
          const selected = o.value === value
          return (
            <motion.button
              whileTap={TAP}
              transition={TAP_TRANSITION}
              key={o.value}
              type="button"
              title={o.title}
              {...(actions ? {} : { role: 'radio', 'aria-checked': selected })}
              onClick={() => onChange(o.value)}
              className={clsx(
                'flex h-control shrink-0 items-center gap-3 rounded-control px-2 text-left text-[13px] font-medium',
                selected ? 'bg-sunken text-ink' : 'text-mute hover:bg-sunken/60 hover:text-ink',
                swatches &&
                  '@md:h-auto @md:flex-col @md:gap-1 @md:rounded-[8px] @md:px-2 @md:pt-4 @md:pb-2 @md:text-center @md:ring-1 @md:ring-line @md:ring-inset',
                swatches && selected && '@md:ring-2 @md:ring-ink',
              )}
            >
              {swatches && (
                <span className="flex shrink-0 @md:mb-1 @md:scale-150">
                  {o.swatch ?? <span className="size-4 shrink-0 rounded-[4px] border border-black/10" style={{ background: o.value }} />}
                </span>
              )}
              <span className={clsx('min-w-0 flex-1 truncate', swatches && '@md:w-full @md:flex-none')}>{o.name}</span>
              {o.hint && <span className="shrink-0 font-mono text-[12px] text-mute tabular-nums">{o.hint}</span>}
            </motion.button>
          )
        })}
      </div>
    </div>
  )
}

/**
 * The selected-tab fill. Rendered inside the active button with a layoutId
 * shared by its group, so changing the selection slides the fill from the old
 * tab to the new one (ease-in-out, on-screen movement).
 */
export function ActivePill({ group }: { group: string }) {
  return (
    <motion.span
      layoutId={`active-pill-${group}`}
      transition={MOVE}
      className="raised-primary absolute inset-0 rounded-inner bg-primary"
      aria-hidden="true"
    />
  )
}
