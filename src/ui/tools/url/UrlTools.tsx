import clsx from 'clsx'
import { useMemo } from 'react'
import { githubKindLabel, parseGithubUrl } from '../../../core/url/github.ts'
import { buildQuery, buildUtmUrl, cleanUrls, parseUrl, queryEntries, queryToObject, readUtm, UTM_FIELDS, type UtmField } from '../../../core/url/url.ts'
import { ARRAY_FORMATS, CLEAN_MODES, QUERY_MODES, type ArrayFormat, type QueryState, type UrlCleanState, type UtmState } from '../../../core/types.ts'
import { Button, Readout, Row, Segmented, TextInput, Toggle } from '../../components/controls.tsx'
import type { PanelSection } from '../../components/SettingsPanel.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import type { ToolProps } from '../types.ts'
import { GroupHeading, rowsText, ValueRows, type ValueRow } from '../net/ValueRows.tsx'
import { optionSection } from '../text/kit.tsx'
import { Field, FormPane, Notes, paneInput } from '../gen/form.tsx'
import { attempt, Help, LineInput } from '../data/kit.tsx'

/** A left-panel list of sample values; clicking one loads it. */
function examplesSection(title: string, items: { name: string; value: string }[], current: string, onPick: (v: string) => void): PanelSection {
  return {
    id: 'examples',
    title,
    controls: 1,
    content: (
      <div className="-mx-2 flex flex-col">
        {items.map((x) => (
          <button
            key={x.value}
            type="button"
            onClick={() => onPick(x.value)}
            title={x.value}
            className={clsx(
              'flex h-8 items-center rounded-float px-2 text-left text-[13px] font-medium',
              current === x.value ? 'bg-sunken text-ink' : 'text-mute hover:bg-sunken/60 hover:text-ink',
            )}
          >
            <span className="min-w-0 flex-1 truncate">{x.name}</span>
          </button>
        ))}
      </div>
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
    <FormPane>
      <Field label="URL" htmlFor="url-input">
        <LineInput label="URL" value={state.input} onChange={(v) => onChange({ ...state, input: v })} placeholder="https://example.com/path?q=1" invalid={!!result.error && !!state.input.trim()} />
      </Field>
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
      outputLabel="Parts"
      outputText={p ? [rowsText(rows), ...(params.length ? ['', rowsText(params)] : [])].join('\n') : ''}
      error={state.input.trim() ? result.error : null}
      output={
        p && (
          <>
            <ValueRows rows={rows} />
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
          </>
        )
      }
      left={[examplesSection('Examples', URL_EXAMPLES, state.input, (v) => onChange({ ...state, input: v }))]}
    />
  )
}

// ---- GitHub URL parser ----

const GITHUB_EXAMPLES = [
  { name: 'File with lines', value: 'https://github.com/vitejs/vite/blob/main/packages/vite/package.json#L10-L24' },
  { name: 'Repository', value: 'https://github.com/facebook/react' },
  { name: 'Directory', value: 'https://github.com/microsoft/TypeScript/tree/main/src/compiler' },
  { name: 'Pull request', value: 'https://github.com/nodejs/node/pull/51234' },
  { name: 'Issue', value: 'https://github.com/sveltejs/svelte/issues/9000' },
  { name: 'Commit', value: 'https://github.com/torvalds/linux/commit/1da177e4c3f41524e886b7f1b8a0c1fc7321cac2' },
  { name: 'SSH clone URL', value: 'git@github.com:rust-lang/rust.git' },
  { name: 'Raw file', value: 'https://raw.githubusercontent.com/denoland/deno/main/README.md' },
  { name: 'Shorthand', value: 'tailwindlabs/tailwindcss' },
]

export function GithubTool({ state, onChange }: ToolProps<'github'>) {
  const result = useMemo(() => attempt(() => parseGithubUrl(state.input)), [state.input])
  const g = result.value
  const rows: ValueRow[] = g
    ? [
        { label: 'Points to', value: githubKindLabel(g.kind), noCopy: true },
        { label: 'Owner', value: g.owner },
        ...(g.repo ? [{ label: 'Repository', value: g.repo }] : []),
        ...(g.repo ? [{ label: 'Full name', value: `${g.owner}/${g.repo}` }] : []),
        ...(g.ref ? [{ label: 'Ref', value: g.ref }] : []),
        ...(g.path ? [{ label: 'Path', value: g.path }] : []),
        ...(g.lines ? [{ label: 'Lines', value: g.lines }] : []),
        ...(g.number !== null ? [{ label: 'Number', value: String(g.number) }] : []),
        ...(g.sha ? [{ label: 'SHA', value: g.sha }] : []),
        ...(g.rest ? [{ label: 'Rest', value: g.rest }] : []),
      ]
    : []
  const links: ValueRow[] = g?.links.map((l) => ({ label: l.label, value: l.url })) ?? []

  const form = (
    <FormPane>
      <Field label="GitHub URL" htmlFor="github-input">
        <LineInput label="GitHub URL" value={state.input} onChange={(v) => onChange({ ...state, input: v })} placeholder="https://github.com/owner/repo" invalid={!!result.error && !!state.input.trim()} />
      </Field>
      <Help>Takes web links, SSH and git clone URLs, raw.githubusercontent.com, api.github.com and owner/repo shorthand.</Help>
    </FormPane>
  )

  return (
    <TextTool
      toolId="github"
      docName={state.name}
      fallbackName="github"
      extension="txt"
      inputView={form}
      inputLabel="GitHub URL"
      outputLabel="Parts"
      outputText={g ? [rowsText(rows), ...(links.length ? ['', rowsText(links)] : [])].join('\n') : ''}
      error={state.input.trim() ? result.error : null}
      output={
        g && (
          <>
            <ValueRows rows={rows} />
            {links.length > 0 && (
              <>
                <GroupHeading>Links</GroupHeading>
                <ValueRows rows={links} />
              </>
            )}
            <Notes items={g.notes} tone="mute" />
          </>
        )
      }
      left={[examplesSection('Examples', GITHUB_EXAMPLES, state.input, (v) => onChange({ ...state, input: v }))]}
    />
  )
}

// ---- URL cleaner ----

const CLEAN_INFO = {
  tracking: { name: 'Tracking parameters', glyph: 'utm', hint: 'utm_*, fbclid, gclid and more' },
  utm: { name: 'UTM only', glyph: 'u_', hint: 'utm_* and nothing else' },
  all: { name: 'Whole query string', glyph: '?', hint: 'everything after ?' },
} as const

export function UrlCleanTool({ state, onChange }: ToolProps<'urlclean'>) {
  const set = <K extends keyof UrlCleanState>(k: K, v: UrlCleanState[K]) => onChange({ ...state, [k]: v })
  const results = useMemo(
    () => cleanUrls(state.input, { mode: state.mode, removeHash: state.removeHash, extra: state.extra }),
    [state.input, state.mode, state.removeHash, state.extra],
  )
  const urls = results.filter((r) => r.input)
  const changed = urls.filter((r) => r.removed.length).length
  const bad = urls.filter((r) => r.error).length
  const output = results.map((r) => r.output).join('\n')
  const removed = [...new Set(urls.flatMap((r) => r.removed))]

  return (
    <TextTool
      toolId="urlclean"
      docName={state.name}
      fallbackName="clean-urls"
      extension="txt"
      input={state.input}
      onInput={(v) => set('input', v)}
      inputLabel="URLs"
      inputPlaceholder={'One URL per line\nhttps://example.com/?utm_source=x&id=7'}
      outputLabel="Clean"
      outputMeta={urls.length ? `${changed} of ${urls.length} changed` : undefined}
      outputText={output}
      onUseOutput={() => set('input', output)}
      left={[
        optionSection({
          id: 'mode',
          title: 'Remove',
          value: state.mode,
          options: CLEAN_MODES.map((m) => ({ value: m, ...CLEAN_INFO[m] })),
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
              <Toggle label="Remove #fragment" checked={state.removeHash} onChange={(v) => set('removeHash', v)} />
              <Row label="Also remove" htmlFor="urlclean-extra">
                <TextInput id="urlclean-extra" value={state.extra} onChange={(v) => set('extra', v)} placeholder="ref, source" mono />
              </Row>
              <Help>Extra parameter names, separated by commas or spaces. Matching ignores case.</Help>
            </>
          ),
        },
        {
          id: 'removed',
          title: 'Removed',
          controls: 0,
          content: (
            <>
              <Readout label="URLs" value={urls.length} />
              <Readout label="Changed" value={changed} />
              {bad > 0 && <Readout label="Not URLs" value={<span className="text-del-ink">{bad}</span>} />}
              {removed.length > 0 && <p className="m-0 font-mono text-[12px] leading-relaxed [overflow-wrap:anywhere] text-mute">{removed.join(', ')}</p>}
            </>
          ),
        },
      ]}
    />
  )
}

// ---- UTM builder ----

const UTM_LABEL: Record<UtmField, { label: string; placeholder: string; note?: string }> = {
  source: { label: 'Source', placeholder: 'newsletter, google, twitter', note: 'utm_source' },
  medium: { label: 'Medium', placeholder: 'email, cpc, social', note: 'utm_medium' },
  campaign: { label: 'Campaign', placeholder: 'spring-launch', note: 'utm_campaign' },
  term: { label: 'Term', placeholder: 'paid keyword', note: 'utm_term, optional' },
  content: { label: 'Content', placeholder: 'header-cta', note: 'utm_content, optional' },
  id: { label: 'Campaign ID', placeholder: 'abc.123', note: 'utm_id, optional' },
}

const UTM_PRESETS: { name: string; source: string; medium: string }[] = [
  { name: 'Email newsletter', source: 'newsletter', medium: 'email' },
  { name: 'Google Ads', source: 'google', medium: 'cpc' },
  { name: 'Facebook ad', source: 'facebook', medium: 'paid-social' },
  { name: 'LinkedIn post', source: 'linkedin', medium: 'social' },
  { name: 'X post', source: 'x', medium: 'social' },
  { name: 'QR code', source: 'qr', medium: 'print' },
  { name: 'Partner site', source: 'partner', medium: 'referral' },
]

export function UtmTool({ state, onChange }: ToolProps<'utm'>) {
  const set = <K extends keyof UtmState>(k: K, v: UtmState[K]) => onChange({ ...state, [k]: v })
  const result = useMemo(
    () => attempt(() => buildUtmUrl(state.url, state, state.lowercase)),
    [state],
  )
  const r = result.value
  const existing = useMemo(() => attempt(() => readUtm(state.url)).value ?? {}, [state.url])
  const hasExisting = Object.keys(existing).length > 0

  const form = (
    <FormPane>
      <Field label="Page URL" htmlFor="utm-url">
        <input id="utm-url" value={state.url} onChange={(e) => set('url', e.target.value)} placeholder="https://example.com/page" spellCheck={false} autoComplete="off" className={`${paneInput} font-mono`} />
      </Field>
      {UTM_FIELDS.map((f) => (
        <Field key={f} label={UTM_LABEL[f].label} htmlFor={`utm-${f}`} note={UTM_LABEL[f].note}>
          <input
            id={`utm-${f}`}
            value={state[f]}
            onChange={(e) => set(f, e.target.value)}
            placeholder={UTM_LABEL[f].placeholder}
            spellCheck={false}
            autoComplete="off"
            className={`${paneInput} font-mono`}
          />
        </Field>
      ))}
    </FormPane>
  )

  return (
    <TextTool
      toolId="utm"
      docName={state.name}
      fallbackName="utm-link"
      extension="txt"
      inputView={form}
      inputLabel="Campaign"
      outputLabel="Tagged URL"
      outputText={r?.url ?? ''}
      error={state.url.trim() ? result.error : null}
      output={
        r && (
          <>
            <ValueRows
              rows={[
                { label: 'URL', value: r.url },
                ...UTM_FIELDS.filter((f) => state[f].trim()).map((f) => ({
                  label: `utm_${f}`,
                  value: state.lowercase ? state[f].trim().toLowerCase() : state[f].trim(),
                })),
              ]}
            />
            <Notes items={r.warnings} />
          </>
        )
      }
      left={[
        {
          id: 'presets',
          title: 'Source and medium',
          controls: 1,
          content: (
            <div className="-mx-2 flex flex-col">
              {UTM_PRESETS.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => onChange({ ...state, source: p.source, medium: p.medium })}
                  className={clsx(
                    'flex h-8 items-center gap-3 rounded-float px-2 text-left text-[13px] font-medium',
                    state.source === p.source && state.medium === p.medium ? 'bg-sunken text-ink' : 'text-mute hover:bg-sunken/60 hover:text-ink',
                  )}
                >
                  <span className="min-w-0 flex-1 truncate">{p.name}</span>
                  <span className="shrink-0 font-mono text-[12px]">
                    {p.source} / {p.medium}
                  </span>
                </button>
              ))}
            </div>
          ),
        },
      ]}
      right={[
        {
          id: 'options',
          title: 'Options',
          controls: 2,
          content: (
            <>
              <Toggle label="Lowercase values" checked={state.lowercase} onChange={(v) => set('lowercase', v)} />
              <Help>Analytics tools count "Email" and "email" as two mediums, so lowercase keeps reports tidy.</Help>
              <Button
                disabled={!hasExisting}
                onClick={() => onChange({ ...state, ...Object.fromEntries(UTM_FIELDS.map((f) => [f, existing[f] ?? ''])) })}
              >
                Load UTM values from the URL
              </Button>
              <Help>{hasExisting ? 'The page URL already has utm_* parameters. Building replaces them.' : 'Paste a tagged URL above to edit its values.'}</Help>
            </>
          ),
        },
      ]}
    />
  )
}

// ---- Query string ----

const QUERY_INFO = {
  parse: { name: 'Parse to JSON', glyph: '?→{}' },
  build: { name: 'Build from JSON', glyph: '{}→?' },
} as const

const ARRAY_INFO: Record<ArrayFormat, string> = {
  repeat: 'a=1&a=2',
  brackets: 'a[]=1&a[]=2',
  index: 'a[0]=1&a[1]=2',
  comma: 'a=1,2',
}

export function QueryTool({ state, onChange }: ToolProps<'query'>) {
  const set = <K extends keyof QueryState>(k: K, v: QueryState[K]) => onChange({ ...state, [k]: v })
  const parse = state.mode === 'parse'
  const result = useMemo(
    () =>
      attempt(() => {
        if (parse) {
          const entries = queryEntries(state.input)
          return { text: JSON.stringify(queryToObject(entries, state.typed), null, 2), entries }
        }
        let value: unknown
        try {
          value = JSON.parse(state.input)
        } catch (err) {
          throw new Error(`Invalid JSON: ${err instanceof Error ? err.message : String(err)}`)
        }
        const q = buildQuery(value, { arrayFormat: state.arrayFormat, plusSpaces: state.plusSpaces, sort: state.sort, skipEmpty: state.skipEmpty })
        return { text: q, entries: queryEntries(q) }
      }),
    [parse, state.input, state.typed, state.arrayFormat, state.plusSpaces, state.sort, state.skipEmpty],
  )
  const r = result.value
  const count = r?.entries.length ?? 0

  return (
    <TextTool
      toolId="query"
      docName={state.name}
      fallbackName={parse ? 'query' : 'query-string'}
      extension={parse ? 'json' : 'txt'}
      mime={parse ? 'application/json' : 'text/plain'}
      input={state.input}
      onInput={(v) => set('input', v)}
      inputLabel={parse ? 'URL or query string' : 'JSON'}
      inputPlaceholder={parse ? 'https://example.com/?q=etch&page=2' : '{"q": "etch", "page": 2}'}
      wrapInput={parse}
      outputLabel={parse ? 'JSON' : 'Query string'}
      outputMeta={r ? `${count} ${count === 1 ? 'parameter' : 'parameters'}` : undefined}
      outputText={r?.text ?? ''}
      error={state.input.trim() ? result.error : null}
      onUseOutput={() => r && onChange({ ...state, input: r.text, mode: parse ? 'build' : 'parse' })}
      left={[
        optionSection({
          id: 'mode',
          title: 'Mode',
          value: state.mode,
          options: QUERY_MODES.map((m) => ({ value: m, ...QUERY_INFO[m] })),
          onChange: (v) => set('mode', v),
        }),
      ]}
      right={[
        parse
          ? {
              id: 'options',
              title: 'Options',
              controls: 1,
              content: (
                <>
                  <Toggle label="Typed values" checked={state.typed} onChange={(v) => set('typed', v)} />
                  <Help>Reads 2 as a number, true and false as booleans and null as null. Off keeps every value a string. a[b]=1 nests and a[]=1 or a repeated key makes an array.</Help>
                </>
              ),
            }
          : {
              id: 'options',
              title: 'Options',
              controls: 4,
              content: (
                <>
                  <Row label="Arrays">
                    <Segmented
                      label="Arrays"
                      value={state.arrayFormat}
                      options={ARRAY_FORMATS.map((f) => ({ value: f, label: f === 'repeat' ? 'Repeat' : f === 'brackets' ? '[]' : f === 'index' ? '[0]' : 'Comma' }))}
                      onChange={(v) => set('arrayFormat', v)}
                    />
                  </Row>
                  <p className="m-0 font-mono text-[12px] text-mute">{ARRAY_INFO[state.arrayFormat]}</p>
                  <Toggle label="Spaces as +" checked={state.plusSpaces} onChange={(v) => set('plusSpaces', v)} />
                  <Toggle label="Sort keys" checked={state.sort} onChange={(v) => set('sort', v)} />
                  <Toggle label="Skip empty values" checked={state.skipEmpty} onChange={(v) => set('skipEmpty', v)} />
                </>
              ),
            },
      ]}
    />
  )
}
