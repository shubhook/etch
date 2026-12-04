// The request form shared by the cURL generator and the HTTP client: method
// list (left panel), URL, headers and body (canvas), and Body and Auth
// sections (right panel).

import type { ReactNode } from 'react'
import { AUTH_TYPES, BODY_TYPES, HTTP_METHODS, type AuthType, type BodyType, type HttpMethod, type RequestFields } from '../../../core/http/request.ts'
import { Row, Select } from '../../components/controls.tsx'
import type { PanelSection } from '../../components/SettingsPanel.tsx'
import { Field, FormPane, paneInput, paneTextarea } from '../gen/form.tsx'
import { optionSection } from '../text/kit.tsx'

const METHOD_INFO: Record<HttpMethod, string> = {
  GET: 'Read',
  POST: 'Create',
  PUT: 'Replace',
  PATCH: 'Update',
  DELETE: 'Delete',
  HEAD: 'Headers only',
  OPTIONS: 'Allowed methods',
}

export const BODY_LABELS: Record<BodyType, string> = {
  none: 'No body',
  json: 'JSON',
  form: 'Form (urlencoded)',
  multipart: 'Multipart form',
  text: 'Plain text',
}

const AUTH_LABELS: Record<AuthType, string> = { none: 'None', bearer: 'Bearer token', basic: 'Basic' }

const BODY_HINTS: Record<Exclude<BodyType, 'none'>, { label: string; note: string; placeholder: string }> = {
  json: { label: 'JSON body', note: 'Content-Type: application/json', placeholder: '{\n  "name": "Ada"\n}' },
  form: { label: 'Form fields', note: 'key=value, one per line', placeholder: 'name=Ada\nrole=admin' },
  multipart: { label: 'Multipart fields', note: 'name=value or name=@path', placeholder: 'name=Ada\navatar=@photo.png' },
  text: { label: 'Text body', note: 'Content-Type: text/plain', placeholder: 'Anything' },
}

type Set = <K extends keyof RequestFields>(k: K, v: RequestFields[K]) => void

export function methodSection(value: HttpMethod, onChange: (m: HttpMethod) => void): PanelSection {
  return optionSection({
    id: 'method',
    title: 'Method',
    value,
    options: HTTP_METHODS.map((m) => ({ value: m, name: METHOD_INFO[m], glyph: m })),
    onChange,
  })
}

/** URL, headers and body in the canvas input pane. `action` sits beside the URL (the client's Send button). */
export function RequestForm({
  id,
  state,
  set,
  action,
  bodyNote,
  onSubmit,
}: {
  id: string
  state: RequestFields
  set: Set
  action?: ReactNode
  /** Shown under the body, e.g. that GET can't carry one in the browser. */
  bodyNote?: ReactNode
  onSubmit?: () => void
}) {
  const hint = state.bodyType === 'none' ? null : BODY_HINTS[state.bodyType]
  return (
    <FormPane>
      <form
        className="flex flex-col gap-1"
        onSubmit={(e) => {
          e.preventDefault()
          onSubmit?.()
        }}
      >
        <label htmlFor={`${id}-url`} className="text-[12px] font-medium text-mute">
          URL
        </label>
        <div className="flex gap-2">
          <div className="relative min-w-0 flex-1">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center font-mono text-[12px] font-semibold">{state.method}</span>
            <input
              id={`${id}-url`}
              value={state.url}
              onChange={(e) => set('url', e.target.value)}
              placeholder="https://api.example.com/items"
              spellCheck={false}
              autoComplete="off"
              autoCapitalize="off"
              className={`${paneInput} font-mono`}
              style={{ paddingLeft: `${state.method.length * 8 + 24}px` }}
            />
          </div>
          {action}
        </div>
      </form>
      <Field label="Headers" htmlFor={`${id}-headers`} note="Name: value, one per line">
        <textarea
          id={`${id}-headers`}
          value={state.headers}
          onChange={(e) => set('headers', e.target.value)}
          placeholder={'Accept: application/json\nX-Request-Id: 42'}
          spellCheck={false}
          className={`${paneTextarea} font-mono text-[12px]`}
        />
      </Field>
      {hint && (
        <Field label={hint.label} htmlFor={`${id}-body`} note={hint.note}>
          <textarea
            id={`${id}-body`}
            value={state.body}
            onChange={(e) => set('body', e.target.value)}
            placeholder={hint.placeholder}
            spellCheck={false}
            className={`${paneTextarea} min-h-40 font-mono text-[12px]`}
          />
          {bodyNote}
        </Field>
      )}
    </FormPane>
  )
}

/** Right-panel Body and Auth sections. */
export function requestSections(state: RequestFields, set: Set, idPrefix: string): PanelSection[] {
  return [
    {
      id: 'body',
      title: 'Body',
      tab: 'Request',
      controls: 1,
      content: (
        <Row label="Type" htmlFor={`${idPrefix}-body-type`}>
          <Select id={`${idPrefix}-body-type`} value={state.bodyType} options={BODY_TYPES} labels={BODY_LABELS} onChange={(v) => set('bodyType', v)} />
        </Row>
      ),
    },
    {
      id: 'auth',
      title: 'Auth',
      tab: 'Request',
      controls: state.auth === 'basic' ? 3 : state.auth === 'bearer' ? 2 : 1,
      content: (
        <>
          <Row label="Type" htmlFor={`${idPrefix}-auth`}>
            <Select id={`${idPrefix}-auth`} value={state.auth} options={AUTH_TYPES} labels={AUTH_LABELS} onChange={(v) => set('auth', v)} />
          </Row>
          {state.auth === 'bearer' && (
            <Row label="Token" htmlFor={`${idPrefix}-token`}>
              <SecretInput id={`${idPrefix}-token`} value={state.token} onChange={(v) => set('token', v)} placeholder="eyJhbGciOi…" />
            </Row>
          )}
          {state.auth === 'basic' && (
            <>
              <Row label="Username" htmlFor={`${idPrefix}-user`}>
                <SecretInput id={`${idPrefix}-user`} value={state.username} onChange={(v) => set('username', v)} visible />
              </Row>
              <Row label="Password" htmlFor={`${idPrefix}-password`}>
                <SecretInput id={`${idPrefix}-password`} value={state.password} onChange={(v) => set('password', v)} />
              </Row>
            </>
          )}
          {state.auth !== 'none' && <p className="m-0 text-[12px] text-mute">Tokens and passwords stay out of share links and history.</p>}
        </>
      ),
    },
  ]
}

function SecretInput({ id, value, onChange, placeholder, visible }: { id: string; value: string; onChange: (v: string) => void; placeholder?: string; visible?: boolean }) {
  return (
    <input
      id={id}
      type={visible ? 'text' : 'password'}
      value={value}
      placeholder={placeholder}
      spellCheck={false}
      autoComplete="off"
      onChange={(e) => onChange(e.target.value)}
      className="h-9 w-full rounded-control border border-line bg-sunken px-3 font-mono text-[13px] outline-none focus:border-mute/50 focus:bg-panel"
    />
  )
}
