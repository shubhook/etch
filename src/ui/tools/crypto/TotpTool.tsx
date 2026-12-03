import { motion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { copyTextToClipboard } from '../../../core/export.ts'
import { decodeSecret, generateTotpSecret, otpauthUri, secondsLeft, totp } from '../../../core/crypto/totp.ts'
import { OTP_ALGORITHMS, type TotpState } from '../../../core/types.ts'
import { Button, Row, Segmented, Select, TextInput } from '../../components/controls.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import type { ToolProps } from '../types.ts'
import { CopyButton } from './CopyButton.tsx'

/** Ticks once a second, aligned to the wall clock. */
function useNow() {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const tick = () => {
      setNow(Date.now())
      timer = setTimeout(tick, 1000 - (Date.now() % 1000))
    }
    timer = setTimeout(tick, 1000 - (Date.now() % 1000))
    return () => clearTimeout(timer)
  }, [])
  return now
}

/**
 * Live TOTP codes for a Base32 secret, the same codes an authenticator app
 * shows. The secret is never saved to links or history.
 */
export function TotpTool({ state, onChange }: ToolProps<'totp'>) {
  const set = <K extends keyof TotpState>(k: K, v: TotpState[K]) => onChange({ ...state, [k]: v })
  const now = useNow()
  const counter = Math.floor(now / 1000 / state.period)
  const [codes, setCodes] = useState<{ current: string; next: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const key = useMemo(() => {
    try {
      return { bytes: decodeSecret(state.secret), error: null }
    } catch (err) {
      return { bytes: null, error: err instanceof Error ? err.message : String(err) }
    }
  }, [state.secret])

  useEffect(() => {
    let cancelled = false
    if (!key.bytes) return
    const opts = { digits: state.digits, period: state.period, algorithm: state.algorithm }
    const t = counter * state.period * 1000
    Promise.all([totp(key.bytes, opts, t), totp(key.bytes, opts, t + state.period * 1000)]).then(
      ([current, next]) => !cancelled && (setCodes({ current, next }), setError(null)),
      (err: unknown) => !cancelled && setError(err instanceof Error ? err.message : String(err)),
    )
    return () => {
      cancelled = true
    }
  }, [key, counter, state.digits, state.period, state.algorithm])

  const left = secondsLeft(state.period, now)
  const uri = otpauthUri(state.secret, state)
  const group = (c: string) => (c.length === 6 ? `${c.slice(0, 3)} ${c.slice(3)}` : `${c.slice(0, 4)} ${c.slice(4)}`)
  const shownError = key.error ?? error

  return (
    <TextTool
      toolId="totp"
      docName={state.name}
      fallbackName="otpauth"
      extension="txt"
      outputLabel="Current code"
      outputMeta={`${state.algorithm} · ${state.digits} digits · ${state.period}s`}
      outputText={codes?.current ?? ''}
      error={shownError ? { message: shownError } : null}
      extraExports={[{ id: 'uri', label: 'Copy otpauth URI', done: 'URI copied', run: () => copyTextToClipboard(uri) }]}
      output={
        codes && (
          <div className="flex flex-col items-center gap-6 px-6 py-10">
            <div className="flex items-center gap-3">
              <span className="font-mono text-[48px] leading-none font-semibold tracking-[0.08em] tabular-nums select-all">{group(codes.current)}</span>
              <CopyButton text={codes.current} what="Code" />
            </div>
            {/* Time left in this period: a bar draining at a constant rate (linear: it's a clock). */}
            <div className="h-1 w-64 overflow-hidden rounded-full bg-sunken" role="progressbar" aria-label="Seconds left" aria-valuemax={state.period} aria-valuenow={left}>
              <motion.div
                key={counter}
                className="h-full origin-left rounded-full bg-primary"
                initial={{ scaleX: left / state.period }}
                animate={{ scaleX: 0 }}
                transition={{ duration: left, ease: 'linear' }}
              />
            </div>
            <p className="m-0 text-[13px] text-mute tabular-nums">
              {left}s left · next <span className="font-mono text-ink">{group(codes.next)}</span>
            </p>
            <div className="flex w-full max-w-lg items-center gap-2 rounded-control bg-sunken px-3 py-2">
              <code className="min-w-0 flex-1 truncate font-mono text-[12px] text-mute" title={uri}>
                {uri}
              </code>
              <CopyButton text={uri} what="otpauth URI" />
            </div>
          </div>
        )
      }
      right={[
        {
          id: 'secret',
          title: 'Secret',
          controls: 2,
          content: (
            <>
              <Row label="Base32" htmlFor="totp-secret">
                <TextInput id="totp-secret" value={state.secret} onChange={(v) => set('secret', v)} placeholder="JBSWY3DP…" mono />
              </Row>
              <Button onClick={() => set('secret', generateTotpSecret())}>New secret</Button>
              <p className="m-0 text-[12px] text-mute">The secret stays in this tab. It is not saved to links or history.</p>
            </>
          ),
        },
        {
          id: 'settings',
          title: 'Settings',
          controls: 3,
          content: (
            <>
              <Row label="Digits">
                <Segmented label="Digits" value={String(state.digits)} options={['6', '8'].map((d) => ({ value: d, label: d }))} onChange={(v) => set('digits', Number(v))} />
              </Row>
              <Row label="Period">
                <Segmented label="Period" value={String(state.period)} options={['30', '60'].map((p) => ({ value: p, label: `${p}s` }))} onChange={(v) => set('period', Number(v))} />
              </Row>
              <Row label="Algorithm" htmlFor="totp-algorithm">
                <Select
                  id="totp-algorithm"
                  value={state.algorithm}
                  options={OTP_ALGORITHMS}
                  labels={{ SHA1: 'SHA-1 (most apps)', SHA256: 'SHA-256', SHA512: 'SHA-512' }}
                  onChange={(v) => set('algorithm', v)}
                />
              </Row>
            </>
          ),
        },
        {
          id: 'label',
          title: 'Account label',
          controls: 2,
          content: (
            <>
              <Row label="Issuer" htmlFor="totp-issuer">
                <TextInput id="totp-issuer" value={state.issuer} onChange={(v) => set('issuer', v)} placeholder="etch" />
              </Row>
              <Row label="Account" htmlFor="totp-account">
                <TextInput id="totp-account" value={state.account} onChange={(v) => set('account', v)} placeholder="you@example.com" />
              </Row>
            </>
          ),
        },
      ]}
    />
  )
}
