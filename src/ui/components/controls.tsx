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

export function Select<T extends string>({
  id,
  value,
  options,
  onChange,
}: {
  id?: string
  value: T
  options: readonly T[]
  onChange: (value: T) => void
}) {
  return (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value as T)} className={fieldClass}>
      {options.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </select>
  )
}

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

/** Checkbox and its text together fill the control column. */
export function Checkbox({
  checked,
  onChange,
  children,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  children: ReactNode
}) {
  return (
    <label className="flex h-9 cursor-pointer items-center gap-2 text-[13px]">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="size-4"
      />
      {children}
    </label>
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
    <div role="radiogroup" aria-label={label} className="flex h-9 rounded-control border border-line bg-sunken p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={clsx(
            'press flex-1 rounded-[6px] px-2 text-[13px]',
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
      <div className="absolute inset-y-0 left-0 bg-fill" style={{ width: `${pct}%` }} />
      <div
        className="absolute inset-y-2 w-1 -translate-x-full rounded-full bg-accent/40 opacity-0 transition-opacity duration-100 ease-out group-hover:opacity-100"
        style={{ left: `${pct}%` }}
      />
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
          <span className="flex h-6 items-center justify-center overflow-hidden rounded-[5px]">{o.preview}</span>
          <span className="text-left text-[12px] leading-4 text-balance">{o.name}</span>
        </button>
      ))}
      {extra}
    </div>
  )
}

export function presetChipClass(selected: boolean): string {
  return clsx(
    'press flex min-w-0 flex-col justify-start gap-1 rounded-[9px] border bg-panel p-1 hover:bg-sunken',
    selected ? 'border-accent shadow-[inset_0_0_0_1px_var(--primary)]' : 'border-line',
  )
}
