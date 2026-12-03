import { AnimatePresence, motion } from 'motion/react'
import { useMemo, useState } from 'react'
import { formatMock, MOCK_ARG_HINT, MOCK_TYPE_NAMES, MOCK_TYPES, mockRows, type MockField } from '../../../core/gen/mock.ts'
import { MOCK_FORMATS, type MockState } from '../../../core/types.ts'
import { Button, IconButton, Row, Segmented, Select, Slider, SwatchList, TextInput } from '../../components/controls.tsx'
import { PlusIcon, TrashIcon } from '../../components/icons.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import { ENTER, EXIT } from '../../motion.ts'
import type { ToolProps } from '../types.ts'
import { Glyph } from '../text/kit.tsx'
import { FormPane, paneInput } from './form.tsx'

const f = (name: string, type: MockField['type'], arg?: string): MockField => ({ name, type, ...(arg ? { arg } : {}) })

const PRESETS: { id: string; name: string; table: string; fields: MockField[] }[] = [
  {
    id: 'users',
    name: 'Users',
    table: 'users',
    fields: [f('id', 'id'), f('name', 'fullName'), f('email', 'email'), f('company', 'company'), f('signed_up', 'date'), f('plan', 'oneOf', 'free,pro,team')],
  },
  {
    id: 'products',
    name: 'Products',
    table: 'products',
    fields: [f('id', 'uuid'), f('name', 'product'), f('price', 'price', '5-500'), f('stock', 'integer', '0-250'), f('color', 'color'), f('active', 'boolean')],
  },
  {
    id: 'orders',
    name: 'Orders',
    table: 'orders',
    fields: [f('id', 'id'), f('customer', 'fullName'), f('total', 'price', '10-900'), f('status', 'oneOf', 'pending,paid,shipped,refunded'), f('created_at', 'datetime')],
  },
  {
    id: 'posts',
    name: 'Blog posts',
    table: 'posts',
    fields: [f('id', 'id'), f('title', 'sentence'), f('author', 'fullName'), f('body', 'paragraph'), f('published', 'date'), f('views', 'integer', '0-50000')],
  },
  {
    id: 'contacts',
    name: 'Contacts',
    table: 'contacts',
    fields: [f('first_name', 'firstName'), f('last_name', 'lastName'), f('phone', 'phone'), f('street', 'street'), f('city', 'city'), f('zip', 'zip'), f('country', 'country')],
  },
  {
    id: 'logs',
    name: 'Access logs',
    table: 'access_logs',
    fields: [f('at', 'datetime'), f('ip', 'ipv4'), f('method', 'oneOf', 'GET,POST,PUT,DELETE'), f('status', 'oneOf', '200,201,301,404,500'), f('ms', 'integer', '3-900')],
  },
]

const FORMAT_LABEL = { json: 'JSON', csv: 'CSV', sql: 'SQL' } as const
const MIME = { json: 'application/json', csv: 'text/csv', sql: 'application/sql' } as const

/** Fake rows from a list of named, typed fields, as JSON, CSV or SQL inserts. */
export function MockTool({ state, onChange }: ToolProps<'mock'>) {
  const set = <K extends keyof MockState>(k: K, v: MockState[K]) => onChange({ ...state, [k]: v })
  const setField = (i: number, patch: Partial<MockField>) => set('fields', state.fields.map((x, j) => (j === i ? { ...x, ...patch } : x)))
  const output = useMemo(() => formatMock(mockRows(state.fields, state.count, state.seed), state.format, { table: state.table }), [state.fields, state.count, state.seed, state.format, state.table])
  // Stable keys for the rows so a removed row (not the last one) is the one that folds away.
  const [keys, setKeys] = useState(() => ({ next: state.fields.length, ids: state.fields.map((_, i) => i) }))
  let ids = keys.ids
  if (ids.length !== state.fields.length) {
    // The fields were replaced (a preset or a restored link): new keys for all.
    ids = state.fields.map((_, i) => keys.next + i)
    setKeys({ next: keys.next + ids.length, ids })
  }
  const remove = (i: number) => {
    setKeys({ ...keys, ids: ids.filter((_, j) => j !== i) })
    set('fields', state.fields.filter((_, j) => j !== i))
  }
  const add = () => {
    setKeys({ next: keys.next + 1, ids: [...ids, keys.next] })
    set('fields', [...state.fields, { name: `field_${state.fields.length + 1}`, type: 'word' }])
  }
  const preset = PRESETS.find((p) => JSON.stringify(p.fields) === JSON.stringify(state.fields))?.id ?? ''

  const editor = (
    <FormPane className="gap-2">
      <AnimatePresence initial={false}>
        {state.fields.map((field, i) => (
          <motion.div
            key={ids[i]}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto', transition: ENTER }}
            exit={{ opacity: 0, height: 0, transition: EXIT }}
            className="shrink-0"
          >
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_36px] items-center gap-2">
              <input
                aria-label={`Field ${i + 1} name`}
                value={field.name}
                onChange={(e) => setField(i, { name: e.target.value })}
                placeholder={field.type}
                spellCheck={false}
                className={`${paneInput} font-mono`}
              />
              <Select
                value={field.type}
                options={MOCK_TYPES}
                labels={MOCK_TYPE_NAMES}
                onChange={(type) => setField(i, { type, arg: undefined })}
              />
              <IconButton label={`Remove ${field.name || 'field'}`} onClick={() => remove(i)}>
                <TrashIcon />
              </IconButton>
            </div>
            {MOCK_ARG_HINT[field.type] && (
              <input
                aria-label={`Field ${i + 1} ${field.type === 'oneOf' ? 'choices' : 'range'}`}
                value={field.arg ?? ''}
                onChange={(e) => setField(i, { arg: e.target.value })}
                placeholder={field.type === 'oneOf' ? `Choices, comma-separated: ${MOCK_ARG_HINT.oneOf}` : `Range: ${MOCK_ARG_HINT[field.type]}`}
                spellCheck={false}
                className={`${paneInput} mt-2 font-mono`}
              />
            )}
          </motion.div>
        ))}
      </AnimatePresence>
      <Button
        className="mt-2 self-start"
        disabled={state.fields.length >= 50}
        onClick={add}
      >
        <PlusIcon />
        Add field
      </Button>
    </FormPane>
  )

  return (
    <TextTool
      toolId="mock"
      docName={state.name}
      fallbackName={state.table || 'mock-data'}
      extension={state.format}
      mime={MIME[state.format]}
      inputView={editor}
      inputLabel="Fields"
      inputMeta={`${state.fields.length} ${state.fields.length === 1 ? 'field' : 'fields'}`}
      outputLabel={FORMAT_LABEL[state.format]}
      outputMeta={`${state.count} ${state.count === 1 ? 'row' : 'rows'}`}
      outputText={output}
      left={[
        {
          id: 'presets',
          title: 'Presets',
          controls: 1,
          content: (
            <SwatchList
              label="Presets"
              value={preset}
              onChange={(id) => {
                const p = PRESETS.find((x) => x.id === id)!
                onChange({ ...state, fields: p.fields, table: p.table })
              }}
              options={PRESETS.map((p) => ({ value: p.id, name: p.name, swatch: <Glyph text={String(p.fields.length)} /> }))}
            />
          ),
        },
      ]}
      right={[
        {
          id: 'output',
          title: 'Output',
          controls: 3,
          content: (
            <>
              <Row label="Format">
                <Segmented label="Format" value={state.format} options={MOCK_FORMATS.map((v) => ({ value: v, label: FORMAT_LABEL[v] }))} onChange={(v) => set('format', v)} />
              </Row>
              {state.format === 'sql' && (
                <Row label="Table" htmlFor="mock-table">
                  <TextInput id="mock-table" value={state.table} onChange={(v) => set('table', v)} placeholder="items" mono />
                </Row>
              )}
              <Slider id="mock-count" label="Rows" value={state.count} min={1} max={500} step={1} onChange={(v) => set('count', v)} />
              <Button onClick={() => set('seed', (state.seed + 1) % 2 ** 31)}>Generate again</Button>
              <p className="m-0 text-[12px] text-mute">The same fields and seed ({state.seed}) always give the same rows, so a shared link shows this data.</p>
            </>
          ),
        },
      ]}
    />
  )
}
