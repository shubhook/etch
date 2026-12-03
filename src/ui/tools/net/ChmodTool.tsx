import clsx from 'clsx'
import { motion } from 'motion/react'
import { useState } from 'react'
import {
  chmodCommand,
  describeMode,
  hasPerm,
  hasSpecial,
  parseMode,
  PERMS,
  setPerm,
  setSpecial,
  SPECIAL,
  toChmodSymbolic,
  toOctal,
  toSymbolic,
  WHO,
  type Special,
} from '../../../core/net/chmod.ts'
import { copyTextToClipboard } from '../../../core/export.ts'
import type { ChmodState } from '../../../core/types.ts'
import { Row, TextInput, Toggle } from '../../components/controls.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import { TAP, TAP_TRANSITION } from '../../motion.ts'
import type { ToolProps } from '../types.ts'
import { optionSection } from '../text/kit.tsx'
import { ValueRows } from './ValueRows.tsx'

const PRESETS = [
  { mode: 0o644, name: 'Files' },
  { mode: 0o755, name: 'Scripts and folders' },
  { mode: 0o600, name: 'Private file' },
  { mode: 0o700, name: 'Private folder' },
  { mode: 0o400, name: 'SSH private key' },
  { mode: 0o640, name: 'Group can read' },
  { mode: 0o664, name: 'Group can edit' },
  { mode: 0o775, name: 'Shared folder' },
  { mode: 0o444, name: 'Read-only' },
  { mode: 0o1777, name: 'Shared temp (/tmp)' },
  { mode: 0o777, name: 'Everyone, everything' },
]

const SPECIAL_LABEL: Record<Special, string> = {
  setuid: 'Setuid (run as owner)',
  setgid: 'Setgid (run as group)',
  sticky: 'Sticky (owners delete only)',
}

/** Unix permissions: tick the grid or type 755 / rwxr-xr-x, get the chmod command. */
export function ChmodTool({ state, onChange }: ToolProps<'chmod'>) {
  const set = <K extends keyof ChmodState>(k: K, v: ChmodState[K]) => onChange({ ...state, [k]: v })
  const mode = Math.trunc(state.mode) & 0o7777
  // What the user is typing; null shows the current mode.
  const [draft, setDraft] = useState<string | null>(null)
  const [draftError, setDraftError] = useState<string | null>(null)

  const command = chmodCommand(mode, state.file, { recursive: state.recursive, symbolic: state.symbolic })
  const rows = [
    { label: 'Command', value: command },
    { label: 'Octal', value: toOctal(mode) },
    { label: 'Symbolic', value: toSymbolic(mode) },
    { label: 'Symbolic chmod', value: toChmodSymbolic(mode) },
    { label: 'ls -l', value: `-${toSymbolic(mode)}`, hint: 'regular file' },
  ]

  const input = (
    <div className="flex min-h-64 flex-1 flex-col gap-4 bg-sunken p-4">
      <div>
        <input
          aria-label="Mode"
          value={draft ?? toOctal(mode)}
          onChange={(e) => {
            setDraft(e.target.value)
            try {
              onChange({ ...state, mode: parseMode(e.target.value) })
              setDraftError(null)
            } catch (err) {
              setDraftError(e.target.value.trim() ? (err instanceof Error ? err.message : String(err)) : null)
            }
          }}
          onBlur={() => {
            setDraft(null)
            setDraftError(null)
          }}
          placeholder="755 or rwxr-xr-x"
          spellCheck={false}
          autoComplete="off"
          className="h-12 w-full rounded-float border border-line bg-panel px-4 font-mono text-[15px] outline-none focus:border-mute/50"
        />
        <p className={clsx('m-0 mt-2 text-[12px]', draftError ? 'text-del-ink' : 'text-mute')}>
          {draftError ?? 'Type an octal mode (755, 0644, 4755) or a symbolic one (rwxr-xr-x), or set the bits below.'}
        </p>
      </div>

      <div role="group" aria-label="Permissions" className="grid grid-cols-[minmax(0,1fr)_repeat(3,minmax(0,1fr))_32px] items-center gap-2 text-[12px]">
        <span />
        {PERMS.map((p) => (
          <span key={p} className="text-center text-mute capitalize">
            {p}
          </span>
        ))}
        <span />
        {WHO.map((who) => (
          <PermRow key={who} who={who} mode={mode} onChange={(m) => set('mode', m)} />
        ))}
      </div>
    </div>
  )

  return (
    <TextTool
      toolId="chmod"
      docName={state.name}
      fallbackName="chmod"
      extension="sh"
      inputView={input}
      inputLabel="Permissions"
      inputMeta={toSymbolic(mode)}
      outputLabel="Result"
      outputText={command}
      exports={[
        { id: 'command', label: 'Copy command', done: 'Command copied', run: () => copyTextToClipboard(command) },
        { id: 'octal', label: `Copy ${toOctal(mode)}`, done: 'Mode copied', run: () => copyTextToClipboard(toOctal(mode)) },
        { id: 'symbolic', label: `Copy ${toSymbolic(mode)}`, done: 'Mode copied', run: () => copyTextToClipboard(toSymbolic(mode)) },
      ]}
      output={
        <>
          <ValueRows rows={rows} />
          <ul className="m-0 flex list-none flex-col gap-1 border-t border-line px-4 py-3 text-[13px]">
            {describeMode(mode).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </>
      }
      left={[
        optionSection({
          id: 'presets',
          title: 'Common modes',
          value: toOctal(mode),
          options: PRESETS.map((p) => ({ value: toOctal(p.mode), name: p.name, glyph: toOctal(p.mode) })),
          onChange: (v) => set('mode', parseInt(v, 8)),
        }),
      ]}
      right={[
        {
          id: 'special',
          title: 'Special bits',
          controls: 3,
          content: (
            <>
              {SPECIAL.map((s) => (
                <Toggle key={s} label={SPECIAL_LABEL[s]} checked={hasSpecial(mode, s)} onChange={(v) => set('mode', setSpecial(mode, s, v))} />
              ))}
            </>
          ),
        },
        {
          id: 'command',
          title: 'Command',
          controls: 3,
          content: (
            <>
              <Row label="File" htmlFor="chmod-file">
                <TextInput id="chmod-file" value={state.file} onChange={(v) => set('file', v)} placeholder="file" mono />
              </Row>
              <Toggle label="Recursive (-R)" checked={state.recursive} onChange={(v) => set('recursive', v)} />
              <Toggle label="Symbolic (u=rwx,go=rx)" checked={state.symbolic} onChange={(v) => set('symbolic', v)} />
            </>
          ),
        },
      ]}
    />
  )
}

function PermRow({ who, mode, onChange }: { who: (typeof WHO)[number]; mode: number; onChange: (mode: number) => void }) {
  const digit = (mode >> (who === 'owner' ? 6 : who === 'group' ? 3 : 0)) & 7
  return (
    <>
      <span className="text-[13px] capitalize">{who}</span>
      {PERMS.map((p) => {
        const on = hasPerm(mode, who, p)
        return (
          <motion.button
            key={p}
            whileTap={TAP}
            transition={TAP_TRANSITION}
            type="button"
            aria-pressed={on}
            aria-label={`${who} ${p}`}
            onClick={() => onChange(setPerm(mode, who, p, !on))}
            className={clsx(
              'flex h-10 items-center justify-center rounded-float border font-mono text-[14px] transition-colors duration-150 ease-out',
              on ? 'raised-primary border-transparent bg-primary text-on-primary' : 'border-line bg-panel text-mute hover:text-ink',
            )}
          >
            {on ? p[0].replace('e', 'x') : '–'}
          </motion.button>
        )
      })}
      <span className="text-center font-mono text-[15px] font-semibold tabular-nums">{digit}</span>
    </>
  )
}
