// Panel controls. Rows use a fixed 88px label column plus a control column,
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
    <div data-row="" className="grid min-h-control grid-cols-[88px_minmax(0,1fr)] items-center gap-2">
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
  'h-control w-full rounded-control border border-line bg-field px-2.5 text-[13px] outline-none hover:border-line-strong focus:border-mute'

/**
 * The main input at the top of a tool (URL, CIDR, pattern, mode): 36px, 14px
 * mono, up to 640px wide. Add the border color and focus style at the use site
 * (an invalid value tints the border).
 */
export const mainFieldClass = 'h-bar w-full max-w-[640px] shrink-0 rounded-control border bg-field px-3 font-mono text-[14px]'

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
      {unit && <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[12px] text-faint">{unit}</span>}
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
      data-toggle=""
      className="group flex h-control w-full items-center justify-between rounded-control text-left text-[13px] text-mute hover:text-ink"
    >
      {label}
      <span
        aria-hidden="true"
        className={clsx(
          'flex h-[18px] w-8 shrink-0 items-center rounded-full p-0.5 transition-colors duration-150 ease-out',
          checked ? 'bg-primary' : 'bg-fill',
        )}
      >
        <motion.span
          className={clsx('size-3.5 rounded-full', checked ? 'bg-on-primary' : 'bg-mute')}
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
 * 1px border and 1px of padding leave exactly 28px for the options.
 */
export const segmentedClass = 'flex h-control rounded-control border border-line bg-field p-[1px]'
/** One option inside it: 28px, sized by its label, then stretched to fill. */
export const segmentClass =
  'group relative h-inner min-w-0 flex-auto rounded-inner px-2 text-[13px] whitespace-nowrap'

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
          <span className={clsx('relative transition-colors duration-200 ease-in-out', o.value === value ? 'text-ink' : 'text-mute group-hover:text-ink')}>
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
        'hit inline-flex h-control max-w-[200px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-control px-3 text-[13px] disabled:opacity-40',
        variant === 'primary' && 'bg-primary font-medium text-on-primary hover:bg-primary-hover',
        variant === 'default' && 'border border-line bg-field hover:border-line-strong hover:bg-hover',
        variant === 'ghost' && 'text-mute hover:bg-hover hover:text-ink',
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
        'hit inline-flex size-control shrink-0 items-center justify-center rounded-control text-mute hover:bg-hover hover:text-ink disabled:opacity-40',
        className,
      )}
    />
  )
}

/** Read-only key/value line for measurements in the Export section. */
export function Readout({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="grid min-h-inner grid-cols-[88px_minmax(0,1fr)] items-center gap-2 text-[13px]">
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
    <div data-slider="" className="group relative h-control overflow-hidden rounded-control bg-field ring-1 ring-line ring-inset has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent">
      {/* The fill is a full-width layer slid left by the unfilled share, so value
          changes animate on transform only (a short, interruptible transition
          that glides between steps while dragging). The bright line stays on the
          bottom edge, clear of the label. */}
      <motion.div
        className="absolute inset-0 bg-hover"
        initial={false}
        animate={{ x: `${pct - 100}%` }}
        transition={SLIDE}
      >
        <div className="absolute inset-x-0 bottom-0 h-0.5 bg-mute" />
      </motion.div>
      <label
        htmlFor={id}
        className="pointer-events-none absolute inset-y-0 left-2.5 flex items-center text-[13px] text-mute"
      >
        {label}
      </label>
      <span className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center font-mono text-[12px] tabular-nums">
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
 * Single choice from presets. `list` (default): 28px rows with an optional
 * 16px swatch, the name and a hint. `grid`: just the swatches, for colors that
 * need no name beside them (the name is the tooltip and the accessible name).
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
  layout = 'list',
}: {
  label: string
  value?: T | null
  /** `swatch` replaces the default color square, e.g. a theme's colors. `css` is the grid swatch's background. */
  options: { value: T; name: string; swatch?: ReactNode; css?: string; hint?: ReactNode; title?: string }[]
  onChange: (value: T) => void
  actions?: boolean
  swatches?: boolean
  layout?: 'list' | 'grid'
}) {
  const grid = layout === 'grid'
  return (
    <div role={actions ? 'group' : 'radiogroup'} aria-label={label} className={grid ? 'grid grid-cols-8 gap-1.5' : '-mx-2 flex flex-col'}>
      {options.map((o) => {
        const selected = o.value === value
        const choice = actions ? {} : { role: 'radio', 'aria-checked': selected }
        if (grid) {
          return (
            <button
              key={o.value}
              type="button"
              title={o.name}
              aria-label={o.name}
              {...choice}
              onClick={() => onChange(o.value)}
              className={clsx(
                'aspect-square rounded-inner ring-1 ring-white/15 ring-inset hover:ring-white/50',
                o.value === 'transparent' && 'checker',
                selected && 'outline-2 outline-offset-2 outline-ink',
              )}
              style={o.value === 'transparent' ? undefined : { background: o.css ?? o.value }}
            />
          )
        }
        return (
          <button
            key={o.value}
            type="button"
            title={o.title}
            {...choice}
            onClick={() => onChange(o.value)}
            className={clsx(
              'flex h-inner shrink-0 items-center gap-2.5 rounded-inner px-2 text-left text-[13px]',
              selected ? 'bg-hover text-ink' : 'text-mute hover:bg-field hover:text-ink',
            )}
          >
            {swatches && (o.swatch ?? <span className="size-4 shrink-0 rounded-[4px] ring-1 ring-white/15 ring-inset" style={{ background: o.value }} />)}
            <span className="min-w-0 flex-1 truncate">{o.name}</span>
            {o.hint && <span className="shrink-0 font-mono text-[12px] text-faint tabular-nums">{o.hint}</span>}
          </button>
        )
      })}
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
      className="absolute inset-0 rounded-inner bg-fill"
      aria-hidden="true"
    />
  )
}
