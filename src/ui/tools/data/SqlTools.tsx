import { useMemo } from 'react'
import { buildInClause } from '../../../core/data/sql-in.ts'
import { tableFromCsv, tableFromJson, tableToInserts } from '../../../core/data/sql-insert.ts'
import { IN_QUOTES, SQL_DIALECTS, SQL_SOURCES, type SqlInState, type SqlInsertState } from '../../../core/types.ts'
import { NumberInput, Row, TextInput, Toggle } from '../../components/controls.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import type { ToolProps } from '../types.ts'
import { optionSection } from '../text/kit.tsx'
import { attempt } from './kit.tsx'

const DIALECT_INFO = {
  postgres: { name: 'PostgreSQL', glyph: 'pg' },
  mysql: { name: 'MySQL / MariaDB', glyph: 'my' },
  sqlite: { name: 'SQLite', glyph: 'lite' },
  sqlserver: { name: 'SQL Server', glyph: 'ms' },
} as const

/** INSERT statements from a JSON array or a CSV file, for each SQL dialect. */
export function SqlInsertTool({ state, onChange }: ToolProps<'sqlinsert'>) {
  const set = <K extends keyof SqlInsertState>(k: K, v: SqlInsertState[K]) => onChange({ ...state, [k]: v })
  const csv = state.source === 'csv'
  const result = useMemo(
    () =>
      attempt(() => {
        const table = csv ? tableFromCsv(state.input, state.detectTypes) : tableFromJson(state.input)
        return { sql: tableToInserts(table, state), rows: table.rows.length, columns: table.columns.length }
      }),
    [state, csv],
  )
  const r = result.value

  return (
    <TextTool
      toolId="sqlinsert"
      docName={state.name}
      fallbackName={state.table || 'insert'}
      extension="sql"
      mime="application/sql"
      input={state.input}
      onInput={(v) => set('input', v)}
      inputLabel={csv ? 'CSV' : 'JSON'}
      inputPlaceholder={csv ? 'Paste CSV with a header row' : 'Paste an array of objects'}
      outputLabel="SQL"
      outputText={r?.sql ?? ''}
      outputMeta={r ? `${r.rows.toLocaleString()} ${r.rows === 1 ? 'row' : 'rows'} · ${r.columns} ${r.columns === 1 ? 'column' : 'columns'}` : undefined}
      error={state.input.trim() ? result.error : null}
      left={[
        optionSection({
          id: 'source',
          title: 'From',
          value: state.source,
          options: SQL_SOURCES.map((s) => ({ value: s, name: s === 'json' ? 'JSON array' : 'CSV with header', glyph: s === 'json' ? '[{}]' : 'a,b' })),
          onChange: (v) => set('source', v),
        }),
        optionSection({
          id: 'dialect',
          title: 'Dialect',
          value: state.dialect,
          options: SQL_DIALECTS.map((d) => ({ value: d, ...DIALECT_INFO[d] })),
          onChange: (v) => set('dialect', v),
        }),
      ]}
      right={[
        {
          id: 'options',
          title: 'Options',
          controls: 4,
          content: (
            <>
              <Row label="Table" htmlFor="sql-table">
                <TextInput id="sql-table" value={state.table} onChange={(v) => set('table', v)} placeholder="items" mono />
              </Row>
              <Row label="Rows per insert" htmlFor="sql-batch">
                <NumberInput id="sql-batch" value={state.batch} onChange={(v) => set('batch', Math.round(v))} min={0} max={10000} />
              </Row>
              <p className="m-0 text-[12px] text-mute">0 puts every row in one statement (SQL Server stops at 1,000).</p>
              <Toggle label="Add CREATE TABLE" checked={state.createTable} onChange={(v) => set('createTable', v)} />
              {csv && <Toggle label="Detect numbers and booleans" checked={state.detectTypes} onChange={(v) => set('detectTypes', v)} />}
            </>
          ),
        },
      ]}
    />
  )
}

const QUOTE_INFO = {
  auto: { name: 'Auto', glyph: "'?'", hint: 'numbers bare' },
  always: { name: 'Always quote', glyph: "'a'" },
  never: { name: 'Never quote', glyph: 'a' },
} as const

/** A SQL IN (...) list from pasted values, one per line or comma separated. */
export function SqlInTool({ state, onChange }: ToolProps<'sqlin'>) {
  const set = <K extends keyof SqlInState>(k: K, v: SqlInState[K]) => onChange({ ...state, [k]: v })
  const result = useMemo(() => buildInClause(state.input, state), [state])
  return (
    <TextTool
      toolId="sqlin"
      docName={state.name}
      fallbackName="in-clause"
      extension="sql"
      mime="application/sql"
      input={state.input}
      onInput={(v) => set('input', v)}
      inputLabel="Values"
      inputPlaceholder={'One value per line,\nor separated by commas'}
      outputLabel="IN clause"
      outputText={result.sql}
      outputMeta={
        result.count
          ? `${result.count.toLocaleString()} ${result.count === 1 ? 'value' : 'values'}${state.dedupe && result.duplicates ? ` · ${result.duplicates} duplicate${result.duplicates === 1 ? '' : 's'} removed` : ''}`
          : undefined
      }
      left={[
        optionSection({
          id: 'quote',
          title: 'Quoting',
          value: state.quote,
          options: IN_QUOTES.map((q) => ({ value: q, ...QUOTE_INFO[q] })),
          onChange: (v) => set('quote', v),
        }),
      ]}
      right={[
        {
          id: 'options',
          title: 'Options',
          controls: 5,
          content: (
            <>
              <Row label="Column" htmlFor="in-column">
                <TextInput id="in-column" value={state.column} onChange={(v) => set('column', v)} placeholder="optional" mono />
              </Row>
              <Toggle label="NOT IN" checked={state.negate} onChange={(v) => set('negate', v)} />
              <Toggle label="Remove duplicates" checked={state.dedupe} onChange={(v) => set('dedupe', v)} />
              <Toggle label="One value per line" checked={state.multiline} onChange={(v) => set('multiline', v)} />
              <Row label="Split every" htmlFor="in-chunk">
                <NumberInput id="in-chunk" value={state.chunk} onChange={(v) => set('chunk', Math.round(v))} min={0} max={100000} unit="values" />
              </Row>
              <p className="m-0 text-[12px] text-mute">Oracle allows 1,000 values per IN list. 0 keeps one list.</p>
            </>
          ),
        },
      ]}
    />
  )
}
