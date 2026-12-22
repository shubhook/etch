// Web-standard (Request -> Response) handlers for the capture endpoints, used
// by the Vercel functions in api/ and by the Vite dev server.
//
//   GET|POST /api/shot    -> image/png
//   GET|POST /api/blocks  -> JSON list of blocks a capture can select
//   POST     /api/video   -> a stream of frames for Video studio (see src/core/video.ts)
//   POST     /api/mcp     -> MCP (streamable HTTP, stateless) with the same two tools
//
// With `Authorization: Bearer $ETCH_TOKEN` there are no limits. Without it,
// /api/shot and /api/blocks still answer the etch site itself (same-origin
// browser requests), within the free limits in limit.ts. MCP always needs
// the token.

import { timingSafeEqual } from 'node:crypto'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import { z } from 'zod'
import { capture, listBlocks, SelectError } from './capture.ts'
import { InputError } from './guard.ts'
import { limiterFor, limitsFor, visitorKey, type FreeKind, type Limiter } from './limit.ts'
import { BLOCK_FIELDS, BlocksRequest, CAPTURE_FIELDS, CaptureRequest, PickRequest, VideoRequest } from './options.ts'
import { startVideo } from './video.ts'

/**
 * Sent in pieces. Vercel refuses a plain function response over 4.5 MB, which
 * a tall page or a sharp capture passes; a streamed one has no such limit.
 */
const streamed = (bytes: Uint8Array): ReadableStream<Uint8Array> => {
  let at = 0
  return new ReadableStream({
    pull(c) {
      if (at >= bytes.length) return c.close()
      c.enqueue(bytes.subarray(at, (at += 256 * 1024)))
    },
  })
}

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body, null, 2), { status, headers: { 'content-type': 'application/json', ...headers } })

/** null when the request may go on, else the error response. */
export function checkAuth(req: Request, env: Env = process.env): Response | null {
  const token = env.ETCH_TOKEN
  if (!token) {
    // Without a token the endpoints only run on your own machine.
    if (env.VERCEL) return json({ error: 'Set ETCH_TOKEN in the project environment to use the capture API.' }, 503)
    return null
  }
  const given = req.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1] ?? ''
  const a = Buffer.from(given)
  const b = Buffer.from(token)
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return json({ error: 'Missing or wrong token. Send Authorization: Bearer <ETCH_TOKEN>.' }, 401, { 'www-authenticate': 'Bearer' })
  }
  return null
}

type Env = Record<string, string | undefined>

/**
 * null when the request may go on, else the error response. The token gets
 * through with no limit. A request without one is a free capture: only from
 * the etch site in a browser (Sec-Fetch-Site: same-origin), and counted per
 * visitor and per day. Browsers set that header and pages can't fake it;
 * a script can, which is why the counts are the real cap.
 */
export async function admit(
  req: Request,
  env: Env = process.env,
  limiter: Limiter = limiterFor(env),
  kind: FreeKind = 'capture',
): Promise<Response | null> {
  const hasToken = /^Bearer\s+\S/i.test(req.headers.get('authorization') ?? '')
  if (hasToken || (env.ETCH_TOKEN && req.headers.get('sec-fetch-site') !== 'same-origin')) return checkAuth(req, env)
  // Your own machine without a token: open, as before.
  if (!env.ETCH_TOKEN && !env.VERCEL) return null
  if (req.headers.get('sec-fetch-site') !== 'same-origin') return checkAuth(req, env)

  const { perHour, perDay } = limitsFor(env, kind)
  const noun = kind === 'video' ? 'videos' : 'captures'
  const prefix = kind === 'video' ? 'etch:free:video' : 'etch:free'
  if (perHour <= 0 || perDay <= 0) {
    return json({ error: `Free ${noun} are off on this deployment. Add an access token in the Export tab.` }, 401)
  }
  try {
    const visitor = await limiter.hit(`${prefix}:v:${visitorKey(req)}`, perHour, 3600)
    const over = visitor.ok ? await limiter.hit(`${prefix}:day`, perDay, 86400) : visitor
    if (!over.ok) {
      const wait = over.retryAfter < 120 ? `${over.retryAfter} seconds` : `${Math.ceil(over.retryAfter / 60)} minutes`
      const which = !visitor.ok ? `Free ${noun} are limited to ${perHour} an hour` : `Today's free ${noun} are used up`
      return json({ error: `${which}. Try again in ${wait}, or add an access token in the Export tab.` }, 429, { 'retry-after': String(over.retryAfter) })
    }
  } catch (err) {
    console.error(err)
    return json({ error: `Free ${noun} are unavailable right now. Try again later.` }, 503)
  }
  return null
}

/** Reads the options from a JSON body (POST) or the query string (GET). */
async function readInput(req: Request): Promise<Record<string, unknown>> {
  if (req.method === 'POST') {
    try {
      return (await req.json()) as Record<string, unknown>
    } catch {
      throw new InputError('The body must be JSON.')
    }
  }
  const out: Record<string, unknown> = {}
  for (const [k, v] of new URL(req.url).searchParams) {
    if (k === 'token') continue
    if (/^(width|margin|scale)$/.test(k)) out[k] = Number(v)
    else if (/^hide/.test(k)) out[k] = v !== 'false' && v !== '0'
    else if (k === 'style' && v.startsWith('{')) {
      try {
        out[k] = JSON.parse(v)
      } catch {
        throw new InputError('The style parameter must be valid JSON.')
      }
    } else out[k] = v
  }
  return out
}

function errorResponse(err: unknown): Response {
  if (err instanceof z.ZodError) return json({ error: 'Invalid options', issues: err.issues.map((i) => `${i.path.join('.')}: ${i.message}`) }, 400)
  if (err instanceof SelectError) {
    return json({ error: err.message, hint: 'Pass one of these as "select".', blocks: err.blocks.slice(0, 40).map(blockLine) }, 422)
  }
  if (err instanceof InputError) return json({ error: err.message }, 400)
  console.error(err)
  return json({ error: err instanceof Error ? err.message : String(err) }, 500)
}

const blockLine = (b: { select: string; label: string; width: number; height: number }) => ({
  select: b.select,
  label: b.label,
  size: `${Math.round(b.width)}x${Math.round(b.height)}`,
})

export async function handleShot(req: Request): Promise<Response> {
  if (req.method !== 'GET' && req.method !== 'POST') return json({ error: 'Use GET or POST' }, 405)
  const denied = await admit(req)
  if (denied) return denied
  try {
    const opts = CaptureRequest.parse(await readInput(req))
    const shot = await capture(opts)
    return new Response(streamed(shot.png), {
      headers: {
        'content-type': 'image/png',
        'cache-control': 'no-store',
        // Header values must be Latin-1, so the label is URI-encoded.
        'x-etch-select': encodeURIComponent(shot.select),
        'x-etch-label': encodeURIComponent(shot.label),
        'x-etch-size': `${shot.size.width}x${shot.size.height}`,
      },
    })
  } catch (err) {
    return errorResponse(err)
  }
}

export async function handleBlocks(req: Request): Promise<Response> {
  if (req.method !== 'GET' && req.method !== 'POST') return json({ error: 'Use GET or POST' }, 405)
  const denied = await admit(req)
  if (denied) return denied
  try {
    const found = await listBlocks(PickRequest.parse(await readInput(req)))
    return new Response(streamed(new TextEncoder().encode(JSON.stringify(found))), { headers: { 'content-type': 'application/json' } })
  } catch (err) {
    return errorResponse(err)
  }
}

/**
 * Video studio: answers with a stream of frames (application/octet-stream)
 * once the page has loaded and the block is found; errors before that are
 * plain JSON, like the other routes.
 */
export async function handleVideo(req: Request): Promise<Response> {
  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405)
  const denied = await admit(req, process.env, limiterFor(process.env), 'video')
  if (denied) return denied
  try {
    const { stream } = await startVideo(VideoRequest.parse(await readInput(req)))
    return new Response(stream, { headers: { 'content-type': 'application/octet-stream', 'cache-control': 'no-store' } })
  } catch (err) {
    return errorResponse(err)
  }
}

export async function handleMcp(req: Request): Promise<Response> {
  const denied = checkAuth(req)
  if (denied) return denied
  // Stateless: a fresh server and transport per request, JSON responses.
  const server = createCaptureServer()
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true })
  await server.connect(transport)
  try {
    return await transport.handleRequest(req)
  } finally {
    void server.close()
  }
}

export function createCaptureServer(): McpServer {
  const server = new McpServer({ name: 'etch-webshot', version: '0.1.0' })

  server.registerTool(
    'capture_webpage',
    {
      description:
        'Screenshot one block of a public web page (a GitHub comment, an issue body, a code block, a card) cropped along its own border, ' +
        'framed for a social post, as a PNG. Pick the block with "select"; a URL with an #anchor (e.g. #issuecomment-123) picks that block on its own. ' +
        'If the rule matches nothing, the error lists the blocks on the page.',
      inputSchema: CAPTURE_FIELDS,
    },
    async (args) => {
      try {
        const shot = await capture(CaptureRequest.parse(args))
        return {
          content: [
            { type: 'image' as const, data: Buffer.from(shot.png).toString('base64'), mimeType: 'image/png' },
            {
              type: 'text' as const,
              text: `Captured "${shot.label}" (${shot.size.width}x${shot.size.height} px${shot.framed ? ', framed' : ''}). select: ${shot.select}`,
            },
          ],
        }
      } catch (err) {
        return toolError(err)
      }
    },
  )

  server.registerTool(
    'list_webpage_blocks',
    {
      description:
        'List the content blocks on a public web page (bordered cards, code blocks, tables, articles) with the "select" rule for each, ' +
        'to choose what capture_webpage should crop.',
      inputSchema: BLOCK_FIELDS,
    },
    async (args) => {
      try {
        const r = await listBlocks(BlocksRequest.parse(args))
        const lines = r.blocks.map((b) => `${b.n}. ${b.label} [${b.width}x${b.height}] select: ${b.select.length > 80 ? `block:${b.n}` : b.select}`)
        const auto = r.auto ? `auto picks: ${r.auto.label} (${r.auto.select})` : 'auto picks nothing on this page'
        return { content: [{ type: 'text' as const, text: [`${r.title}`, r.url, auto, '', ...lines].join('\n') }] }
      } catch (err) {
        return toolError(err)
      }
    },
  )

  return server
}

function toolError(err: unknown) {
  let text = err instanceof Error ? err.message : String(err)
  if (err instanceof z.ZodError) text = err.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('\n')
  if (err instanceof SelectError) {
    text += '\n\nBlocks on the page (pass one as "select"):\n' + err.blocks.slice(0, 40).map((b, i) => `${i + 1}. ${b.label} select: ${b.select.length > 80 ? `block:${i + 1}` : b.select}`).join('\n')
  }
  return { content: [{ type: 'text' as const, text }], isError: true }
}
