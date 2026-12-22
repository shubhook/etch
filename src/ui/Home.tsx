import { useState } from 'react'
import type { ToolId, ToolStateMap } from '../core/types.ts'
import { IconButton } from './components/controls.tsx'
import { Icon } from './components/icons.tsx'
import { Mark, Wordmark } from './components/Logo.tsx'
import { ToolIndex } from './components/ToolIndex.tsx'
import { Engraving } from './home/Engraving.tsx'
import { useShell } from './shell.ts'
import { getTool } from './tools/registry.ts'

/** One engraved object for the tool you point at, and the list of every tool beside it. */
export function Home() {
  const { openHistory, openTool } = useShell()
  const [{ tool, preset }, setPointed] = useState<{ tool: ToolId; preset?: Partial<ToolStateMap[ToolId]> }>({ tool: 'video' })
  const { name, description } = getTool(tool)

  return (
    <div className="flex h-full flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
      <div className="relative h-[44%] min-h-72 shrink-0 lg:h-full lg:min-h-0 lg:w-[56%]">
        <Engraving tool={tool} className="absolute inset-0 max-lg:bottom-14 lg:bottom-20" />
        {/* The list has a button for the same thing, so this one stays out of the tab order. */}
        <button type="button" tabIndex={-1} aria-label={`Open ${name}`} onClick={() => openTool(tool, preset)} className="absolute inset-0" />
        <div className="absolute inset-x-5 top-4 flex h-control items-center justify-between lg:inset-x-10 lg:top-8">
          <h1 className="m-0 flex items-center gap-2.5" aria-label="etch">
            <Mark size={22} />
            <Wordmark size={22} />
          </h1>
          <IconButton label="History" onClick={openHistory} className="lg:hidden">
            <Icon name="clock-counter-clockwise" size={18} />
          </IconButton>
        </div>
        <div className="pointer-events-none absolute inset-x-5 bottom-0 lg:inset-x-10 lg:bottom-10">
          <p className="m-0 text-[22px] leading-7 font-medium tracking-[-0.02em] lg:text-[40px] lg:leading-[44px] lg:tracking-[-0.035em]">{name}</p>
          <p className="m-0 mt-1 text-[14px] leading-5 text-mute lg:mt-2 lg:text-[16px] lg:leading-6">{description}</p>
        </div>
      </div>

      <main className="flex min-w-0 flex-1 flex-col px-5 pt-8 pb-8 lg:overflow-y-auto lg:py-8 lg:pr-10 lg:pl-6">
        {/* As tall as the full list, so the search field stays put while results shrink. */}
        <div className="m-auto w-full max-w-[560px] lg:min-h-[612px]">
          <ToolIndex onPoint={(tool, preset) => setPointed({ tool, preset })} />
        </div>
        <button type="button" onClick={openHistory} className="mx-auto flex h-control w-full max-w-[560px] items-center gap-3 rounded-control pl-4 text-[14px] text-faint hover:text-ink max-lg:hidden">
          <Icon name="clock-counter-clockwise" size={18} />
          History
        </button>
      </main>
    </div>
  )
}
