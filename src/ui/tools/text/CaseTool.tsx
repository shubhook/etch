import { useMemo } from 'react'
import { CASE_NAMES, convertCase } from '../../../core/text/case.ts'
import { CASE_IDS } from '../../../core/types.ts'
import { TextTool } from '../../components/TextTool.tsx'
import type { ToolProps } from '../types.ts'
import { optionSection } from './kit.tsx'

const CASE_GLYPHS: Record<(typeof CASE_IDS)[number], string> = {
  camel: 'aB', pascal: 'Ab', snake: 'a_b', constant: 'A_B', kebab: 'a-b', dot: 'a.b', title: 'A B', sentence: 'A b', lower: 'ab', upper: 'AB',
}

/** Convert identifiers or phrases between naming styles, one line at a time. */
export function CaseTool({ state, onChange }: ToolProps<'case'>) {
  const set = <K extends keyof typeof state>(k: K, v: (typeof state)[K]) => onChange({ ...state, [k]: v })
  const output = useMemo(() => convertCase(state.input, state.style), [state.input, state.style])
  return (
    <TextTool
      toolId="case"
      docName={state.name}
      fallbackName={state.style}
      extension="txt"
      input={state.input}
      onInput={(v) => set('input', v)}
      inputPlaceholder="One name or phrase per line"
      outputLabel={CASE_NAMES[state.style]}
      outputText={output}
      onUseOutput={() => set('input', output)}
      left={[
        optionSection({
          id: 'case',
          title: 'Case',
          value: state.style,
          options: CASE_IDS.map((c) => ({ value: c, name: CASE_NAMES[c], glyph: CASE_GLYPHS[c] })),
          onChange: (v) => set('style', v),
        }),
      ]}
    />
  )
}
