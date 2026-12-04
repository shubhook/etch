import { useMemo } from 'react'
import { buildCurl } from '../../../core/http/curl.ts'
import { fieldsToRequest, type RequestFields } from '../../../core/http/request.ts'
import { copyTextToClipboard, downloadText } from '../../../core/export.ts'
import { exportBaseName, type CurlGenState } from '../../../core/types.ts'
import { Slider, Toggle } from '../../components/controls.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import type { ToolProps } from '../types.ts'
import { Notes } from '../gen/form.tsx'
import { methodSection, RequestForm, requestSections } from './kit.tsx'

/** Fill in a request; get the curl command for it. Pure text, nothing is sent. */
export function CurlGenTool({ state, onChange }: ToolProps<'curlgen'>) {
  const set = <K extends keyof CurlGenState>(k: K, v: CurlGenState[K]) => onChange({ ...state, [k]: v })
  const setReq = <K extends keyof RequestFields>(k: K, v: RequestFields[K]) => onChange({ ...state, [k]: v })
  const { command, warnings } = useMemo(() => {
    const { request, warnings } = fieldsToRequest(state)
    request.followRedirects = state.followRedirects
    request.insecure = state.insecure
    request.compressed = state.compressed
    request.timeout = state.timeout
    const opts = { multiline: state.multiline, longFlags: state.longFlags, include: state.include, silent: state.silent, fail: state.fail, verbose: state.verbose }
    if (!request.url) warnings.unshift('Enter a URL; the command uses https://example.com until then.')
    if ((state.method === 'GET' || state.method === 'HEAD') && state.bodyType !== 'none') {
      warnings.push(`curl sends this body with ${state.method}, but many servers ignore it.`)
    }
    return { command: buildCurl(request, opts), warnings }
  }, [state])
  const filename = `${exportBaseName(state.name, 'request')}.sh`
  const toggle = (k: 'followRedirects' | 'insecure' | 'compressed' | 'include' | 'silent' | 'fail' | 'verbose' | 'multiline' | 'longFlags', label: string) => (
    <Toggle label={label} checked={state[k]} onChange={(v) => set(k, v)} />
  )

  return (
    <TextTool
      toolId="curlgen"
      docName={state.name}
      fallbackName="request"
      extension="sh"
      inputView={<RequestForm id="curlgen" state={state} set={setReq} />}
      inputLabel="Request"
      inputMeta={state.method}
      outputLabel="cURL"
      outputText={command}
      exports={[
        { id: 'copy', label: 'Copy command', done: 'Command copied', run: () => copyTextToClipboard(command) },
        { id: 'download', label: 'Download .sh', done: `Downloaded ${filename}`, run: () => downloadText(`#!/bin/sh\n${command}\n`, filename, 'text/x-shellscript') },
      ]}
      output={
        <>
          <pre className="m-0 px-4 py-3 font-mono text-[13px] leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere] select-text">{command}</pre>
          <Notes items={warnings} />
        </>
      }
      left={[methodSection(state.method, (m) => setReq('method', m))]}
      right={[
        ...requestSections(state, setReq, 'curlgen'),
        {
          id: 'options',
          title: 'Options',
          tab: 'Options',
          controls: 8,
          content: (
            <>
              {toggle('followRedirects', 'Follow redirects (-L)')}
              {toggle('compressed', 'Accept compression (--compressed)')}
              {toggle('include', 'Print response headers (-i)')}
              {toggle('fail', 'Fail on HTTP errors (-f)')}
              {toggle('silent', 'Hide progress (-s)')}
              {toggle('verbose', 'Verbose (-v)')}
              {toggle('insecure', 'Skip TLS checks (-k)')}
              <Slider id="curlgen-timeout" label="Timeout" value={state.timeout} min={0} max={120} step={1} unit="s" onChange={(v) => set('timeout', v)} />
            </>
          ),
        },
        {
          id: 'format',
          title: 'Format',
          tab: 'Options',
          controls: 2,
          content: (
            <>
              {toggle('multiline', 'One option per line')}
              {toggle('longFlags', 'Long option names')}
            </>
          ),
        },
      ]}
    />
  )
}
