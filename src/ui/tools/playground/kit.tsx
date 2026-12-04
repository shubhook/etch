// Components the three playgrounds share: the code editor, the panes, the
// sandboxed iframe and the console. The hooks live in run.ts.

import clsx from 'clsx'
import { memo, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { PLAYGROUND_CSP, SANDBOX_NO_SCRIPTS, SANDBOX_SCRIPTS, type PlaygroundDoc, type RuntimeMessage } from '../../../core/playground/sandbox.ts'
import { Button } from '../../components/controls.tsx'
import { OVERLAY_CLEARANCE, useNarrow } from '../../shell.ts'
import type { ConsoleEntry } from './run.ts'

/** Navigations away from the document etch reloads before it gives up on a run. */
const MAX_RELOADS = 3

const KIND_CLASS: Record<ConsoleEntry['kind'], string> = {
  log: 'text-ink',
  debug: 'text-mute',
  info: 'text-mute',
  warn: 'bg-warn/10 text-warn',
  error: 'bg-del-bg/40 text-del-ink',
  blocked: 'bg-warn/10 text-warn',
  system: 'text-mute italic',
}

/** The console list. Stays scrolled to the bottom while you're at the bottom. */
export function ConsoleView({ entries, empty = 'Console output shows up here.' }: { entries: ConsoleEntry[]; empty?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const pinned = useRef(true)
  useLayoutEffect(() => {
    const el = ref.current
    if (el && pinned.current) el.scrollTop = el.scrollHeight
  }, [entries])
  return (
    <div
      ref={ref}
      role="log"
      aria-label="Console"
      onScroll={(e) => {
        const el = e.currentTarget
        pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 8
      }}
      className="min-h-0 flex-1 overflow-auto bg-sunken font-mono text-[12px] leading-relaxed"
    >
      {entries.length === 0 ? (
        <p className="m-0 px-4 py-3 font-sans text-[13px] text-mute">{empty}</p>
      ) : (
        entries.map((e) => (
          <div key={e.id} className={clsx('flex gap-3 border-b border-line px-4 py-1 whitespace-pre-wrap break-words select-text', KIND_CLASS[e.kind])}>
            <span className="min-w-0 flex-1">{e.text}</span>
            {e.where && <span className="shrink-0 text-mute tabular-nums">{e.where}</span>}
          </div>
        ))
      )}
    </div>
  )
}

// ---- sandbox ----

/**
 * The iframe that renders a playground document. Scripts get `allow-scripts`
 * and nothing more: no `allow-same-origin`, so the page runs in an opaque
 * origin with no access to etch's storage or DOM, and no popups, forms,
 * modals or top-level navigation. The document's own CSP blocks the network.
 *
 * Messages count only when they come from this iframe's window and carry
 * this run's token. Chromium refuses navigations out of the frame (the `csp`
 * attribute). Elsewhere, if the document navigates away (`location = url`, a
 * meta refresh), the iframe is recreated with the document; after
 * MAX_RELOADS it stops and says so. A page that calls location.reload() in a
 * loop stops the same way.
 */
export const SandboxFrame = memo(function SandboxFrame({
  built,
  token,
  scripts,
  title,
  onMessage,
  onNavigated,
  className,
}: {
  built: PlaygroundDoc
  token: string
  scripts: boolean
  title: string
  onMessage?: (m: RuntimeMessage) => void
  onNavigated?: () => void
  className?: string
}) {
  const ref = useRef<HTMLIFrameElement>(null)
  // Reloads count per run: a new token starts again at zero.
  const [nav, setNav] = useState({ token, reloads: 0 })
  const reloads = nav.token === token ? nav.reloads : 0
  const stopped = reloads >= MAX_RELOADS
  const loads = useRef(0)

  // Layout effects run during commit, before the new iframe can fire `load`.
  useLayoutEffect(() => {
    loads.current = 0
  }, [token, reloads])

  useEffect(() => {
    if (!scripts || !onMessage) return
    const listen = (e: MessageEvent) => {
      if (!ref.current || e.source !== ref.current.contentWindow) return
      const data = e.data as Partial<RuntimeMessage> | null
      if (!data || typeof data !== 'object' || data.etch !== token || typeof data.type !== 'string') return
      onMessage(data as RuntimeMessage)
    }
    window.addEventListener('message', listen)
    return () => window.removeEventListener('message', listen)
  }, [scripts, token, onMessage])

  if (stopped) {
    return (
      <div className={clsx('flex items-center justify-center bg-sunken p-6 text-center text-[13px] text-mute', className)}>
        This page kept navigating away, so etch stopped it. Edit the code or press Run to try again.
      </div>
    )
  }

  return (
    <iframe
      key={`${token}-${reloads}`}
      ref={ref}
      title={title}
      sandbox={scripts ? SANDBOX_SCRIPTS : SANDBOX_NO_SCRIPTS}
      srcDoc={built.doc}
      referrerPolicy="no-referrer"
      allow=""
      // CSP Embedded Enforcement (Chromium): the same policy, required of
      // every document this frame loads. A navigation to a page that doesn't
      // accept it fails with ERR_BLOCKED_BY_CSP, so the frame can't leave the
      // playground by `location = url`. Other browsers ignore the attribute;
      // there the reload in onLoad below is the fallback.
      {...{ csp: PLAYGROUND_CSP }}
      onLoad={() => {
        loads.current += 1
        if (loads.current < 2) return
        // A second load in the same iframe means the page navigated itself.
        onNavigated?.()
        setNav({ token, reloads: reloads + 1 })
      }}
      // Pages assume a white, light-scheme browser window whatever etch's theme is.
      className={clsx('block border-0 bg-white [color-scheme:light]', className)}
    />
  )
})

// ---- layout ----

/**
 * The canvas: an editor pane and an output column side by side, stacked when
 * the canvas is narrow. Same frame as the text tools.
 */
export function PlaygroundCanvas({ editor, output }: { editor: ReactNode; output: ReactNode }) {
  const narrow = useNarrow()
  return (
    <div className="@container h-full">
      {/* On narrow screens the top padding clears the floating tool name and Export pills. */}
      <div className="flex h-full min-h-0 flex-col p-3 @xl:p-8" style={narrow ? { paddingTop: OVERLAY_CLEARANCE } : undefined}>
        <div className="grid min-h-[560px] flex-1 grid-rows-[minmax(280px,1fr)_minmax(320px,1fr)] overflow-hidden rounded-frame border border-line bg-panel shadow-frame @xl:grid-cols-2 @xl:grid-rows-1">
          {editor}
          <div className="flex min-h-0 min-w-0 flex-col border-t border-line @xl:border-t-0 @xl:border-l">{output}</div>
        </div>
      </div>
    </div>
  )
}

/** A pane with a 44px header: title, a short status, and actions on the right. */
export function Pane({
  title,
  meta,
  action,
  className,
  children,
}: {
  title: ReactNode
  meta?: ReactNode
  action?: ReactNode
  className?: string
  children: ReactNode
}) {
  return (
    <section aria-label={typeof title === 'string' ? title : undefined} className={clsx('flex min-h-0 min-w-0 flex-col', className)}>
      <div className="flex h-11 shrink-0 items-center gap-3 border-b border-line pr-1 pl-4 whitespace-nowrap">
        {typeof title === 'string' ? <h2 className="m-0 shrink-0 text-[13px] font-semibold">{title}</h2> : title}
        {meta && <span className="min-w-0 truncate text-[12px] text-mute tabular-nums">{meta}</span>}
        <span className="ml-auto flex shrink-0 items-center gap-1">{action}</span>
      </div>
      {children}
    </section>
  )
}

/** Editor tabs in a pane header (HTML / CSS / JS). */
export function EditorTabs<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T
  options: { value: T; label: string; filled: boolean }[]
  onChange: (value: T) => void
}) {
  return (
    <div role="tablist" aria-label="Editor" className="-ml-2 flex h-full items-stretch">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={o.value === value}
          onClick={() => onChange(o.value)}
          className={clsx(
            'relative flex items-center gap-1.5 px-2 text-[13px] font-semibold transition-colors duration-150',
            o.value === value ? 'text-ink' : 'text-mute hover:text-ink',
          )}
        >
          {o.label}
          {/* A dot marks tabs with code in them. */}
          {o.filled && o.value !== value && <span aria-hidden="true" className="size-1 rounded-full bg-mute" />}
          {o.value === value && <span aria-hidden="true" className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-primary" />}
        </button>
      ))}
    </div>
  )
}

/**
 * A monospace code textarea. Tab indents by two spaces and Enter keeps the
 * current line's indent, both through insertText so the browser's undo still
 * works. The value updates on every keystroke; the playgrounds debounce
 * rendering, not typing.
 */
export function CodeEditor({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
}) {
  return (
    <textarea
      aria-label={label}
      value={value}
      placeholder={placeholder}
      wrap="off"
      spellCheck={false}
      autoCorrect="off"
      autoCapitalize="off"
      autoComplete="off"
      data-gramm="false"
      onKeyDown={(e) => {
        if (e.metaKey || e.ctrlKey || e.altKey) return
        const el = e.currentTarget
        let insert: string | null = null
        if (e.key === 'Tab' && !e.shiftKey) insert = '  '
        else if (e.key === 'Enter' && !e.shiftKey && el.selectionStart === el.selectionEnd) {
          const lineStart = el.value.lastIndexOf('\n', el.selectionStart - 1) + 1
          const indent = /^[ \t]*/.exec(el.value.slice(lineStart, el.selectionStart))![0]
          if (indent) insert = '\n' + indent
        }
        if (insert === null) return
        e.preventDefault()
        // insertText keeps the edit on the undo stack; setRangeText is the fallback.
        if (!document.execCommand?.('insertText', false, insert)) {
          el.setRangeText(insert, el.selectionStart, el.selectionEnd, 'end')
          onChange(el.value)
        }
      }}
      onChange={(e) => onChange(e.target.value)}
      className="min-h-0 w-full flex-1 resize-none bg-sunken px-4 py-3 font-mono text-[13px] leading-relaxed outline-none placeholder:text-mute focus:shadow-[inset_2px_0_0_var(--primary)]"
    />
  )
}

export function RunButton({ onRun, stale }: { onRun: () => void; stale: boolean }) {
  return (
    <Button variant={stale ? 'primary' : 'ghost'} className="h-8 px-3" onClick={onRun} title="Render the code again">
      Run
    </Button>
  )
}
