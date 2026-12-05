import { useMemo } from 'react'
import { queryJsonPath } from '../../../core/data/jsonpath.ts'
import { validateJson } from '../../../core/diff.ts'
import { copyTextToClipboard } from '../../../core/export.ts'
import type { JsonPathState } from '../../../core/types.ts'
import { Readout, SwatchList } from '../../components/controls.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import type { ToolProps } from '../types.ts'
import { CopyButton } from '../crypto/CopyButton.tsx'
import { Glyph } from '../text/kit.tsx'
import { FillTextarea, Help, LineInput } from './kit.tsx'

const EXAMPLES = [
  { path: '$', name: 'Whole document' },
  { path: '$.store.book[*].author', name: 'Every author' },
  { path: '$..price', name: 'Every price, any depth' },
  { path: '$.store.book[0]', name: 'First book' },
  { path: '$.store.book[-1:]', name: 'Last book' },
  { path: '$.store.book[0,2]', name: 'Books 1 and 3' },
  { path: '$.store.book[?@.isbn]', name: 'Books with an ISBN' },
  { path: '$.store.book[?@.price < 10].title', name: 'Titles under 10' },
  { path: "$..book[?@.category == 'fiction']", name: 'Fiction books' },
  { path: "$..book[?match(@.author, '.*Tolkien')]", name: 'Regex match' },
  { path: '$.store[?length(@) > 2]', name: 'By length()' },
]

const SYNTAX = [
  ['$', 'root'],
  ['@', 'current node (in filters)'],
  ['.name  [\'name\']', 'member'],
  ['..name', 'member at any depth'],
  ['*', 'every member or item'],
  ['[0]  [-1]', 'item by index'],
  ['[1:3]  [::-1]', 'slice'],
  ['[0,2]', 'union'],
  ['[?@.a > 1]', 'filter: == != < <= > >= && || !'],
  ['length() count() match() search() value()', 'functions'],
]

/** JSONPath (RFC 9535) tester: matches with their normalized paths. */
export function JsonPathTool({ state, onChange }: ToolProps<'jsonpath'>) {
  const set = <K extends keyof JsonPathState>(k: K, v: JsonPathState[K]) => onChange({ ...state, [k]: v })
  const parsed = useMemo(() => validateJson(state.input), [state.input])
  const result = useMemo(() => {
    if (!parsed.ok) return { matches: null, error: state.input.trim() ? parsed.error : null }
    try {
      return { matches: queryJsonPath(parsed.value, state.path), error: null }
    } catch (err) {
      return { matches: null, error: { message: err instanceof Error ? err.message : String(err) } }
    }
  }, [parsed, state.path, state.input])
  const matches = result.matches
  const outputText = matches ? JSON.stringify(matches.map((m) => m.value), null, 2) : ''

  const input = (
    <div className="flex min-h-64 flex-1 flex-col gap-3 bg-sunken p-4">
      <LineInput label="JSONPath expression" value={state.path} onChange={(v) => set('path', v)} placeholder="$.store.book[*].title" invalid={!!result.error && parsed.ok} />
      <FillTextarea label="JSON" value={state.input} onChange={(v) => set('input', v)} placeholder="Paste JSON" />
    </div>
  )

  return (
    <TextTool
      toolId="jsonpath"
      docName={state.name}
      fallbackName="matches"
      extension="json"
      mime="application/json"
      inputView={input}
      inputLabel="Query"
      inputMeta={parsed.ok ? null : state.input.trim() ? 'JSON has errors' : null}
      outputLabel="Matches"
      outputMeta={matches ? `${matches.length} ${matches.length === 1 ? 'match' : 'matches'}` : undefined}
      outputText={outputText}
      error={result.error}
      exports={[
        { id: 'values', label: 'Copy values (JSON)', done: 'Values copied', disabled: !matches?.length, run: () => copyTextToClipboard(outputText) },
        {
          id: 'paths',
          label: 'Copy paths',
          done: 'Paths copied',
          disabled: !matches?.length,
          run: () => copyTextToClipboard(matches!.map((m) => m.path).join('\n')),
        },
      ]}
      output={
        matches && (
          <ol className="m-0 list-none p-0">
            {matches.length === 0 && <li className="px-4 py-3 text-[13px] text-mute">No matches.</li>}
            {matches.map((m, i) => (
              <li key={m.path + i} className="border-b border-line last:border-b-0">
                <div className="flex min-h-bar items-center gap-2 pr-0.5 pl-4">
                  <code className="min-w-0 flex-1 truncate font-mono text-[12px] text-mute" title={m.path}>
                    {m.path}
                  </code>
                  <CopyButton text={m.path} what="Path" label="Copy path" />
                </div>
                <pre className="m-0 max-h-64 overflow-auto px-4 pb-3 font-mono text-[13px] leading-relaxed select-text">{JSON.stringify(m.value, null, 2)}</pre>
              </li>
            ))}
          </ol>
        )
      }
      left={[
        {
          id: 'examples',
          title: 'Examples',
          controls: 1,
          content: (
            <SwatchList
              label="Examples"
              value={state.path}
              onChange={(v) => set('path', v)}
              options={EXAMPLES.map((e) => ({ value: e.path, name: e.name, swatch: <Glyph text="$" /> }))}
            />
          ),
        },
      ]}
      right={[
        {
          id: 'result',
          title: 'Result',
          controls: 0,
          content: <Readout label="Matches" value={matches ? matches.length : '—'} />,
        },
        {
          id: 'syntax',
          title: 'Syntax',
          controls: 0,
          content: (
            <>
              <dl className="m-0 flex flex-col gap-2 text-[12px]">
                {SYNTAX.map(([token, meaning]) => (
                  <div key={token} className="flex flex-col">
                    <dt className="font-mono text-ink">{token}</dt>
                    <dd className="m-0 text-mute">{meaning}</dd>
                  </div>
                ))}
              </dl>
              <Help>Follows RFC 9535. Paths in results use its normalized form.</Help>
            </>
          ),
        },
      ]}
    />
  )
}
