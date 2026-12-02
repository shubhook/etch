import clsx from 'clsx'

export interface TabItem<T extends string> {
  id: T
  label: string
}

export function Tabs<T extends string>({
  items,
  value,
  onChange,
}: {
  items: TabItem<T>[]
  value: T
  onChange: (id: T) => void
}) {
  return (
    <div role="tablist" className="flex gap-1">
      {items.map((item) => (
        <button
          key={item.id}
          role="tab"
          type="button"
          aria-selected={item.id === value}
          onClick={() => onChange(item.id)}
          className={clsx(
            'rounded-md px-3 py-1.5 text-sm',
            item.id === value ? 'bg-zinc-900 text-white' : 'text-zinc-600 hover:bg-zinc-200',
          )}
        >
          {item.label}
        </button>
      ))}
    </div>
  )
}
