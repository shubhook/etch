import clsx from 'clsx'
import { useMemo } from 'react'
import { CLAIM_NAMES, decodeJwt, TIME_CLAIMS, timeStatus } from '../../../core/crypto/jwt.ts'
import { Stat } from '../text/kit.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import type { ToolProps } from '../types.ts'

const STATUS = {
  valid: { label: 'Not expired', className: 'bg-add-bg text-add-ink' },
  expired: { label: 'Expired', className: 'bg-del-bg text-del-ink' },
  'not-yet-valid': { label: 'Not valid yet', className: 'bg-warn/15 text-warn' },
  'no-expiry': { label: 'No expiry', className: 'bg-sunken text-mute' },
} as const

const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })
function relative(seconds: number) {
  const d = seconds - Date.now() / 1000
  const abs = Math.abs(d)
  const [n, unit] = abs < 3600 ? [d / 60, 'minute'] : abs < 86400 ? [d / 3600, 'hour'] : abs < 86400 * 60 ? [d / 86400, 'day'] : [d / (86400 * 30), 'month']
  return rtf.format(Math.round(n), unit as Intl.RelativeTimeFormatUnit)
}

/** Decode a JWT's header and payload and read its time claims. Nothing is verified or saved. */
export function JwtTool({ state, onChange }: ToolProps<'jwt'>) {
  const decoded = useMemo(() => {
    if (!state.token.trim()) return { value: null, error: null }
    try {
      return { value: decodeJwt(state.token), error: null }
    } catch (err) {
      return { value: null, error: { message: err instanceof Error ? err.message : String(err) } }
    }
  }, [state.token])
  const jwt = decoded.value
  const status = jwt ? timeStatus(jwt.payload) : null
  const json = jwt ? JSON.stringify({ header: jwt.header, payload: jwt.payload }, null, 2) : ''

  return (
    <TextTool
      toolId="jwt"
      docName={state.name}
      fallbackName="jwt"
      extension="json"
      mime="application/json"
      input={state.token}
      onInput={(v) => onChange({ ...state, token: v })}
      inputLabel="Token"
      wrapInput
      inputPlaceholder="Paste a JWT (eyJ…)"
      outputLabel="Decoded"
      outputMeta={jwt ? String(jwt.header.alg ?? 'no alg') : null}
      outputText={json}
      error={decoded.error}
      output={
        jwt && (
          <div className="flex flex-col gap-4 px-4 py-3">
            {status && (
              <span className={clsx('self-start rounded-full px-3 py-1 text-[12px] font-medium', STATUS[status].className)}>
                {STATUS[status].label}
              </span>
            )}
            <Block title="Header" value={jwt.header} />
            <Block title="Payload" value={jwt.payload} />
            <div>
              <h3 className="m-0 mb-1 text-[12px] font-semibold">Signature</h3>
              <code className="block font-mono text-[12px] break-all text-mute">{jwt.signature || '(none)'}</code>
              <p className="m-0 mt-1 text-[12px] text-mute">Not verified. Checking it needs the issuer's key.</p>
            </div>
          </div>
        )
      }
      right={
        jwt
          ? [
              {
                id: 'claims',
                title: 'Claims',
                controls: 0,
                content: (
                  <>
                    {Object.entries(jwt.payload)
                      .filter(([k]) => k in CLAIM_NAMES)
                      .map(([k, v]) => (
                        <Stat
                          key={k}
                          label={CLAIM_NAMES[k]}
                          value={
                            TIME_CLAIMS.has(k) && typeof v === 'number' ? (
                              <span title={new Date(v * 1000).toISOString()}>{relative(v)}</span>
                            ) : (
                              <span className="block max-w-[160px] truncate" title={String(v)}>
                                {Array.isArray(v) ? v.join(', ') : String(v)}
                              </span>
                            )
                          }
                        />
                      ))}
                    {TIME_CLAIMS_LIST.filter((k) => typeof jwt.payload[k] === 'number').map((k) => (
                      <p key={k} className="m-0 text-[12px] text-mute">
                        {CLAIM_NAMES[k] ?? k}: {new Date((jwt.payload[k] as number) * 1000).toLocaleString()}
                      </p>
                    ))}
                  </>
                ),
              },
            ]
          : []
      }
    />
  )
}

const TIME_CLAIMS_LIST = ['iat', 'nbf', 'exp']

function Block({ title, value }: { title: string; value: unknown }) {
  return (
    <div>
      <h3 className="m-0 mb-1 text-[12px] font-semibold">{title}</h3>
      <pre className="m-0 overflow-x-auto rounded-control bg-sunken px-3 py-2 font-mono text-[12px] leading-relaxed">{JSON.stringify(value, null, 2)}</pre>
    </div>
  )
}
