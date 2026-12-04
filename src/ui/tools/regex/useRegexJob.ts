import { useEffect, useRef, useState } from 'react'
import type { ExtractOptions, MatchResult, SplitOptions } from '../../../core/regex/regex.ts'

export type RegexJob =
  | { kind: 'test'; pattern: string; flags: string; text: string; limit: number }
  | { kind: 'extract'; pattern: string; flags: string; text: string; options: ExtractOptions }
  | { kind: 'split'; pattern: string; flags: string; text: string; options: SplitOptions }

export type RegexReply = { kind: 'test'; result: MatchResult } | { kind: 'list'; items: string[] } | { kind: 'error'; message: string }

/** How long a job may run before the worker is stopped. */
const TIMEOUT_MS = 1500
/** How long a fresh worker may take to load and pick up the job. */
const LOAD_TIMEOUT_MS = 10_000

export type JobState = { status: 'idle' } | { status: 'running'; last: RegexReply | null } | { status: 'done'; reply: RegexReply } | { status: 'timeout' }

function spawn(): Worker {
  return new Worker(new URL('./regex.worker.ts', import.meta.url), { type: 'module' })
}

/**
 * Runs the job in a worker whenever it changes. A job still running after
 * TIMEOUT_MS gets its worker terminated and reports a timeout; the next job
 * starts a fresh worker. Only the latest job's reply is kept.
 */
export function useRegexJob(job: RegexJob | null): JobState {
  const worker = useRef<Worker | null>(null)
  const seq = useRef(0)
  const [state, setState] = useState<JobState>({ status: 'idle' })
  const key = job ? JSON.stringify(job) : ''

  useEffect(() => {
    if (!job) return
    const id = ++seq.current
    worker.current ??= spawn()
    const w = worker.current
    // Keep showing the previous result while the next one runs.
    setState((s) => ({ status: 'running', last: s.status === 'done' ? s.reply : s.status === 'running' ? s.last : null }))
    const stop = () => {
      if (seq.current !== id) return
      w.terminate()
      worker.current = null
      setState({ status: 'timeout' })
    }
    // Until the worker says it started, allow for loading; then the job gets TIMEOUT_MS.
    let timer = setTimeout(stop, LOAD_TIMEOUT_MS)
    const onMessage = (e: MessageEvent<(RegexReply | { kind: 'started' }) & { id: number }>) => {
      if (e.data.id !== id) return
      clearTimeout(timer)
      if (e.data.kind === 'started') {
        timer = setTimeout(stop, TIMEOUT_MS)
        return
      }
      setState({ status: 'done', reply: e.data })
    }
    w.addEventListener('message', onMessage)
    w.postMessage({ ...job, id })
    return () => {
      clearTimeout(timer)
      w.removeEventListener('message', onMessage)
    }
    // The key covers every field of the job.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  // Clear the ref too: StrictMode unmounts and remounts, and the remount must spawn a fresh worker.
  useEffect(
    () => () => {
      worker.current?.terminate()
      worker.current = null
    },
    [],
  )
  return job ? state : { status: 'idle' }
}
