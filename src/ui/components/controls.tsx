// Panel controls. Every row is a fixed 96px label column plus a control column.
// All interactive controls are at least 36px tall.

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
  'h-9 w-full rounded-[4px] border border-line bg-sunken px-2.5 text-[13px] outline-none focus:border-accent'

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
    <div role="radiogroup" aria-label={label} className="flex h-9 rounded-[4px] border border-line bg-sunken p-[3px]">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={clsx(
            'flex-1 rounded-[2px] px-2 text-[13px]',
            o.value === value ? 'bg-ink text-on-ink' : 'text-mute hover:text-ink',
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
        'inline-flex h-9 items-center justify-center gap-2 rounded-[4px] px-3 text-[13px] disabled:opacity-40',
        variant === 'primary' && 'bg-ink font-medium text-on-ink hover:opacity-90',
        variant === 'default' && 'border border-line bg-panel hover:bg-sunken',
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
        'inline-flex size-9 items-center justify-center rounded-[4px] text-mute hover:bg-sunken hover:text-ink disabled:opacity-40',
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
