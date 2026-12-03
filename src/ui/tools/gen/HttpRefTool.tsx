import { useMemo } from 'react'
import { groupEntries, REFERENCES, searchReference, type RefEntry } from '../../../core/ref/http.ts'
import { HTTP_REFS, type HttpRefState } from '../../../core/types.ts'
import { TextTool } from '../../components/TextTool.tsx'
import type { ToolProps } from '../types.ts'
import { optionSection } from '../text/kit.tsx'
import { CopyButton } from '../crypto/CopyButton.tsx'
import { GroupHeading } from '../net/ValueRows.tsx'
import { paneInput } from './form.tsx'

const REF_INFO = {
  status: { name: 'Status codes', glyph: '404', placeholder: 'Search: 429, redirect, teapot', noun: 'code' },
  headers: { name: 'Headers', glyph: 'H:', placeholder: 'Search: cors, cache, cookie', noun: 'header' },
  mime: { name: 'MIME types', glyph: 'MIME', placeholder: 'Search: .webp, pdf, font', noun: 'type' },
} as const

function lineOf(ref: HttpRefState['ref'], e: RefEntry): string {
  if (ref === 'status') return `${e.key} ${e.title}: ${e.detail}`
  if (ref === 'headers') return `${e.key}: ${e.detail} Example: ${e.title}`
  return `${e.key}  ${e.detail}  ${e.title}`
}

/** Searchable HTTP status codes, headers and MIME types. */
export function HttpRefTool({ state, onChange }: ToolProps<'httpref'>) {
  const info = REF_INFO[state.ref]
  const entries = useMemo(() => searchReference(REFERENCES[state.ref], state.query), [state.ref, state.query])
  const groups = groupEntries(entries)

  return (
    <TextTool
      toolId="httpref"
      docName={state.name}
      fallbackName={`http-${state.ref}`}
      extension="txt"
      outputLabel={info.name}
      outputMeta={`${entries.length} ${info.noun}${entries.length === 1 ? '' : 's'}`}
      outputText={entries.map((e) => lineOf(state.ref, e)).join('\n')}
      output={
        <div className="flex flex-col">
          <div className="sticky top-0 z-10 border-b border-line bg-panel p-3">
            <input
              type="search"
              aria-label={`Search ${info.name.toLowerCase()}`}
              value={state.query}
              onChange={(e) => onChange({ ...state, query: e.target.value })}
              placeholder={info.placeholder}
              className={paneInput.replace('bg-panel', 'bg-sunken')}
            />
          </div>
          {groups.length === 0 && <p className="m-0 px-4 py-6 text-[13px] text-mute">Nothing matches "{state.query}".</p>}
          {groups.map(([group, items]) => (
            <section key={group} aria-label={group}>
              <GroupHeading>{group}</GroupHeading>
              {items.map((e) => (
                <Entry key={e.key} entry={e} ref_={state.ref} />
              ))}
            </section>
          ))}
        </div>
      }
      left={[
        optionSection({
          id: 'ref',
          title: 'Reference',
          value: state.ref,
          options: HTTP_REFS.map((r) => ({ value: r, name: REF_INFO[r].name, glyph: REF_INFO[r].glyph })),
          onChange: (v) => onChange({ ...state, ref: v, query: '' }),
        }),
      ]}
    />
  )
}

function Entry({ entry: e, ref_ }: { entry: RefEntry; ref_: HttpRefState['ref'] }) {
  return (
    <div className="flex items-start gap-3 border-b border-line py-2 pr-1 pl-4 last:border-b-0">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <code className="font-mono text-[13px] font-semibold [overflow-wrap:anywhere]">{e.key}</code>
          {ref_ === 'status' && <span className="text-[13px] font-medium">{e.title}</span>}
          {ref_ === 'mime' && <span className="text-[13px]">{e.title}</span>}
        </div>
        <p className="m-0 text-[13px] text-mute">{ref_ === 'mime' ? <span className="font-mono">{e.detail}</span> : e.detail}</p>
        {ref_ === 'headers' && <code className="font-mono text-[12px] [overflow-wrap:anywhere] text-ink/80">{e.title}</code>}
      </div>
      <CopyButton text={ref_ === 'headers' ? e.title : e.key} what={e.key} />
    </div>
  )
}
