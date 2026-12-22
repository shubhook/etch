import { describe, expect, it } from 'vitest'
import { admit, handleShot } from './http.ts'
import { limitsFor, memoryLimiter, redisLimiter, visitorKey } from './limit.ts'

const TOKEN = 'secret-token'
const site = (ip = '203.0.113.5', extra: Record<string, string> = {}) =>
  new Request('https://etch.example/api/shot', { method: 'POST', headers: { 'sec-fetch-site': 'same-origin', 'x-real-ip': ip, ...extra } })
const script = (headers: Record<string, string> = {}) => new Request('https://etch.example/api/shot', { method: 'POST', headers })
const vercel = { VERCEL: '1', ETCH_TOKEN: TOKEN }

describe('admit', () => {
  it('lets the token through with no counting', async () => {
    const limiter = memoryLimiter()
    for (let i = 0; i < 30; i++) expect(await admit(script({ authorization: `Bearer ${TOKEN}` }), vercel, limiter)).toBeNull()
  })

  it('refuses a wrong token, even from the site', async () => {
    expect((await admit(site('1.1.1.1', { authorization: 'Bearer nope' }), vercel, memoryLimiter()))?.status).toBe(401)
  })

  it('refuses scripts and agents without a token', async () => {
    expect((await admit(script(), vercel, memoryLimiter()))?.status).toBe(401)
    expect((await admit(script({ 'sec-fetch-site': 'cross-site' }), vercel, memoryLimiter()))?.status).toBe(401)
  })

  it('allows the site up to the hourly limit per visitor', async () => {
    const limiter = memoryLimiter()
    const env = { ...vercel, ETCH_ANON_PER_HOUR: '3' }
    for (let i = 0; i < 3; i++) expect(await admit(site(), env, limiter)).toBeNull()
    const over = await admit(site(), env, limiter)
    expect(over?.status).toBe(429)
    expect(Number(over?.headers.get('retry-after'))).toBeGreaterThan(3000)
    expect(((await over!.json()) as { error: string }).error).toMatch(/3 an hour/)
    // Another visitor still has their own allowance.
    expect(await admit(site('198.51.100.7'), env, limiter)).toBeNull()
  })

  it('counts videos apart from captures, with their own lower limit', async () => {
    const limiter = memoryLimiter()
    for (let i = 0; i < 5; i++) expect(await admit(site(), vercel, limiter, 'video')).toBeNull()
    const over = await admit(site(), vercel, limiter, 'video')
    expect(over?.status).toBe(429)
    expect(((await over!.json()) as { error: string }).error).toMatch(/videos are limited to 5 an hour/)
    // Captures still have their own allowance.
    expect(await admit(site(), vercel, limiter)).toBeNull()
  })

  it('stops everyone once the daily total is used', async () => {
    const limiter = memoryLimiter()
    const env = { ...vercel, ETCH_ANON_PER_DAY: '2' }
    expect(await admit(site('10.0.0.1'), env, limiter)).toBeNull()
    expect(await admit(site('10.0.0.2'), env, limiter)).toBeNull()
    const over = await admit(site('10.0.0.3'), env, limiter)
    expect(over?.status).toBe(429)
    expect(((await over!.json()) as { error: string }).error).toMatch(/used up/)
  })

  it('works on Vercel without a store, still within the limits', async () => {
    const env = { ...vercel, ETCH_ANON_PER_HOUR: '1' }
    expect(await admit(site('192.0.2.77'), env)).toBeNull()
    expect((await admit(site('192.0.2.77'), env))?.status).toBe(429)
  })

  it('is off with a limit of 0', async () => {
    expect((await admit(site(), { ...vercel, ETCH_ANON_PER_HOUR: '0' }, memoryLimiter()))?.status).toBe(401)
  })

  it('stays open on your own machine without a token', async () => {
    expect(await admit(script(), {}, memoryLimiter())).toBeNull()
  })

  it('answers 503 when the store fails', async () => {
    const broken = { hit: () => Promise.reject(new Error('down')) }
    expect((await admit(site(), vercel, broken))?.status).toBe(503)
  })
})

describe('limiters', () => {
  it('memory: resets after the window', async () => {
    let t = 0
    const limiter = memoryLimiter(() => t)
    expect((await limiter.hit('k', 1, 60)).ok).toBe(true)
    expect((await limiter.hit('k', 1, 60)).ok).toBe(false)
    t = 61_000
    expect((await limiter.hit('k', 1, 60)).ok).toBe(true)
  })

  it('redis: INCR, EXPIRE NX and TTL in one pipeline', async () => {
    let sent: unknown
    const fake = (async (url: string, init: RequestInit) => {
      sent = { url, body: JSON.parse(String(init.body)), auth: (init.headers as Record<string, string>).authorization }
      return new Response(JSON.stringify([{ result: 21 }, { result: 0 }, { result: 1200 }]))
    }) as typeof fetch
    const hit = await redisLimiter('https://kv.example/', 'kv-token', fake).hit('etch:free:v:x', 20, 3600)
    expect(hit).toEqual({ ok: false, retryAfter: 1200 })
    expect(sent).toEqual({
      url: 'https://kv.example/pipeline',
      auth: 'Bearer kv-token',
      body: [['INCR', 'etch:free:v:x'], ['EXPIRE', 'etch:free:v:x', '3600', 'NX'], ['TTL', 'etch:free:v:x']],
    })
  })

  it('reads limits from the environment', () => {
    expect(limitsFor({})).toEqual({ perHour: 20, perDay: 500 })
    expect(limitsFor({ ETCH_ANON_PER_HOUR: '5', ETCH_ANON_PER_DAY: '50' })).toEqual({ perHour: 5, perDay: 50 })
  })

  it('never keeps the raw address', () => {
    const key = visitorKey(site('203.0.113.5'))
    expect(key).toMatch(/^[0-9a-f]{32}$/)
    expect(key).not.toContain('203')
    expect(visitorKey(script({ 'x-forwarded-for': '203.0.113.5, 10.0.0.1' }))).toBe(key)
  })
})

it('preserves daily quota after hourly refusals', async () => {
  const limiter = memoryLimiter()
  const env = { ...vercel, ETCH_ANON_PER_HOUR: '1', ETCH_ANON_PER_DAY: '2' }
  expect(await admit(site(), env, limiter)).toBeNull()
  expect((await admit(site(), env, limiter))?.status).toBe(429)
  expect(await admit(site('203.0.113.6'), env, limiter)).toBeNull()
})

it('returns 400 for malformed GET style JSON', async () => {
  const response = await handleShot(new Request('https://etch.example/api/shot?style=%7B'))
  expect(response.status).toBe(400)
  expect(await response.json()).toEqual({ error: 'The style parameter must be valid JSON.' })
})
