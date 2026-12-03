import { useMemo } from 'react'
import { lorem } from '../../../core/text/lorem.ts'
import { LOREM_UNITS } from '../../../core/types.ts'
import { Button, Slider, Toggle } from '../../components/controls.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import type { ToolProps } from '../types.ts'
import { optionSection } from './kit.tsx'

const UNIT_INFO = {
  paragraphs: { name: 'Paragraphs', glyph: '¶' },
  sentences: { name: 'Sentences', glyph: 'S.' },
  words: { name: 'Words', glyph: 'W' },
} as const
const MAX = { paragraphs: 20, sentences: 50, words: 200 } as const

/** Placeholder text with a seed, so the same settings give the same text. */
export function LoremTool({ state, onChange }: ToolProps<'lorem'>) {
  const set = <K extends keyof typeof state>(k: K, v: (typeof state)[K]) => onChange({ ...state, [k]: v })
  const count = Math.min(state.count, MAX[state.unit])
  const text = useMemo(() => lorem({ count, unit: state.unit, classicStart: state.classicStart, seed: state.seed }), [count, state.unit, state.classicStart, state.seed])
  const words = text.split(/\s+/).filter(Boolean).length

  return (
    <TextTool
      toolId="lorem"
      docName={state.name}
      fallbackName="lorem-ipsum"
      extension="txt"
      outputLabel="Lorem ipsum"
      outputText={text}
      outputMeta={`${words.toLocaleString()} words`}
      output={
        <div className="flex max-w-[72ch] flex-col gap-4 px-6 py-5 text-[14px] leading-relaxed">
          {text.split('\n\n').map((p, i) => (
            <p key={i} className="m-0">
              {p}
            </p>
          ))}
        </div>
      }
      left={[
        optionSection({
          id: 'unit',
          title: 'Generate',
          value: state.unit,
          options: LOREM_UNITS.map((u) => ({ value: u, ...UNIT_INFO[u] })),
          onChange: (v) => onChange({ ...state, unit: v, count: Math.min(state.count, MAX[v]) }),
        }),
      ]}
      right={[
        {
          id: 'amount',
          title: 'Amount',
          controls: 3,
          content: (
            <>
              <Slider id="lorem-count" label={UNIT_INFO[state.unit].name} value={count} min={1} max={MAX[state.unit]} step={1} onChange={(v) => set('count', v)} />
              <Toggle label='Start with "Lorem ipsum"' checked={state.classicStart} onChange={(v) => set('classicStart', v)} />
              <Button onClick={() => set('seed', (state.seed * 48271 + 1) % 2147483647)}>Shuffle</Button>
            </>
          ),
        },
      ]}
    />
  )
}
