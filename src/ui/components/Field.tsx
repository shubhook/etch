import type { ReactNode } from 'react'

/**
 * Labeled control. Use `group` when the child is a set of buttons rather than
 * one input: a <label> around buttons forwards clicks on its text to the first button.
 */
export function Field({
  label,
  children,
  group,
}: {
  label: string
  children: ReactNode
  group?: boolean
}) {
  const Tag = group ? 'div' : 'label'
  return (
    <Tag className="flex flex-col gap-1 text-sm" role={group ? 'group' : undefined} aria-label={group ? label : undefined}>
      <span className="text-xs text-zinc-600">{label}</span>
      {children}
    </Tag>
  )
}

export function Select<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T
  options: readonly T[] | { value: T; label: string }[]
  onChange: (value: T) => void
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as T)}
      className="rounded-md border border-zinc-300 bg-white px-2 py-1 text-sm"
    >
      {options.map((opt) => {
        const o = typeof opt === 'string' ? { value: opt, label: opt } : opt
        return (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        )
      })}
    </select>
  )
}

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
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  )
}

export function TextInput({
  value,
  onChange,
  placeholder,
}: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
}) {
  return (
    <input
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className="rounded-md border border-zinc-300 px-2 py-1 text-sm"
    />
  )
}

/** Segmented control for a small set of mutually exclusive options. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
}) {
  return (
    <div className="inline-flex rounded-md border border-zinc-300 p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={
            o.value === value
              ? 'rounded bg-zinc-900 px-2.5 py-1 text-sm text-white'
              : 'rounded px-2.5 py-1 text-sm text-zinc-700 hover:bg-zinc-100'
          }
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
