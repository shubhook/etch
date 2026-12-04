// Runs regex jobs off the main thread so a pattern with catastrophic
// backtracking can be stopped (the page terminates this worker on timeout).

import { extractMatches, findMatches, splitText } from '../../../core/regex/regex.ts'
import type { RegexJob, RegexReply } from './useRegexJob.ts'

self.onmessage = (e: MessageEvent<RegexJob & { id: number }>) => {
  const job = e.data
  // The page starts its timeout from here, so loading the worker doesn't count.
  self.postMessage({ kind: 'started', id: job.id })
  let reply: RegexReply
  try {
    if (job.kind === 'test') reply = { kind: 'test', result: findMatches(job.pattern, job.flags, job.text, job.limit) }
    else if (job.kind === 'extract') reply = { kind: 'list', items: extractMatches(job.pattern, job.flags, job.text, job.options) }
    else reply = { kind: 'list', items: splitText(job.text, job.pattern, job.flags, job.options) }
  } catch (err) {
    reply = { kind: 'error', message: err instanceof Error ? err.message : String(err) }
  }
  self.postMessage({ ...reply, id: job.id })
}
