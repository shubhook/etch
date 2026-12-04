import { useMemo } from 'react'
import { formatXml, minifyXml, validateXml } from '../../../core/data/xml.ts'
import { FORMAT_MODES, type XmlState } from '../../../core/types.ts'
import { Readout, Toggle } from '../../components/controls.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import type { ToolProps } from '../types.ts'
import { INDENT_STRINGS, IndentRow, optionSection } from '../text/kit.tsx'
import { Status } from './kit.tsx'

/** XML formatter, minifier and validator. Mixed content keeps its exact whitespace. */
export function XmlTool({ state, onChange }: ToolProps<'xml'>) {
  const set = <K extends keyof XmlState>(k: K, v: XmlState[K]) => onChange({ ...state, [k]: v })
  const empty = !state.input.trim()
  const validation = useMemo(() => validateXml(state.input), [state.input])
  const result = useMemo(
    () => (state.mode === 'format' ? formatXml(state.input, INDENT_STRINGS[state.indent]) : minifyXml(state.input, state.keepComments)),
    [state.input, state.mode, state.indent, state.keepComments],
  )
  const saved = state.input.length - result.output.length

  return (
    <TextTool
      toolId="xml"
      docName={state.name}
      fallbackName={state.mode === 'minify' ? 'document.min' : 'document'}
      extension="xml"
      mime="application/xml"
      input={state.input}
      onInput={(v) => set('input', v)}
      inputPlaceholder="Paste XML"
      outputLabel={state.mode === 'format' ? 'Formatted' : 'Minified'}
      outputText={result.output}
      error={empty ? null : (result.error ?? null)}
      onUseOutput={() => set('input', result.output)}
      outputMeta={
        state.mode === 'minify' && result.output
          ? `${result.output.length.toLocaleString()} chars · ${saved >= 0 ? `${Math.round((saved / state.input.length) * 100)}% smaller` : 'larger'}`
          : undefined
      }
      left={[
        optionSection({
          id: 'mode',
          title: 'Mode',
          value: state.mode,
          options: FORMAT_MODES.map((m) => ({ value: m, name: m === 'format' ? 'Format' : 'Minify', glyph: m === 'format' ? '<≡>' : '<—>' })),
          onChange: (v) => set('mode', v),
        }),
      ]}
      right={[
        {
          id: 'options',
          title: 'Options',
          controls: 1,
          content:
            state.mode === 'format' ? (
              <IndentRow value={state.indent} onChange={(v) => set('indent', v)} />
            ) : (
              <Toggle label="Keep comments" checked={state.keepComments} onChange={(v) => set('keepComments', v)} />
            ),
        },
        {
          id: 'validation',
          title: 'Validation',
          controls: 0,
          content: (
            <>
              <Readout label="Status" value={<Status empty={empty} ok={validation.ok} label="Well-formed" />} />
              {validation.ok && (
                <>
                  <Readout label="Root" value={validation.stats.root} />
                  <Readout label="Elements" value={validation.stats.elements} />
                  <Readout label="Attributes" value={validation.stats.attributes} />
                  <Readout label="Depth" value={validation.stats.depth} />
                </>
              )}
            </>
          ),
        },
      ]}
    />
  )
}
