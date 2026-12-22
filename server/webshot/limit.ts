// Free captures for visitors of the etch site, without a token, within limits:
// ETCH_ANON_PER_HOUR per visitor (default 20) and ETCH_ANON_PER_DAY in total
// (default 500). The counts live in Upstash Redis (its REST API, the env vars
// the Vercel integration sets), because each function call may run on a fresh
// instance. Visitors are counted by a hash of their IP address, never the
// address itself. Videos have their own, lower limits: ETCH_ANON_VIDEOS_PER_HOUR
// (default 5) and ETCH_ANON_VIDEOS_PER_DAY (default 50). Without a store, each
// function instance counts in its own memory: free captures work, but the
// limits are per instance, so add Redis for exact ones.

import { createHash } from 'node:crypto'

export interface Hit {
  ok: boolean
  /** Seconds until the window resets. */
  retryAfter: number
}

export interface Limiter {
  /** Counts one call against `key` and says whether it is within `limit` for the window. */
  hit(key: string, limit: number, windowSeconds: number): Promise<Hit>
}

/** Counts in Upstash Redis: INCR, start the expiry on the first hit, read the TTL. */
export function redisLimiter(url: string, token: string, fetchImpl: typeof fetch = fetch): Limiter {
  return {
    async hit(key, limit, windowSeconds) {
      const res = await fetchImpl(`${url.replace(/\/$/, '')}/pipeline`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify([
          ['INCR', key],
          ['EXPIRE', key, String(windowSeconds), 'NX'],
          ['TTL', key],
        ]),
      })
      if (!res.ok) throw new Error(`Rate limit store answered ${res.status}`)
      const [count, , ttl] = (await res.json()) as { result: number }[]
      return { ok: count.result <= limit, retryAfter: Math.max(1, ttl.result) }
    },
  }
}

/** Counts in this process only. */
export function memoryLimiter(now: () => number = Date.now): Limiter {
  const counts = new Map<string, { count: number; resetAt: number }>()
  return {
    async hit(key, limit, windowSeconds) {
      const t = now()
      let entry = counts.get(key)
      if (!entry || entry.resetAt <= t) {
        entry = { count: 0, resetAt: t + windowSeconds * 1000 }
        counts.set(key, entry)
      }
      entry.count++
      return { ok: entry.count <= limit, retryAfter: Math.max(1, Math.ceil((entry.resetAt - t) / 1000)) }
    },
  }
}

type Env = Record<string, string | undefined>

let local: Limiter | undefined

/** The store for this deployment, or this process's memory when it has none. */
export function limiterFor(env: Env): Limiter {
  const url = env.KV_REST_API_URL ?? env.UPSTASH_REDIS_REST_URL
  const token = env.KV_REST_API_TOKEN ?? env.UPSTASH_REDIS_REST_TOKEN
  if (url && token) return redisLimiter(url, token)
  return (local ??= memoryLimiter())
}

/** What a free call costs: a capture (shot or block list), or a video, which runs a browser about ten times longer. */
export type FreeKind = 'capture' | 'video'

export function limitsFor(env: Env, kind: FreeKind = 'capture') {
  const num = (v: string | undefined, fallback: number) => (v !== undefined && Number.isFinite(Number(v)) ? Number(v) : fallback)
  if (kind === 'video') return { perHour: num(env.ETCH_ANON_VIDEOS_PER_HOUR, 5), perDay: num(env.ETCH_ANON_VIDEOS_PER_DAY, 50) }
  return { perHour: num(env.ETCH_ANON_PER_HOUR, 20), perDay: num(env.ETCH_ANON_PER_DAY, 500) }
}

/** The caller's address as Vercel reports it, hashed so the store never holds it. */
export function visitorKey(req: Request): string {
  const ip = req.headers.get('x-real-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown'
  return createHash('sha256').update(`etch:${ip}`).digest('hex').slice(0, 32)
}
