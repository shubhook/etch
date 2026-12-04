import clsx from 'clsx'
import { useEffect, useMemo, useRef, useState } from 'react'
import { CREDENTIALS, droppedHeaders, sendRequest, type HttpResponse, type SendFailure } from '../../../core/http/client.ts'
import { generateCode } from '../../../core/http/codegen.ts'
import { buildCurl } from '../../../core/http/curl.ts'
import { fieldsToRequest, isJsonType, type RequestFields } from '../../../core/http/request.ts'
import { copyTextToClipboard, downloadBlob } from '../../../core/export.ts'
import { exportBaseName, type HttpClientState } from '../../../core/types.ts'
import { Button, Row, Segmented, Select, Slider } from '../../components/controls.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import type { ToolProps } from '../types.ts'
import { Notes } from '../gen/form.tsx'
import { ValueRows } from '../net/ValueRows.tsx'
import { methodSection, RequestForm, requestSections } from './kit.tsx'

const CREDENTIAL_LABELS = { omit: 'Omit', 'same-origin': 'Same origin', include: 'Include' } as const

/** Bodies longer than this are cut in the view (Copy and Download still get all of it). */
const VIEW_LIMIT = 200_000

type Outcome = { kind: 'idle' } | { kind: 'sending' } | { kind: 'done'; response: HttpResponse } | { kind: 'failed'; failure: SendFailure }

/**
 * Send a request from this browser and read the response. No proxy: it works
 * against this site's own origin and APIs that allow cross-origin requests.
 * When the browser blocks a request, the view says CORS and why.
 */
export function HttpClientTool({ state, onChange }: ToolProps<'httpclient'>) {
  const set = <K extends keyof HttpClientState>(k: K, v: HttpClientState[K]) => onChange({ ...state, [k]: v })
  const setReq = <K extends keyof RequestFields>(k: K, v: RequestFields[K]) => onChange({ ...state, [k]: v })
  const [outcome, setOutcome] = useState<Outcome>({ kind: 'idle' })
  const [view, setView] = useState<'body' | 'headers'>('body')
  const abort = useRef<AbortController | null>(null)
  useEffect(() => () => abort.current?.abort(), [])

  const { request, warnings } = useMemo(() => {
    const built = fieldsToRequest(state)
    const notes = [...built.warnings]
    const dropped = droppedHeaders(built.request.headers)
    if (dropped.length) notes.push(`The browser won't let a page set ${dropped.join(', ')}; ${dropped.length === 1 ? 'it is' : 'they are'} left out.`)
    if (built.request.body?.kind === 'multipart' && built.request.body.fields.some((f) => f.file)) {
      notes.push('A page can\'t read files by path, so @file fields are left out. The cURL generator can send them.')
    }
    return { request: built.request, warnings: notes }
  }, [state])
  const noBody = (state.method === 'GET' || state.method === 'HEAD') && state.bodyType !== 'none'

  async function send() {
    abort.current?.abort()
    const controller = new AbortController()
    abort.current = controller
    setOutcome({ kind: 'sending' })
    const result = await sendRequest(request, { credentials: state.credentials, timeout: state.timeout, signal: controller.signal })
    if (abort.current !== controller) return
    abort.current = null
    setOutcome(result.ok ? { kind: 'done', response: result.response } : { kind: 'failed', failure: result.failure })
  }

  const response = outcome.kind === 'done' ? outcome.response : null
  const bodyText = useMemo(() => (response?.text != null ? prettyBody(response.text, response.contentType) : ''), [response])
  const base = exportBaseName(state.name, 'response')
  const ext = !response ? 'txt' : isJsonType(response.contentType) ? 'json' : response.text === null ? 'bin' : /html/i.test(response.contentType) ? 'html' : 'txt'
  const curl = buildCurl({ ...request, timeout: state.timeout }, { multiline: true })

  const sendButton =
    outcome.kind === 'sending' ? (
      <Button className="h-10 w-24 shrink-0" onClick={() => abort.current?.abort()}>
        Cancel
      </Button>
    ) : (
      <Button variant="primary" type="submit" className="h-10 w-24 shrink-0">
        Send
      </Button>
    )

  return (
    <TextTool
      toolId="httpclient"
      docName={state.name}
      fallbackName="response"
      extension={ext}
      inputView={
        <RequestForm
          id="httpclient"
          state={state}
          set={setReq}
          action={sendButton}
          onSubmit={() => void send()}
          bodyNote={noBody && <p className="m-0 text-[12px] text-warn">Browsers can't send a body with {state.method}; it is left out.</p>}
        />
      }
      inputLabel="Request"
      inputMeta={state.method}
      outputLabel="Response"
      outputMeta={response ? <StatusLine response={response} /> : outcome.kind === 'sending' ? 'Sending…' : null}
      outputText={bodyText}
      exports={[
        { id: 'copy', label: 'Copy response body', done: 'Response copied', disabled: !response || response.text === null, run: () => copyTextToClipboard(bodyText) },
        { id: 'download', label: `Download .${ext}`, done: `Downloaded ${base}.${ext}`, disabled: !response, run: () => downloadBlob(response!.blob, `${base}.${ext}`) },
        { id: 'curl', label: 'Copy as cURL', done: 'cURL copied', disabled: !request.url, run: () => copyTextToClipboard(curl) },
        { id: 'fetch', label: 'Copy as fetch', done: 'fetch code copied', disabled: !request.url, run: () => copyTextToClipboard(generateCode('fetch', request)) },
      ]}
      output={
        <div className="flex min-h-full flex-col">
          {outcome.kind === 'idle' && <About />}
          {outcome.kind === 'sending' && <p className="m-0 px-4 py-3 text-[13px] text-mute">Waiting for {safeHost(state.url)}…</p>}
          {outcome.kind === 'failed' && <Failure failure={outcome.failure} />}
          {response && (
            <>
              <div className="sticky top-0 z-10 border-b border-line bg-panel p-3">
                <Segmented
                  label="Response view"
                  value={view}
                  options={[
                    { value: 'body', label: 'Body' },
                    { value: 'headers', label: `Headers (${response.headers.length})` },
                  ]}
                  onChange={setView}
                />
              </div>
              {view === 'body' ? <Body response={response} text={bodyText} /> : <Headers response={response} />}
            </>
          )}
          <Notes items={warnings} />
        </div>
      }
      left={[methodSection(state.method, (m) => setReq('method', m))]}
      right={[
        ...requestSections(state, setReq, 'httpclient'),
        {
          id: 'send',
          title: 'Sending',
          controls: 2,
          content: (
            <>
              <Row label="Credentials" htmlFor="httpclient-credentials">
                <Select id="httpclient-credentials" value={state.credentials} options={CREDENTIALS} labels={CREDENTIAL_LABELS} onChange={(v) => set('credentials', v)} />
              </Row>
              <Slider id="httpclient-timeout" label="Timeout" value={state.timeout} min={0} max={120} step={1} unit="s" onChange={(v) => set('timeout', v)} />
              <p className="m-0 text-[12px] text-mute">Include sends this browser's cookies for the target site. The server must then allow credentials for this origin.</p>
            </>
          ),
        },
        {
          id: 'limits',
          title: 'Where it works',
          controls: 0,
          content: (
            <div className="flex flex-col gap-2 text-[12px] leading-relaxed text-mute">
              <p className="m-0">Requests go straight from this browser, with no proxy. They work against:</p>
              <ul className="m-0 flex list-disc flex-col gap-1 pl-4">
                <li>this site's own origin ({location.origin})</li>
                <li>APIs that allow cross-origin requests (CORS)</li>
                <li>your local servers, if they allow CORS</li>
              </ul>
              <p className="m-0">Most third-party APIs don't allow it, and the browser blocks those requests. etch won't route around that. Use the cURL generator for those.</p>
            </div>
          ),
        },
      ]}
    />
  )
}

/** The first thing the response pane shows: what this tool can and can't reach. */
function About() {
  return (
    <div className="flex flex-col gap-3 px-4 py-4 text-[13px] leading-relaxed">
      <h3 className="m-0 text-[13px] font-semibold">Requests go out from this browser</h3>
      <p className="m-0 text-mute">
        Send works against this site's own origin and against APIs that allow cross-origin requests with CORS headers. Most third-party APIs don't, so the
        browser blocks the request before your code can read the response. That is a browser security rule, and etch doesn't use a proxy to get around it.
      </p>
      <p className="m-0 text-mute">
        When that happens, this pane says it was CORS and what the server would need to send. For APIs that block it, copy the request as cURL from Export and
        run it in a terminal.
      </p>
    </div>
  )
}

function Failure({ failure }: { failure: SendFailure }) {
  return (
    <div role="alert" className="m-3 flex flex-col gap-2 rounded-float border border-del-ink/30 bg-del-bg/40 px-4 py-3 text-[13px]">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="m-0 text-[14px] font-semibold text-del-ink">{failure.title}</h3>
        {failure.kind === 'cors' && <span className="rounded-control bg-del-bg px-2 py-0 font-mono text-[11px] leading-5 text-del-ink">CORS</span>}
      </div>
      <p className="m-0 leading-relaxed">{failure.detail}</p>
      {failure.hints.length > 0 && (
        <ul className="m-0 flex list-disc flex-col gap-1 pl-4 leading-relaxed text-mute">
          {failure.hints.map((h) => (
            <li key={h}>{h}</li>
          ))}
        </ul>
      )}
      {failure.kind === 'cors' && (
        <p className="m-0 text-[12px] text-mute">
          The browser hides the reason for a blocked request from the page. etch checked with one follow-up opaque request, which the server did answer.
        </p>
      )}
    </div>
  )
}

function StatusLine({ response: r }: { response: HttpResponse }) {
  return (
    <>
      <span className={clsx('font-semibold', r.status >= 400 ? 'text-del-ink' : r.status >= 300 ? 'text-warn' : 'text-add-ink')}>
        {r.status} {r.statusText}
      </span>
      {` · ${formatMs(r.timeMs)} · ${formatBytes(r.size)}`}
    </>
  )
}

function Body({ response, text }: { response: HttpResponse; text: string }) {
  if (response.text === null) {
    return (
      <p className="m-0 px-4 py-3 text-[13px] text-mute">
        Binary response ({response.contentType || 'no Content-Type'}, {formatBytes(response.size)}). Download it from Export.
      </p>
    )
  }
  if (!text) return <p className="m-0 px-4 py-3 text-[13px] text-mute">Empty body.</p>
  const cut = text.length > VIEW_LIMIT
  return (
    <>
      <pre className="m-0 px-4 py-3 font-mono text-[13px] leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere] select-text">{cut ? text.slice(0, VIEW_LIMIT) : text}</pre>
      {cut && <p className="m-0 border-t border-line px-4 py-2 text-[12px] text-mute">Showing the first {VIEW_LIMIT.toLocaleString()} characters. Copy or Download gets all of it.</p>}
    </>
  )
}

function Headers({ response }: { response: HttpResponse }) {
  return (
    <>
      {response.redirected && (
        <p className="m-0 border-b border-line px-4 py-2 text-[12px] text-mute">
          Redirected to <span className="font-mono">{response.url}</span>
        </p>
      )}
      <ValueRows rows={response.headers.map(([name, value]) => ({ label: name, value }))} />
      {response.crossOrigin && (
        <p className="m-0 border-t border-line px-4 py-2 text-[12px] text-mute">
          Cross-origin responses only show the basic headers plus any the server lists in Access-Control-Expose-Headers. The server may have sent more.
        </p>
      )}
    </>
  )
}

function prettyBody(text: string, contentType: string): string {
  if (!isJsonType(contentType) && !/^\s*[{[]/.test(text)) return text
  try {
    return JSON.stringify(JSON.parse(text), null, 2)
  } catch {
    return text
  }
}

function safeHost(url: string): string {
  try {
    return new URL(url, location.href).host
  } catch {
    return 'the server'
  }
}

function formatMs(ms: number): string {
  return ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(2)} s`
}

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / 1024 / 1024).toFixed(1)} MB`
}
