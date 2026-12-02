import clsx from 'clsx'

/** Monospace textarea where Tab inserts two spaces instead of moving focus. */
export function CodeArea({
  value,
  onChange,
  rows = 14,
  invalid,
  placeholder,
  ariaLabel,
}: {
  value: string
  onChange: (value: string) => void
  rows?: number
  invalid?: boolean
  placeholder?: string
  ariaLabel?: string
}) {
  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key !== 'Tab' || e.shiftKey || e.metaKey || e.ctrlKey || e.altKey) return
    e.preventDefault()
    const el = e.currentTarget
    const { selectionStart: start, selectionEnd: end } = el
    const next = value.slice(0, start) + '  ' + value.slice(end)
    onChange(next)
    requestAnimationFrame(() => el.setSelectionRange(start + 2, start + 2))
  }

  return (
    <textarea
      value={value}
      rows={rows}
      spellCheck={false}
      autoCapitalize="off"
      autoComplete="off"
      placeholder={placeholder}
      aria-label={ariaLabel}
      aria-invalid={invalid || undefined}
      onKeyDown={onKeyDown}
      onChange={(e) => onChange(e.target.value)}
      className={clsx(
        'w-full resize-y rounded-md border px-3 py-2 font-mono text-[13px] leading-relaxed',
        invalid ? 'border-red-400' : 'border-zinc-300',
      )}
    />
  )
}
