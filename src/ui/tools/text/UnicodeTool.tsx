import { useMemo } from 'react'
import { inspectUnicode, summarizeUnicode } from '../../../core/text/unicode.ts'
import { Readout } from '../../components/controls.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import type { ToolProps } from '../types.ts'

/** Character-by-character breakdown: graphemes, code points, UTF-8 and UTF-16. */
export function UnicodeTool({ state, onChange }: ToolProps<'unicode'>) {
  const graphemes = useMemo(() => inspectUnicode(state.input), [state.input])
  const summary = useMemo(() => summarizeUnicode(state.input), [state.input])
  const rows = graphemes.flatMap((g, gi) => g.codePoints.map((cp, ci) => ({ g, gi, cp, ci })))
  const tsv = ['Char\tCode point\tUTF-8\tUTF-16\tCategory', ...rows.map(({ cp }) => [cp.char, cp.label, cp.utf8, cp.utf16, cp.category].join('\t'))].join('\n')

  return (
    <TextTool
      toolId="unicode"
      docName={state.name}
      fallbackName="unicode"
      extension="tsv"
      mime="text/tab-separated-values"
      input={state.input}
      onInput={(v) => onChange({ ...state, input: v })}
      inputPlaceholder="Paste text to inspect"
      outputLabel="Characters"
      outputText={state.input ? tsv : ''}
      outputMeta={`${rows.length.toLocaleString()} code points`}
      output={
        <table className="w-full border-collapse text-[13px]">
          <thead className="sticky top-0 bg-panel text-left text-[12px] text-mute">
            <tr className="border-b border-line">
              <th className="w-12 px-4 py-2 font-medium">Char</th>
              <th className="px-2 py-2 font-medium">Code point</th>
              <th className="px-2 py-2 font-medium">UTF-8</th>
              <th className="px-2 py-2 font-medium">UTF-16</th>
              <th className="px-2 py-2 font-medium">Category</th>
            </tr>
          </thead>
          <tbody className="font-mono">
            {rows.map(({ g, gi, cp, ci }) => (
              // A grapheme made of several code points (👍🏽, é as e+◌́) shares one band.
              <tr key={`${gi}-${ci}`} className={gi % 2 ? 'bg-sunken/60' : undefined}>
                <td className="px-4 py-1 text-[16px]">{ci === 0 ? (g.grapheme.trim() ? g.grapheme : <span className="text-mute">␠</span>) : ''}</td>
                <td className="px-2 py-1">{cp.label}</td>
                <td className="px-2 py-1 text-mute">{cp.utf8}</td>
                <td className="px-2 py-1 text-mute">{cp.utf16}</td>
                <td className="px-2 py-1 font-sans text-mute">{cp.category}</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
      right={[
        {
          id: 'counts',
          title: 'Length',
          controls: 0,
          content: (
            <>
              <Readout label="Characters" value={summary.graphemes.toLocaleString()} />
              <Readout label="Code points" value={summary.codePoints.toLocaleString()} />
              <Readout label="UTF-16 units" value={summary.utf16Units.toLocaleString()} />
              <Readout label="UTF-8 bytes" value={summary.utf8Bytes.toLocaleString()} />
              <p className="m-0 text-[12px] text-mute">JavaScript's .length counts UTF-16 units.</p>
            </>
          ),
        },
      ]}
    />
  )
}
