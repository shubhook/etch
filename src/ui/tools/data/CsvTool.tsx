import { useMemo } from 'react'
import { toCsv } from '../../../core/data/csv.ts'
import { csvToJson, jsonToCsv } from '../../../core/data/csv-json.ts'
import { CSV_DELIMITER_IDS, type CsvState } from '../../../core/types.ts'
import { Row, Toggle } from '../../components/controls.tsx'
import { Select } from '../../components/Select.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import { optionSection } from '../text/kit.tsx'
import type { ToolProps } from '../types.ts'
import { attempt } from './kit.tsx'

const DELIMITERS = { auto: undefined, comma: ',', semicolon: ';', tab: '\t', pipe: '|' } as const
const DELIMITER_NAME = { auto: 'Detect', comma: 'Comma', semicolon: 'Semicolon', tab: 'Tab', pipe: 'Pipe' } as const

/** CSV to JSON and back. The first CSV row names the columns. */
export function CsvTool({ state, onChange }: ToolProps<'csv'>) {
  const set = <K extends keyof CsvState>(k: K, v: CsvState[K]) => onChange({ ...state, [k]: v })
  const toJson = state.mode === 'tojson'
  const delimiter = DELIMITERS[state.delimiter]
  const result = useMemo(
    () =>
      attempt(() => {
        if (!state.input.trim()) return { text: '', rows: 0, columns: 0 }
        if (toJson) {
          const { columns, records } = csvToJson(state.input, delimiter, state.types)
          return { text: JSON.stringify(records, null, 2), rows: records.length, columns: columns.length }
        }
        const { columns, rows } = jsonToCsv(state.input)
        return { text: toCsv([columns, ...rows], delimiter), rows: rows.length, columns: columns.length }
      }),
    [state.input, toJson, delimiter, state.types],
  )
  const out = result.value

  return (
    <TextTool
      toolId="csv"
      bar
      docName={state.name}
      fallbackName="data"
      extension={toJson ? 'json' : state.delimiter === 'tab' ? 'tsv' : 'csv'}
      mime={toJson ? 'application/json' : 'text/csv'}
      input={state.input}
      onInput={(v) => set('input', v)}
      onDropFile={(f) => void f.text().then((v) => set('input', v))}
      inputLabel={toJson ? 'CSV' : 'JSON'}
      inputPlaceholder={toJson ? 'Paste CSV or drop a file' : 'Paste an array of objects'}
      outputLabel={toJson ? 'JSON' : 'CSV'}
      outputText={out?.text ?? ''}
      outputMeta={out?.text ? `${out.rows.toLocaleString()} ${out.rows === 1 ? 'row' : 'rows'} · ${out.columns} columns` : undefined}
      language={toJson ? 'json' : undefined}
      error={result.error}
      onUseOutput={() => onChange({ ...state, input: out?.text ?? '', mode: toJson ? 'tocsv' : 'tojson' })}
      left={[
        optionSection({
          id: 'mode',
          title: 'Convert',
          value: state.mode,
          options: [
            { value: 'tojson', name: 'CSV to JSON' },
            { value: 'tocsv', name: 'JSON to CSV' },
          ],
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
              <Row label="Separator" htmlFor="csv-delimiter">
                <Select id="csv-delimiter" value={state.delimiter} options={CSV_DELIMITER_IDS} labels={toJson ? DELIMITER_NAME : { ...DELIMITER_NAME, auto: 'Comma (default)' }} onChange={(v) => set('delimiter', v)} />
              </Row>
              {toJson && <Toggle label="Detect types" checked={state.types} onChange={(v) => set('types', v)} />}
            </>
          ),
        },
      ]}
    />
  )
}
