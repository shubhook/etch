// The hooks behind the playgrounds: when the preview re-renders, and the
// console lines a run produces.

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  buildPlaygroundDoc,
  locateLine,
  runToken,
  type LogLevel,
  type PlaygroundSection,
  type PlaygroundSource,
  type RuntimeMessage,
  type SectionLines,
} from '../../../core/playground/sandbox.ts'
import { useDebounced } from '../../useDebounced.ts'

/** How long typing has to pause before the preview re-renders. */
export const RENDER_DELAY = 400
/** Console lines kept per run; older ones drop off the top. */
const CONSOLE_LIMIT = 500

export const SECTION_LABEL: Record<PlaygroundSection, string> = { html: 'HTML', css: 'CSS', js: 'JS' }

export const lineCount = (text: string) => {
  const n = text ? text.split('\n').length : 0
  return `${n.toLocaleString()} ${n === 1 ? 'line' : 'lines'}`
}

/**
 * The source the sandbox renders and the document built from it. With
 * `autoRun`, the source follows the code once typing pauses for RENDER_DELAY,
 * so the iframe reloads once per pause, not once per keystroke. Without it,
 * only `run` updates the source. `run` always reloads, even when the code is
 * unchanged (to restart an animation or a timer).
 */
export function usePlaygroundRun<S extends PlaygroundSource>(live: S, { autoRun, scripts }: { autoRun: boolean; scripts: boolean }) {
  const [debounced, flush] = useDebounced(live, RENDER_DELAY)
  const [manual, setManual] = useState(live)
  const [runs, setRuns] = useState(0)
  const source = autoRun ? debounced : manual

  // A new token per render of the document, so console lines from an earlier
  // run never mix in. Kept in state and replaced during render when the source
  // or the run count changes (React's "adjust state on change" pattern).
  const [tag, setTag] = useState(() => ({ source, runs, token: runToken() }))
  let token = tag.token
  if (tag.source !== source || tag.runs !== runs) {
    token = runToken()
    setTag({ source, runs, token })
  }
  const built = useMemo(() => buildPlaygroundDoc(source, { token, scripts }), [source, token, scripts])

  const run = useCallback(() => {
    if (autoRun) flush()
    else setManual(live)
    setRuns((n) => n + 1)
  }, [autoRun, flush, live])

  const stale = !autoRun && source !== live && !sameSource(source, live)
  return { built, token, run, stale }
}

function sameSource(a: PlaygroundSource, b: PlaygroundSource) {
  return a.html === b.html && a.css === b.css && a.js === b.js
}

export interface ConsoleEntry {
  id: number
  kind: LogLevel | 'blocked' | 'system'
  text: string
  /** Where an error was thrown, e.g. "JS 12:5". */
  where?: string
}

const NONE: ConsoleEntry[] = []

/**
 * Console lines for the current run. Messages are buffered and committed once
 * per animation frame, so a loop of console.log calls costs one React render
 * per frame instead of one per line. A new token starts an empty console.
 */
export function useConsole(token: string, lines: SectionLines) {
  const [log, setLog] = useState<{ token: string; entries: ConsoleEntry[] }>({ token, entries: [] })
  const entries = log.token === token ? log.entries : NONE
  const current = useRef(token)
  const buffer = useRef<(ConsoleEntry & { token: string })[]>([])
  const frame = useRef(0)
  const nextId = useRef(0)

  useLayoutEffect(() => {
    current.current = token
  }, [token])
  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  const push = useCallback((entry: Omit<ConsoleEntry, 'id'>) => {
    buffer.current.push({ ...entry, id: nextId.current++, token: current.current })
    if (frame.current) return
    frame.current = requestAnimationFrame(() => {
      frame.current = 0
      const tok = current.current
      const add = buffer.current.filter((e) => e.token === tok).map(({ id, kind, text, where }) => ({ id, kind, text, where }))
      buffer.current = []
      setLog((prev) => {
        const next = (prev.token === tok ? prev.entries : []).concat(add)
        return { token: tok, entries: next.length > CONSOLE_LIMIT ? next.slice(next.length - CONSOLE_LIMIT) : next }
      })
    })
  }, [])

  const clear = useCallback(() => {
    buffer.current = []
    setLog({ token: current.current, entries: [] })
  }, [])

  const onMessage = useCallback(
    (m: RuntimeMessage) => {
      switch (m.type) {
        case 'log':
          push({ kind: m.level, text: m.text })
          break
        case 'error': {
          const at = m.line ? locateLine(lines, m.line) : null
          push({ kind: 'error', text: m.text, where: at ? `${SECTION_LABEL[at.section]} ${at.line}:${m.col}` : undefined })
          break
        }
        case 'blocked':
          push({
            kind: 'blocked',
            text:
              m.directive === 'navigation'
                ? `Blocked navigation to ${m.url}. Links can't leave the playground.`
                : `Blocked ${describeDirective(m.directive)}${m.url ? ` to ${m.url}` : ''}. The playground has no network access.`,
          })
          break
        case 'clear':
          clear()
          break
        case 'limit':
          push({ kind: 'system', text: 'This run logged too many messages, so etch stopped showing new ones. Run again to reset.' })
          break
      }
    },
    [lines, push, clear],
  )

  return { entries, onMessage, push, clear }
}

function describeDirective(d: string) {
  if (d.startsWith('connect')) return 'a request'
  if (d.startsWith('img')) return 'an image'
  if (d.startsWith('font')) return 'a font'
  if (d.startsWith('style')) return 'a stylesheet'
  if (d.startsWith('script')) return 'a script'
  if (d.startsWith('media')) return 'media'
  if (d.startsWith('frame') || d.startsWith('child')) return 'a frame'
  if (d.startsWith('worker')) return 'a worker'
  return `a ${d} load`
}

export function consoleText(entries: ConsoleEntry[]): string {
  return entries.map((e) => (e.kind === 'log' ? e.text : `[${e.kind}] ${e.text}${e.where ? ` (${e.where})` : ''}`)).join('\n')
}
