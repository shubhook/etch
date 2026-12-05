// Panel sections the three playgrounds share.

import { toast } from 'sonner'
import { Readout } from '../../components/controls.tsx'
import type { PanelSection } from '../../components/SettingsPanel.tsx'
import { optionSection } from '../text/kit.tsx'

/**
 * The Presets tab's starter list. Picking a starter replaces the code; when
 * that throws away code that isn't a starter, a toast offers Undo.
 */
export function startersSection<S extends { id: string; name: string; glyph: string }, St>({
  starters,
  state,
  matches,
  apply,
  onChange,
}: {
  starters: S[]
  state: St
  matches: (starter: S, state: St) => boolean
  apply: (starter: S, state: St) => St
  onChange: (state: St) => void
}): PanelSection {
  const current = starters.find((s) => matches(s, state))?.id ?? ''
  return optionSection<string>({
    id: 'starters',
    title: 'Starters',
    value: current,
    options: starters.map((s) => ({ value: s.id, name: s.name, glyph: s.glyph })),
    onChange: (id) => {
      const starter = starters.find((s) => s.id === id)
      if (!starter) return
      const before = state
      onChange(apply(starter, state))
      if (!current) toast(`Replaced your code with ${starter.name}`, { action: { label: 'Undo', onClick: () => onChange(before) } })
    },
  })
}

/** What the sandbox allows, as readouts in the right panel. */
export function sandboxSection(scripts: boolean): PanelSection {
  return {
    id: 'sandbox',
    title: 'Sandbox',
    controls: 0,
    content: (
      <>
        <Readout label="Scripts" value={scripts ? 'On' : 'Off'} />
        <Readout label="Network" value="Blocked" />
        <Readout label="Storage" value="None" />
        <Readout label="Origin" value="Isolated" />
        <p className="m-0 mt-1 text-[12px] leading-relaxed text-mute">
          The preview runs in a sandboxed frame with its own origin. It can't reach the network, etch's data, cookies or
          localStorage.
        </p>
      </>
    ),
  }
}
