import { useMemo } from 'react'
import { CODE_TARGETS, generateCode, TARGET_INFO } from '../../../core/http/codegen.ts'
import { parseCurl } from '../../../core/http/curl.ts'
import { Readout } from '../../components/controls.tsx'
import { Highlighted } from '../../components/Highlighted.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import type { ToolProps } from '../types.ts'
import { Notes } from '../gen/form.tsx'
import { optionSection } from '../text/kit.tsx'
import { BODY_LABELS } from './kit.tsx'

const LANG = { fetch: 'javascript', axios: 'javascript', python: 'python', go: 'go', php: undefined } as const

/** Paste a curl command; get the same request as fetch, Axios, Python, Go or PHP. Pure text, nothing is sent. */
export function CurlConvTool({ state, onChange }: ToolProps<'curlconv'>) {
  const info = TARGET_INFO[state.target]
  const result = useMemo(() => {
    if (!state.input.trim()) return { code: '', warnings: [], request: null, error: null }
    try {
      const { request, warnings } = parseCurl(state.input)
      return { code: generateCode(state.target, request), warnings, request, error: null }
    } catch (err) {
      return { code: '', warnings: [], request: null, error: { message: err instanceof Error ? err.message : String(err) } }
    }
  }, [state.input, state.target])
  const req = result.request
  let host = ''
  try {
    host = req ? new URL(req.url).host : ''
  } catch {
    host = req?.url ?? ''
  }

  return (
    <TextTool
      toolId="curlconv"
      bar
      docName={state.name}
      fallbackName="request"
      extension={info.extension}
      mime={info.mime}
      input={state.input}
      onInput={(v) => onChange({ ...state, input: v })}
      inputLabel="cURL"
      inputPlaceholder={"curl https://api.example.com/items \\\n  -H 'Accept: application/json'"}
      wrapInput
      outputLabel={info.name}
      outputText={result.code}
      error={result.error}
      output={
        <>
          <pre className="m-0 px-5 py-3 font-mono text-[13px] leading-[22px] whitespace-pre select-text">
            {result.code ? (
              <Highlighted text={result.code} lang={LANG[state.target]} />
            ) : (
              <span className="text-faint">Paste a curl command, for example from your browser's network panel (Copy as cURL).</span>
            )}
          </pre>
          <Notes items={result.warnings} />
        </>
      }
      left={[
        optionSection({
          id: 'target',
          title: 'Language',
          value: state.target,
          options: CODE_TARGETS.map((t) => ({ value: t, name: TARGET_INFO[t].name})),
          onChange: (v) => onChange({ ...state, target: v }),
        }),
      ]}
      right={[
        {
          id: 'parsed',
          title: 'Request',
          controls: 0,
          content: req ? (
            <>
              <Readout label="Method" value={req.method} />
              <Readout label="Host" value={<span className="block truncate">{host}</span>} />
              <Readout label="Headers" value={req.headers.length + (req.basic ? 1 : 0)} />
              <Readout
                label="Body"
                value={!req.body ? 'None' : req.body.kind === 'multipart' ? BODY_LABELS.multipart : req.body.kind === 'form' ? BODY_LABELS.form : `${new TextEncoder().encode(req.body.text).length} bytes`}
              />
            </>
          ) : (
            <p className="m-0 text-[13px] text-mute">Nothing parsed yet.</p>
          ),
        },
      ]}
    />
  )
}
