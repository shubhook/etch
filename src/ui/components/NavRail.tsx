import clsx from 'clsx'
import type { ComponentType } from 'react'
import type { ToolId } from '../../core/types.ts'
import { MOD_KEY } from '../shell.ts'

export interface NavItem {
  id: ToolId
  name: string
  Icon: ComponentType<{ size?: number }>
}

/** Floating icon-only tool list. Shortcuts come from list order (Mod+1, Mod+2, ...). */
export function NavRail({
  items,
  active,
  onSelect,
  footer,
}: {
  items: NavItem[]
  active: ToolId
  onSelect: (id: ToolId) => void
  footer?: React.ReactNode
}) {
  return (
    <nav
      aria-label="Tools"
      className="absolute top-5 bottom-5 left-5 z-20 flex w-[60px] flex-col items-center rounded-frame border border-line bg-panel py-2 shadow-hard"
    >
      <ul className="flex flex-col gap-1">
        {items.map((item, i) => {
          const selected = item.id === active
          return (
            <li key={item.id} className="group relative">
              <button
                type="button"
                aria-label={item.name}
                aria-current={selected ? 'page' : undefined}
                onClick={() => onSelect(item.id)}
                className={clsx(
                  'flex size-11 items-center justify-center rounded-[6px]',
                  selected ? 'bg-ink text-on-ink' : 'text-mute hover:bg-sunken hover:text-ink',
                )}
              >
                <item.Icon size={20} />
              </button>
              <Tooltip name={item.name} shortcut={i < 9 ? `${MOD_KEY}${i + 1}` : undefined} />
            </li>
          )
        })}
      </ul>
      <div className="mt-auto">{footer}</div>
    </nav>
  )
}

function Tooltip({ name, shortcut }: { name: string; shortcut?: string }) {
  return (
    <div
      role="tooltip"
      className="pointer-events-none absolute top-1/2 left-[calc(100%+14px)] z-30 hidden -translate-y-1/2 items-center gap-2 rounded-[4px] border border-line bg-panel py-1.5 pr-1.5 pl-2.5 text-[13px] whitespace-nowrap shadow-hard group-hover:flex group-has-[:focus-visible]:flex"
    >
      {name}
      {shortcut && <kbd className="keycap">{shortcut}</kbd>}
    </div>
  )
}
