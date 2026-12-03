import { useState, useSyncExternalStore } from 'react'
import { parseUserAgent, SAMPLE_UAS } from '../../../core/ref/useragent.ts'
import { BROWSER_MODES, type BrowserState } from '../../../core/types.ts'
import { SwatchList } from '../../components/controls.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import type { ToolProps } from '../types.ts'
import { Glyph, optionSection } from '../text/kit.tsx'
import { rowsText, ValueRows, type ValueRow } from '../net/ValueRows.tsx'

const MODE_INFO = {
  ua: { name: 'User agent', glyph: 'UA' },
  info: { name: 'This browser', glyph: 'i' },
  keyboard: { name: 'Keyboard', glyph: 'kbd' },
} as const

/** Reads a User-Agent, lists what this browser reports, or shows keyboard events. Nothing is sent anywhere. */
export function BrowserTool({ state, onChange }: ToolProps<'browser'>) {
  const set = <K extends keyof BrowserState>(k: K, v: BrowserState[K]) => onChange({ ...state, [k]: v })
  const mode = optionSection({
    id: 'mode',
    title: 'Inspect',
    value: state.mode,
    options: BROWSER_MODES.map((m) => ({ value: m, ...MODE_INFO[m] })),
    onChange: (v) => set('mode', v),
  })
  if (state.mode === 'info') return <Info state={state} mode={mode} />
  if (state.mode === 'keyboard') return <Keyboard state={state} mode={mode} />
  return <UserAgent state={state} set={set} mode={mode} />
}

type Mode = ReturnType<typeof optionSection>

function UserAgent({ state, set, mode }: { state: BrowserState; set: <K extends keyof BrowserState>(k: K, v: BrowserState[K]) => void; mode: Mode }) {
  const own = navigator.userAgent
  const ua = state.ua || own
  const p = parseUserAgent(ua)
  const rows: ValueRow[] = [
    { label: 'Browser', value: `${p.browser}${p.browserVersion ? ` ${p.browserVersion}` : ''}`, noCopy: true },
    { label: 'Engine', value: p.engine, noCopy: true },
    { label: 'System', value: `${p.os}${p.osVersion ? ` ${p.osVersion}` : ''}`, noCopy: true, hint: p.os === 'macOS' && p.osVersion === '10.15.7' ? 'frozen by browsers' : undefined },
    { label: 'Device', value: p.device, noCopy: true },
    ...(p.bot ? [{ label: 'Bot', value: p.bot, noCopy: true }] : []),
  ]
  // Client hints are only available for this browser, and only in Chromium.
  const hints = !state.ua ? (navigator as Navigator & { userAgentData?: { brands: { brand: string; version: string }[]; mobile: boolean; platform: string } }).userAgentData : undefined
  if (hints) {
    rows.push(
      { label: 'Client hint brands', value: hints.brands.filter((b) => !/Not.?A.?Brand/i.test(b.brand)).map((b) => `${b.brand} ${b.version}`).join(', '), noCopy: true },
      { label: 'Client hint platform', value: `${hints.platform}${hints.mobile ? ' (mobile)' : ''}`, noCopy: true },
    )
  }
  return (
    <TextTool
      toolId="browser"
      docName={state.name}
      fallbackName="user-agent"
      extension="txt"
      input={ua}
      onInput={(v) => set('ua', v === own ? '' : v)}
      inputLabel="User-Agent"
      inputMeta={state.ua ? 'pasted' : 'this browser'}
      wrapInput
      inputPlaceholder="Paste a User-Agent string"
      outputLabel="Parsed"
      outputText={`${ua}\n\n${rowsText(rows)}`}
      output={<ValueRows rows={rows} />}
      left={[
        mode,
        {
          id: 'samples',
          title: 'Samples',
          controls: 1,
          content: (
            <SwatchList
              label="Samples"
              value={state.ua}
              onChange={(v) => set('ua', v)}
              options={[{ value: '', name: 'This browser', swatch: <Glyph text="me" /> }, ...SAMPLE_UAS.map((s) => ({ value: s.ua, name: s.name, swatch: <Glyph text={s.name.slice(0, 2)} /> }))]}
            />
          ),
        },
      ]}
    />
  )
}

/** Re-render on resize and on media query changes. */
function useViewport() {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener('resize', cb)
      const mqs = ['(prefers-color-scheme: dark)', '(prefers-reduced-motion: reduce)'].map((q) => matchMedia(q))
      mqs.forEach((m) => m.addEventListener('change', cb))
      return () => {
        window.removeEventListener('resize', cb)
        mqs.forEach((m) => m.removeEventListener('change', cb))
      }
    },
    () => `${innerWidth}x${innerHeight}@${devicePixelRatio}|${matchMedia('(prefers-color-scheme: dark)').matches}|${matchMedia('(prefers-reduced-motion: reduce)').matches}`,
  )
}

function infoRows(): ValueRow[] {
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { effectiveType?: string } }
  const mq = (q: string) => matchMedia(q).matches
  const intl = Intl.DateTimeFormat().resolvedOptions()
  const row = (label: string, value: string | number | boolean, hint?: string): ValueRow => ({ label, value: typeof value === 'boolean' ? (value ? 'Yes' : 'No') : String(value), noCopy: true, hint })
  return [
    row('Viewport', `${innerWidth} × ${innerHeight}`, 'CSS px'),
    row('Screen', `${screen.width} × ${screen.height}`, `available ${screen.availWidth} × ${screen.availHeight}`),
    row('Pixel ratio', devicePixelRatio),
    row('Color scheme', mq('(prefers-color-scheme: dark)') ? 'Dark' : 'Light'),
    row('Reduced motion', mq('(prefers-reduced-motion: reduce)')),
    row('Color gamut', mq('(color-gamut: rec2020)') ? 'Rec. 2020' : mq('(color-gamut: p3)') ? 'Display P3' : 'sRGB'),
    row('HDR', mq('(dynamic-range: high)')),
    row('Pointer', mq('(pointer: coarse)') ? 'Coarse (touch)' : mq('(pointer: fine)') ? 'Fine (mouse)' : 'None', `${navigator.maxTouchPoints} touch points`),
    row('Hover', mq('(hover: hover)')),
    row('Languages', navigator.languages.join(', ')),
    row('Time zone', intl.timeZone),
    row('Locale', intl.locale, new Date().toLocaleString()),
    row('CPU threads', navigator.hardwareConcurrency ?? 'unknown'),
    ...(nav.deviceMemory ? [row('Memory', `${nav.deviceMemory} GB or more`, 'rounded by the browser')] : []),
    ...(nav.connection?.effectiveType ? [row('Connection', nav.connection.effectiveType, 'estimate')] : []),
    row('Online', navigator.onLine),
    row('Cookies enabled', navigator.cookieEnabled),
    row('Secure context', window.isSecureContext),
  ]
}

function Info({ state, mode }: { state: BrowserState; mode: Mode }) {
  useViewport()
  const rows = infoRows()
  return (
    <TextTool
      toolId="browser"
      docName={state.name}
      fallbackName="browser-info"
      extension="txt"
      outputLabel="This browser"
      outputMeta="live, not saved"
      outputText={rowsText(rows)}
      output={<ValueRows rows={rows} />}
      left={[mode]}
    />
  )
}

interface KeyInfo {
  key: string
  code: string
  keyCode: number
  location: number
  ctrl: boolean
  shift: boolean
  alt: boolean
  meta: boolean
  repeat: boolean
}

const LOCATION = ['Standard', 'Left', 'Right', 'Numpad']

function Keyboard({ state, mode }: { state: BrowserState; mode: Mode }) {
  const [last, setLast] = useState<KeyInfo | null>(null)
  const [recent, setRecent] = useState<KeyInfo[]>([])
  const [focused, setFocused] = useState(false)

  const rows: ValueRow[] = last
    ? [
        { label: 'event.key', value: last.key === ' ' ? '" " (Space)' : last.key },
        { label: 'event.code', value: last.code },
        { label: 'keyCode', value: String(last.keyCode), hint: 'deprecated' },
        { label: 'location', value: `${last.location} (${LOCATION[last.location] ?? '?'})`, noCopy: true },
        { label: 'Modifiers', value: [last.ctrl && 'Ctrl', last.alt && 'Alt', last.shift && 'Shift', last.meta && 'Meta'].filter(Boolean).join(' + ') || 'none', noCopy: true },
        { label: 'repeat', value: last.repeat ? 'true' : 'false', noCopy: true },
      ]
    : []

  const pad = (
    <div
      tabIndex={0}
      role="textbox"
      aria-label="Key capture area"
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onKeyDown={(e) => {
        // Let Tab move focus out; everything else is captured.
        if (e.key === 'Tab') return
        e.preventDefault()
        const k: KeyInfo = { key: e.key, code: e.code, keyCode: e.keyCode, location: e.location, ctrl: e.ctrlKey, shift: e.shiftKey, alt: e.altKey, meta: e.metaKey, repeat: e.repeat }
        setLast(k)
        if (!e.repeat) setRecent((r) => [k, ...r].slice(0, 12))
      }}
      className="flex min-h-64 flex-1 cursor-text flex-col items-center justify-center gap-3 bg-sunken p-6 text-center outline-none focus:shadow-[inset_2px_0_0_var(--primary)]"
    >
      {last ? (
        <span className="font-mono text-[40px] leading-none font-semibold">{last.key === ' ' ? 'Space' : last.key}</span>
      ) : null}
      <span className="text-[13px] text-mute">{focused ? 'Press any key. Tab leaves.' : 'Click here, then press keys.'}</span>
      {recent.length > 1 && (
        <div className="flex max-w-full flex-wrap justify-center gap-1">
          {recent.slice(1).map((r, i) => (
            <span key={i} className="rounded-control bg-panel px-2 py-0.5 font-mono text-[12px] text-mute">
              {r.code}
            </span>
          ))}
        </div>
      )}
    </div>
  )

  return (
    <TextTool
      toolId="browser"
      docName={state.name}
      fallbackName="key-event"
      extension="txt"
      inputView={pad}
      inputLabel="Keys"
      outputLabel="KeyboardEvent"
      outputText={rowsText(rows)}
      output={last ? <ValueRows rows={rows} /> : <p className="m-0 px-4 py-3 text-[13px] text-mute">Press a key to see its event.</p>}
      left={[mode]}
    />
  )
}
