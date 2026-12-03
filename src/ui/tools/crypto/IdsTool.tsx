import { useMemo, useState } from 'react'
import { CHARSETS, entropyBits, nanoid, NANOID_ALPHABET, randomString, uuidv4, uuidv7, type Charset } from '../../../core/crypto/ids.ts'
import { ID_KINDS, type IdsState } from '../../../core/types.ts'
import { Button, Row, Slider, TextInput, Toggle } from '../../components/controls.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import type { ToolProps } from '../types.ts'
import { optionSection, Stat } from '../text/kit.tsx'

const KIND_INFO = {
  uuid4: { name: 'UUID v4', glyph: 'v4', hint: 'random' },
  uuid7: { name: 'UUID v7', glyph: 'v7', hint: 'time-ordered' },
  nanoid: { name: 'Nano ID', glyph: 'nID' },
  random: { name: 'Random string', glyph: '***' },
} as const

function generate(s: IdsState): string[] {
  const one = (): string => {
    switch (s.kind) {
      case 'uuid4':
      case 'uuid7': {
        let id = s.kind === 'uuid4' ? uuidv4() : uuidv7()
        if (!s.hyphens) id = id.replace(/-/g, '')
        return s.uppercase ? id.toUpperCase() : id
      }
      case 'nanoid':
        return nanoid(s.nanoSize, s.nanoAlphabet || NANOID_ALPHABET)
      case 'random':
        return randomString(s.length, (['lower', 'upper', 'digits', 'symbols'] as Charset[]).filter((c) => s[c]), s.excludeAmbiguous)
    }
  }
  return Array.from({ length: s.count }, one)
}

/** UUIDs, Nano IDs and random strings from the browser's secure random source. */
export function IdsTool({ state, onChange }: ToolProps<'ids'>) {
  const set = <K extends keyof IdsState>(k: K, v: IdsState[K]) => onChange({ ...state, [k]: v })
  const [round, setRound] = useState(0)
  const result = useMemo(() => {
    try {
      return { ids: generate(state), error: null }
    } catch (err) {
      return { ids: [], error: { message: err instanceof Error ? err.message : String(err) } }
    }
    // `round` regenerates with the same settings.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, round])

  const pool =
    state.kind === 'nanoid'
      ? new Set(state.nanoAlphabet || NANOID_ALPHABET).size
      : state.kind === 'random'
        ? new Set((['lower', 'upper', 'digits', 'symbols'] as Charset[]).filter((c) => state[c]).map((c) => CHARSETS[c]).join('')).size
        : 0
  const bits = state.kind === 'uuid4' ? 122 : state.kind === 'uuid7' ? 74 : entropyBits(state.kind === 'nanoid' ? state.nanoSize : state.length, pool)

  return (
    <TextTool
      toolId="ids"
      docName={state.name}
      fallbackName={state.kind}
      extension="txt"
      outputLabel={KIND_INFO[state.kind].name}
      outputMeta={`${result.ids.length} ${result.ids.length === 1 ? 'value' : 'values'}`}
      outputText={result.ids.join('\n')}
      error={result.error}
      output={
        <ol className="m-0 list-none p-0 font-mono text-[13px] leading-relaxed">
          {result.ids.map((id, i) => (
            <li key={i} className="flex gap-4 border-b border-line px-4 py-1.5 last:border-b-0">
              <span className="w-8 shrink-0 text-right text-mute tabular-nums select-none">{i + 1}</span>
              <span className="min-w-0 break-all select-all">{id}</span>
            </li>
          ))}
        </ol>
      }
      left={[
        optionSection({
          id: 'kind',
          title: 'Type',
          value: state.kind,
          options: ID_KINDS.map((k) => ({ value: k, ...KIND_INFO[k] })),
          onChange: (v) => set('kind', v),
        }),
      ]}
      right={[
        {
          id: 'amount',
          title: 'Amount',
          controls: 2,
          content: (
            <>
              <Slider id="ids-count" label="How many" value={state.count} min={1} max={100} step={1} onChange={(v) => set('count', v)} />
              <Button onClick={() => setRound((r) => r + 1)}>Generate again</Button>
            </>
          ),
        },
        {
          id: 'format',
          title: 'Format',
          controls: 4,
          content:
            state.kind === 'uuid4' || state.kind === 'uuid7' ? (
              <>
                <Toggle label="Hyphens" checked={state.hyphens} onChange={(v) => set('hyphens', v)} />
                <Toggle label="Uppercase" checked={state.uppercase} onChange={(v) => set('uppercase', v)} />
              </>
            ) : state.kind === 'nanoid' ? (
              <>
                <Slider id="ids-nano-size" label="Length" value={state.nanoSize} min={4} max={64} step={1} onChange={(v) => set('nanoSize', v)} />
                <Row label="Alphabet" htmlFor="ids-alphabet">
                  <TextInput id="ids-alphabet" value={state.nanoAlphabet} onChange={(v) => set('nanoAlphabet', v)} placeholder="Default (URL-safe)" mono />
                </Row>
              </>
            ) : (
              <>
                <Slider id="ids-length" label="Length" value={state.length} min={4} max={128} step={1} onChange={(v) => set('length', v)} />
                <Toggle label="Lowercase a-z" checked={state.lower} onChange={(v) => set('lower', v)} />
                <Toggle label="Uppercase A-Z" checked={state.upper} onChange={(v) => set('upper', v)} />
                <Toggle label="Digits 0-9" checked={state.digits} onChange={(v) => set('digits', v)} />
                <Toggle label="Symbols !@#…" checked={state.symbols} onChange={(v) => set('symbols', v)} />
                <Toggle label="Avoid look-alikes (O0Il1)" checked={state.excludeAmbiguous} onChange={(v) => set('excludeAmbiguous', v)} />
              </>
            ),
        },
        {
          id: 'strength',
          title: 'Strength',
          controls: 0,
          content: (
            <>
              <Stat label="Random bits per value" value={bits} />
              {state.kind === 'uuid7' && <p className="m-0 text-[12px] text-mute">The first 48 bits are a millisecond timestamp, so v7 IDs sort by creation time.</p>}
            </>
          ),
        },
      ]}
    />
  )
}
