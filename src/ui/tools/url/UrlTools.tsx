import { useMemo } from 'react'
import { parseUrl } from '../../../core/url/url.ts'
import { SwatchList } from '../../components/controls.tsx'
import type { PanelSection } from '../../components/SettingsPanel.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import type { ToolProps } from '../types.ts'
import { GroupHeading, rowsText, ValueRows, type ValueRow } from '../net/ValueRows.tsx'
import { FormPane } from '../gen/form.tsx'
import { attempt, Help, LineInput } from '../data/kit.tsx'

/** A left-panel list of sample values; clicking one loads it. */
function examplesSection(title: string, items: { name: string; value: string }[], current: string, onPick: (v: string) => void): PanelSection {
  return {
    id: 'examples',
    title,
    controls: 1,
    content: (
      <SwatchList
        actions
        swatches={false}
        label={title}
        value={current}
        onChange={onPick}
        options={items.map((x) => ({ value: x.value, name: x.name, title: x.value }))}
      />
    ),
  }
}

// ---- URL parser ----

const URL_EXAMPLES = [
  { name: 'Unicode host, port, query', value: 'https://user@例え.jp:8443/docs/getting%20started?lang=en&tab=api&tab=cli#install' },
  { name: 'Credentials', value: 'ftp://admin:s3cret@files.example.org/pub/release.tar.gz' },
  { name: 'Localhost', value: 'http://localhost:5173/tools/url?debug=1' },
  { name: 'IPv6 host', value: 'http://[2001:db8::1]:8080/status' },
  { name: 'No scheme', value: 'example.com/path/to/page?ref=home' },
]

export function UrlTool({ state, onChange }: ToolProps<'url'>) {
  const result = useMemo(() => attempt(() => parseUrl(state.input)), [state.input])
  const p = result.value
  const rows: ValueRow[] = p
    ? [
        { label: 'Full URL', value: p.href },
        { label: 'Scheme', value: p.protocol.replace(/:$/, '') },
        ...(p.username ? [{ label: 'Username', value: p.username }] : []),
        ...(p.password ? [{ label: 'Password', value: p.password }] : []),
        { label: 'Host', value: p.hostname, hint: p.unicodeHost ? p.unicodeHost : undefined },
        { label: 'Port', value: p.effectivePort || 'none', noCopy: !p.effectivePort, hint: p.port ? undefined : p.effectivePort ? 'default' : undefined },
        { label: 'Origin', value: p.origin },
        { label: 'Path', value: p.pathname },
        ...(p.search ? [{ label: 'Query', value: p.search }] : []),
        ...(p.hash ? [{ label: 'Fragment', value: p.hash }] : []),
        ...(p.tld ? [{ label: 'TLD', value: p.tld }] : []),
      ]
    : []
  const params: ValueRow[] = p?.params.map((x, i) => ({ label: x.key || `(empty ${i + 1})`, value: x.value })) ?? []
  // Repeated keys need unique React keys in ValueRows; suffix the duplicates.
  const seen = new Map<string, number>()
  for (const r of params) {
    const n = (seen.get(r.label) ?? 0) + 1
    seen.set(r.label, n)
    if (n > 1) r.label = `${r.label} (${n})`
  }

  const form = (
    <FormPane className="pt-1 pb-5">
        <LineInput wide label="URL" value={state.input} onChange={(v) => onChange({ ...state, input: v })} placeholder="https://example.com/path?q=1" invalid={!!result.error && !!state.input.trim()} />
      <Help>A URL without a scheme is read as https. Percent-encoded path segments and parameters are shown decoded.</Help>
    </FormPane>
  )

  return (
    <TextTool
      toolId="url"
      docName={state.name}
      fallbackName="url"
      extension="txt"
      inputView={form}
      inputLabel="URL"
      stacked
      outputLabel="Parts"
      outputMeta={null}
      outputText={p ? [rowsText(rows), ...(params.length ? ['', rowsText(params)] : [])].join('\n') : ''}
      error={state.input.trim() ? result.error : null}
      output={
        p && (
          <div className="@container">
          <div className="grid items-start gap-4 @3xl:grid-cols-2">
            <ValueRows rows={rows} />
            <div>
            {p.segments.length > 0 && (
              <>
                <GroupHeading>Path segments</GroupHeading>
                <ValueRows rows={p.segments.map((s, i) => ({ label: String(i + 1), value: s }))} />
              </>
            )}
            {params.length > 0 && (
              <>
                <GroupHeading>Query parameters</GroupHeading>
                <ValueRows rows={params} />
              </>
            )}
            </div>
          </div>
          </div>
        )
      }
      left={[examplesSection('Examples', URL_EXAMPLES, state.input, (v) => onChange({ ...state, input: v }))]}
    />
  )
}
