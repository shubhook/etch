// Panel controls. Rows use a fixed 96px label column plus a control column,
// except numeric values, which use the inline Slider. All interactive controls
// are at least 36px tall.

import clsx from 'clsx'
import type { ButtonHTMLAttributes, ReactNode } from 'react'

export function Row({ label, htmlFor, children }: { label: string; htmlFor?: string; children: ReactNode }) {
  return (
    <div className="grid min-h-9 grid-cols-[96px_minmax(0,1fr)] items-center gap-2">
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

const fieldClass =
  'h-9 w-full rounded-control border border-line bg-sunken px-3 text-[13px] outline-none focus:border-mute/50 focus:bg-panel'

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
  onChange: (checked: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="group flex h-9 w-full items-center justify-between rounded-control text-left text-[13px] text-mute hover:text-ink"
    >
      {label}
      <span
        aria-hidden="true"
        className={clsx(
          'flex h-6 w-10 shrink-0 items-center rounded-float p-1 transition-colors duration-150 ease-out',
          checked ? 'raised-primary bg-primary' : 'bg-fill',
        )}
      >
        <span
          className={clsx(
            'size-4 rounded-control bg-panel shadow-[0_1px_2px_rgb(0_0_0/0.2)] transition-transform duration-200 ease-[cubic-bezier(0.77,0,0.175,1)] motion-reduce:transition-none',
            checked && 'translate-x-4',
          )}
        />
      </span>
    </button>
  )
}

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
  return (
    <div role="radiogroup" aria-label={label} className="flex h-9 rounded-float border border-line bg-sunken p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={clsx(
            'press flex-1 rounded-control px-2 text-[13px]',
            o.value === value ? 'raised-primary bg-primary font-medium text-on-primary' : 'text-mute hover:text-ink',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Button({
  variant = 'default',
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'default' | 'primary' | 'ghost' }) {
  return (
    <button
      type="button"
      {...rest}
      className={clsx(
        'press inline-flex h-9 items-center justify-center gap-2 rounded-control px-3 text-[13px] disabled:opacity-40',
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
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...rest}
      className={clsx(
        'press inline-flex size-9 items-center justify-center rounded-control text-mute hover:bg-sunken hover:text-ink disabled:opacity-40',
        className,
      )}
    />
  )
}

/** Read-only key/value line for measurements in the Export section. */
export function Readout({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="grid min-h-7 grid-cols-[96px_minmax(0,1fr)] items-center gap-2 text-[13px]">
      <span className="text-mute">{label}</span>
      <span className="font-mono tabular-nums">{value}</span>
    </div>
  )
}

/**
 * Numeric control, after sombra.design: one 36px track that fills left to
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
    <div className="group relative h-9 overflow-hidden rounded-control bg-sunken has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent">
      {/* The fill is a full-width layer slid left by the unfilled share, so value
          changes animate on transform only (a short, interruptible transition
          that glides between steps while dragging). The marker rides its edge. */}
      <div
        className="absolute inset-0 bg-fill transition-transform duration-150 ease-out motion-reduce:transition-none"
        style={{ transform: `translateX(${pct - 100}%)` }}
      >
        <div className="absolute inset-y-2 right-0 w-1 rounded-full bg-accent/40 opacity-0 transition-opacity duration-100 ease-out group-hover:opacity-100" />
      </div>
      <label
        htmlFor={id}
        className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-[13px] text-mute"
      >
        {label}
      </label>
      <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center font-mono text-[13px] tabular-nums">
        {value}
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

export interface PresetOption<T extends string> {
  value: T
  name: string
  preview: ReactNode
}

/**
 * Preset picker, after sombra.design's palette grid: three columns of chips,
 * each a preview with the preset's name under it.
 */
export function PresetGrid<T extends string>({
  label,
  value,
  options,
  onChange,
  extra,
}: {
  label: string
  value: T | null
  options: PresetOption<T>[]
  onChange: (value: T) => void
  /** Rendered as a last chip, e.g. a custom color input. */
  extra?: ReactNode
}) {
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-3 gap-2">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          title={o.name}
          onClick={() => onChange(o.value)}
          className={presetChipClass(o.value === value)}
        >
          <span className="flex h-6 items-center justify-center overflow-hidden rounded-small">{o.preview}</span>
          <span className="text-left text-[12px] leading-4 text-balance">{o.name}</span>
        </button>
      ))}
      {extra}
    </div>
  )
}

export function presetChipClass(selected: boolean): string {
  return clsx(
    'press flex min-w-0 flex-col justify-start gap-1 rounded-pill border bg-panel p-1 hover:bg-sunken',
    selected ? 'border-accent shadow-[inset_0_0_0_1px_var(--primary)]' : 'border-line',
  )
}

/**
 * Single-choice list, after sombra.design's layer list: 32px rows with a 16px
 * swatch and the name. The selected row gets a soft fill. Used for colors and
 * code themes; rows stay one height whatever the name length.
 */
export function SwatchList<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  /** `swatch` replaces the default color square, e.g. a theme's colors. */
  options: { value: T; name: string; swatch?: ReactNode }[]
  onChange: (value: T) => void
}) {
  return (
    <div role="radiogroup" aria-label={label} className="-mx-2 flex flex-col">
      {options.map((o) => {
        const selected = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(o.value)}
            className={clsx(
              'press flex h-8 items-center gap-3 rounded-float px-2 text-left text-[13px] font-medium',
              selected ? 'bg-sunken text-ink' : 'text-mute hover:bg-sunken/60 hover:text-ink',
            )}
          >
            {o.swatch ?? (
              <span className="size-4 shrink-0 rounded-[4px] border border-black/10" style={{ background: o.value }} />
            )}
            <span className="truncate">{o.name}</span>
          </button>
        )
      })}
    </div>
  )
}
