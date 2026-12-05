import { Fragment, useMemo } from 'react'
import {
  cleanWhitespace,
  countWhitespace,
  trailingWhitespaceLines,
  visualizeWhitespace,
  WHITESPACE_KINDS,
  type CleanupOp,
} from '../../../core/text/whitespace.ts'
import type { WhitespaceState } from '../../../core/types.ts'
import { Toggle } from '../../components/controls.tsx'
import { Stat } from './kit.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import type { ToolProps } from '../types.ts'

const OPS: { key: keyof WhitespaceState; op: CleanupOp; label: string }[] = [
  { key: 'trimTrailing', op: 'trim-trailing', label: 'Trim trailing spaces' },
  { key: 'tabsToSpaces', op: 'tabs-to-spaces', label: 'Tabs to spaces' },
  { key: 'removeInvisible', op: 'remove-invisible', label: 'Remove invisible characters' },
  { key: 'normalizeEol', op: 'normalize-eol', label: 'Normalize line endings' },
  { key: 'collapseSpaces', op: 'collapse-spaces', label: 'Collapse repeated spaces' },
]
const GLYPH = Object.fromEntries(WHITESPACE_KINDS.map((k) => [k.id, k.glyph]))
/** Invisible characters that are usually a mistake get a warning tint. */
const SUSPICIOUS = new Set(['nbsp', 'zero', 'other', 'cr'])

/** Shows every space, tab, line ending and invisible character, with optional cleanup. */
export function WhitespaceTool({ state, onChange }: ToolProps<'whitespace'>) {
  const ops = OPS.filter((o) => state[o.key]).map((o) => o.op)
  const opsKey = ops.join(',')
  const cleaned = useMemo(
    () => cleanWhitespace(state.input, opsKey ? (opsKey.split(',') as CleanupOp[]) : []),
    [state.input, opsKey],
  )
  const segments = useMemo(() => visualizeWhitespace(cleaned), [cleaned])
  const counts = useMemo(() => countWhitespace(state.input), [state.input])
  const trailing = useMemo(() => trailingWhitespaceLines(state.input), [state.input])

  return (
    <TextTool
      toolId="whitespace"
      docName={state.name}
      fallbackName="cleaned"
      extension="txt"
      input={state.input}
      onInput={(v) => onChange({ ...state, input: v })}
      inputPlaceholder="Paste text with suspicious spacing"
      outputLabel={ops.length ? 'Cleaned' : 'Visible'}
      outputText={cleaned}
      onUseOutput={ops.length ? () => onChange({ ...state, input: cleaned }) : undefined}
      output={
        <pre className="m-0 px-4 py-3 font-mono text-[13px] leading-relaxed whitespace-pre">
          {segments.map((s, i) =>
            s.kind ? (
              <Fragment key={i}>
                <span
                  title={WHITESPACE_KINDS.find((k) => k.id === s.kind)?.name}
                  className={SUSPICIOUS.has(s.kind) ? 'rounded-[4px] bg-warn/20 text-warn' : 'text-mute/60'}
                >
                  {GLYPH[s.kind]}
                </span>
                {/* Keep the layout: a real line break after ¶, a real tab after →. */}
                {s.kind === 'lf' && '\n'}
                {s.kind === 'tab' && '\t'}
              </Fragment>
            ) : (
              <Fragment key={i}>{s.text}</Fragment>
            ),
          )}
        </pre>
      }
      right={[
        {
          id: 'found',
          title: 'Found',
          controls: 0,
          content: (
            <>
              {WHITESPACE_KINDS.map((k) => (
                <Stat
                  key={k.id}
                  label={
                    <>
                      <span className="inline-block w-5 font-mono">{k.glyph}</span>
                      {k.name}
                    </>
                  }
                  value={counts[k.id].toLocaleString()}
                />
              ))}
              <Stat label="Trailing spaces on" value={trailing.length ? `line ${trailing.slice(0, 6).join(', ')}${trailing.length > 6 ? '…' : ''}` : 'none'} />
            </>
          ),
        },
        {
          id: 'cleanup',
          title: 'Clean up',
          controls: OPS.length,
          content: (
            <>
              {OPS.map((o) => (
                <Toggle key={o.key} label={o.label} checked={state[o.key] as boolean} onChange={(v) => onChange({ ...state, [o.key]: v })} />
              ))}
            </>
          ),
        },
      ]}
    />
  )
}
