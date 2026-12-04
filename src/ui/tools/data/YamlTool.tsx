import { useMemo } from 'react'
import { formatYaml, jsonToYaml, yamlToJson } from '../../../core/data/yaml.ts'
import { YAML_INDENTS, YAML_MODES, type YamlState } from '../../../core/types.ts'
import { Readout, Row, Segmented } from '../../components/controls.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import type { ToolProps } from '../types.ts'
import { optionSection } from '../text/kit.tsx'
import { Status } from './kit.tsx'

const MODE_INFO = {
  format: { name: 'Format YAML', glyph: 'yml', out: 'Formatted', ext: 'yaml', mime: 'application/yaml', placeholder: 'Paste YAML' },
  tojson: { name: 'YAML to JSON', glyph: '→{}', out: 'JSON', ext: 'json', mime: 'application/json', placeholder: 'Paste YAML' },
  fromjson: { name: 'JSON to YAML', glyph: '{}→', out: 'YAML', ext: 'yaml', mime: 'application/yaml', placeholder: 'Paste JSON' },
} as const

/** YAML formatter and YAML ↔ JSON converter. Comments and anchors survive formatting. */
export function YamlTool({ state, onChange }: ToolProps<'yaml'>) {
  const set = <K extends keyof YamlState>(k: K, v: YamlState[K]) => onChange({ ...state, [k]: v })
  const info = MODE_INFO[state.mode]
  const spaces = state.indent === '4' ? 4 : 2
  const result = useMemo(() => {
    if (state.mode === 'tojson') return yamlToJson(state.input, spaces)
    if (state.mode === 'fromjson') return { ...jsonToYaml(state.input, spaces), documents: 1 }
    return { ...formatYaml(state.input, spaces), documents: 0 }
  }, [state.input, state.mode, spaces])
  const empty = !state.input.trim()

  return (
    <TextTool
      toolId="yaml"
      docName={state.name}
      fallbackName={state.mode === 'tojson' ? 'data' : 'config'}
      extension={info.ext}
      mime={info.mime}
      input={state.input}
      onInput={(v) => set('input', v)}
      inputPlaceholder={info.placeholder}
      outputLabel={info.out}
      outputText={result.output}
      error={empty ? null : (result.error ?? null)}
      onUseOutput={() =>
        onChange({ ...state, input: result.output, mode: state.mode === 'tojson' ? 'fromjson' : state.mode === 'fromjson' ? 'tojson' : 'format' })
      }
      left={[
        optionSection({
          id: 'mode',
          title: 'Mode',
          value: state.mode,
          options: YAML_MODES.map((m) => ({ value: m, name: MODE_INFO[m].name, glyph: MODE_INFO[m].glyph })),
          onChange: (v) => set('mode', v),
        }),
      ]}
      right={[
        {
          id: 'options',
          title: 'Options',
          controls: 1,
          content: (
            <Row label="Indent">
              <Segmented
                label="Indent"
                value={state.indent}
                options={YAML_INDENTS.map((i) => ({ value: i, label: i }))}
                onChange={(v) => set('indent', v)}
              />
            </Row>
          ),
        },
        {
          id: 'validation',
          title: 'Validation',
          controls: 0,
          content: (
            <>
              <Readout label="Status" value={<Status empty={empty} ok={!result.error} label={state.mode === 'fromjson' ? 'Valid JSON' : 'Valid YAML'} />} />
              {state.mode === 'tojson' && !result.error && !empty && <Readout label="Documents" value={result.documents} />}
            </>
          ),
        },
      ]}
    />
  )
}

