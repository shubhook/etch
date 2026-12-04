import { useMemo } from 'react'
import { jsonToSchema } from '../../../core/data/schema.ts'
import { jsonToTypeScript } from '../../../core/data/typescript.ts'
import { SCHEMA_DRAFTS, TS_STYLES, type JsonSchemaState, type JsonTsState } from '../../../core/types.ts'
import { Row, TextInput, Toggle } from '../../components/controls.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import type { ToolProps } from '../types.ts'
import { optionSection } from '../text/kit.tsx'

const DRAFT_INFO = {
  '2020-12': { name: 'Draft 2020-12', glyph: '2020' },
  '2019-09': { name: 'Draft 2019-09', glyph: '2019' },
  '07': { name: 'Draft 7', glyph: 'd7' },
} as const

/** A JSON Schema inferred from a JSON sample. */
export function JsonSchemaTool({ state, onChange }: ToolProps<'jsonschema'>) {
  const set = <K extends keyof JsonSchemaState>(k: K, v: JsonSchemaState[K]) => onChange({ ...state, [k]: v })
  const result = useMemo(() => jsonToSchema(state.input, state), [state])
  return (
    <TextTool
      toolId="jsonschema"
      docName={state.name}
      fallbackName={state.title || 'schema'}
      extension="schema.json"
      mime="application/schema+json"
      input={state.input}
      onInput={(v) => set('input', v)}
      inputLabel="Sample JSON"
      inputPlaceholder="Paste a JSON sample"
      outputLabel="JSON Schema"
      outputText={result.output}
      error={state.input.trim() ? (result.error ?? null) : null}
      left={[
        optionSection({
          id: 'draft',
          title: 'Draft',
          value: state.draft,
          options: SCHEMA_DRAFTS.map((d) => ({ value: d, ...DRAFT_INFO[d] })),
          onChange: (v) => set('draft', v),
        }),
      ]}
      right={[
        {
          id: 'options',
          title: 'Options',
          controls: 4,
          content: (
            <>
              <Row label="Title" htmlFor="schema-title">
                <TextInput id="schema-title" value={state.title} onChange={(v) => set('title', v)} placeholder="optional" />
              </Row>
              <Toggle label="Mark keys as required" checked={state.required} onChange={(v) => set('required', v)} />
              <Toggle label="No extra properties" checked={state.strict} onChange={(v) => set('strict', v)} />
              <Toggle label="Detect string formats" checked={state.formats} onChange={(v) => set('formats', v)} />
            </>
          ),
        },
        {
          id: 'about',
          title: 'How keys are read',
          controls: 0,
          content: (
            <p className="m-0 text-[12px] leading-relaxed text-mute">
              Objects in an array are merged. A key missing from any of them is left out of required. Formats (email, date-time, uri, uuid…) are added only when
              every sample string matches.
            </p>
          ),
        },
      ]}
    />
  )
}

/** TypeScript interfaces or types inferred from a JSON sample. */
export function JsonTsTool({ state, onChange }: ToolProps<'jsonts'>) {
  const set = <K extends keyof JsonTsState>(k: K, v: JsonTsState[K]) => onChange({ ...state, [k]: v })
  const result = useMemo(() => jsonToTypeScript(state.input, state), [state])
  return (
    <TextTool
      toolId="jsonts"
      docName={state.name}
      fallbackName={state.rootName ? state.rootName.toLowerCase() : 'types'}
      extension="ts"
      mime="text/typescript"
      input={state.input}
      onInput={(v) => set('input', v)}
      inputLabel="Sample JSON"
      inputPlaceholder="Paste a JSON sample"
      outputLabel="TypeScript"
      outputText={result.output}
      outputMeta={result.output ? `${result.declarations} ${result.declarations === 1 ? 'declaration' : 'declarations'}` : undefined}
      error={state.input.trim() ? (result.error ?? null) : null}
      left={[
        optionSection({
          id: 'style',
          title: 'Declare as',
          value: state.style,
          options: TS_STYLES.map((s) => ({ value: s, name: s === 'interface' ? 'Interfaces' : 'Type aliases', glyph: s === 'interface' ? 'I' : 'T =' })),
          onChange: (v) => set('style', v),
        }),
      ]}
      right={[
        {
          id: 'options',
          title: 'Options',
          controls: 4,
          content: (
            <>
              <Row label="Root name" htmlFor="ts-root">
                <TextInput id="ts-root" value={state.rootName} onChange={(v) => set('rootName', v)} placeholder="Root" mono />
              </Row>
              <Toggle label="Export declarations" checked={state.exported} onChange={(v) => set('exported', v)} />
              <Toggle label="Readonly properties" checked={state.readonly} onChange={(v) => set('readonly', v)} />
              <Toggle label="Null-only keys optional" checked={state.optionalNulls} onChange={(v) => set('optionalNulls', v)} />
            </>
          ),
        },
        {
          id: 'about',
          title: 'How types are read',
          controls: 0,
          content: (
            <p className="m-0 text-[12px] leading-relaxed text-mute">
              Each nested object gets its own name from its key, singular for array items. Objects with the same shape share one declaration. A key missing from
              some array items becomes optional.
            </p>
          ),
        },
      ]}
    />
  )
}
