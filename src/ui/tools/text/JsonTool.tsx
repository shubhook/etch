import { useMemo, useState } from 'react'
import { formatJsonText, jsonStats, minifyJsonText } from '../../../core/text/json.ts'
import { JSON_MODES } from '../../../core/types.ts'
import { Readout, Toggle } from '../../components/controls.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import type { ToolProps } from '../types.ts'
import { IndentRow, optionSection } from './kit.tsx'

const MODE_INFO = {
  format: { name: 'Format', glyph: '{ }' },
  minify: { name: 'Minify', glyph: '{}' },
  tree: { name: 'Tree view', glyph: '├─' },
} as const

/** JSON formatter, minifier, validator and tree viewer in one tool. */
export function JsonTool({ state, onChange }: ToolProps<'json'>) {
  const set = <K extends keyof typeof state>(k: K, v: (typeof state)[K]) => onChange({ ...state, [k]: v })
  const result = useMemo(
    () => (state.mode === 'minify' ? minifyJsonText(state.input, state.sortKeys) : formatJsonText(state.input, state.indent, state.sortKeys)),
    [state.input, state.mode, state.indent, state.sortKeys],
  )
  const stats = result.value === undefined ? null : jsonStats(result.value)

  return (
    <TextTool
      toolId="json"
      docName={state.name}
      fallbackName="data"
      extension="json"
      mime="application/json"
      input={state.input}
      onInput={(v) => set('input', v)}
      inputPlaceholder="Paste JSON"
      outputLabel={state.mode === 'tree' ? 'Tree' : MODE_INFO[state.mode].name === 'Minify' ? 'Minified' : 'Formatted'}
      outputText={result.output}
      outputMeta={state.mode === 'tree' && stats ? `${stats.keys.toLocaleString()} keys · depth ${stats.depth}` : undefined}
      error={state.input.trim() ? result.error : null}
      output={state.mode === 'tree' && result.value !== undefined ? <JsonTree value={result.value} /> : undefined}
      onUseOutput={state.mode === 'tree' ? undefined : () => set('input', result.output)}
      left={[
        optionSection({
          id: 'mode',
          title: 'Mode',
          value: state.mode,
          options: JSON_MODES.map((m) => ({ value: m, ...MODE_INFO[m] })),
          onChange: (v) => set('mode', v),
        }),
      ]}
      right={[
        {
          id: 'options',
          title: 'Options',
          controls: 2,
          content: (
            <>
              {state.mode !== 'minify' && <IndentRow value={state.indent} onChange={(v) => set('indent', v)} />}
              <Toggle label="Sort keys" checked={state.sortKeys} onChange={(v) => set('sortKeys', v)} />
            </>
          ),
        },
        {
          id: 'stats',
          title: 'Validation',
          controls: 0,
          content: (
            <>
              <Readout
                label="Status"
                value={
                  !state.input.trim() ? '—' : result.error ? <span className="text-del-ink">Invalid</span> : <span className="text-add-ink">Valid JSON</span>
                }
              />
              {stats && (
                <>
                  <Readout label="Objects" value={stats.objects} />
                  <Readout label="Arrays" value={stats.arrays} />
                  <Readout label="Keys" value={stats.keys} />
                  <Readout label="Depth" value={stats.depth} />
                </>
              )}
            </>
          ),
        },
      ]}
    />
  )
}

/** Collapsible JSON tree. Objects and arrays open two levels deep by default. */
function JsonTree({ value }: { value: unknown }) {
  return (
    <div className="px-4 py-3 font-mono text-[13px] leading-relaxed">
      <Node value={value} depth={0} />
    </div>
  )
}

function Node({ name, value, depth }: { name?: string; value: unknown; depth: number }) {
  const [open, setOpen] = useState(depth < 2)
  const key = name !== undefined ? <span className="text-[#7c3aed] dark:text-[#c4b5fd]">{name}: </span> : null
  if (value === null || typeof value !== 'object') {
    return (
      <div className="pl-5">
        {key}
        <Scalar value={value} />
      </div>
    )
  }
  const entries = Array.isArray(value) ? value.map((v, i) => [String(i), v] as const) : Object.entries(value)
  const [openB, closeB] = Array.isArray(value) ? ['[', ']'] : ['{', '}']
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="inline-flex cursor-pointer items-center gap-1 rounded-[4px] text-left hover:bg-sunken"
      >
        <span className="inline-block w-4 text-center text-mute">{open ? '▾' : '▸'}</span>
        {key}
        <span className="text-mute">
          {openB}
          {!open && ` ${entries.length} ${Array.isArray(value) ? (entries.length === 1 ? 'item' : 'items') : entries.length === 1 ? 'key' : 'keys'} ${closeB}`}
        </span>
      </button>
      {open && (
        <div className="ml-2 border-l border-line pl-2">
          {entries.map(([k, v]) => (
            <Node key={k} name={k} value={v} depth={depth + 1} />
          ))}
        </div>
      )}
      {open && <div className="pl-5 text-mute">{closeB}</div>}
    </div>
  )
}

function Scalar({ value }: { value: unknown }) {
  if (typeof value === 'string') return <span className="text-add-ink">"{value}"</span>
  if (typeof value === 'number') return <span className="text-[#2563eb] dark:text-[#93c5fd]">{value}</span>
  if (typeof value === 'boolean') return <span className="text-[#b45309] dark:text-[#fcd34d]">{String(value)}</span>
  return <span className="text-mute">null</span>
}
