// Loads a public page in headless Chromium, picks a block by rule, crops it
// along the block's own box and draws it in a frame. No AI: the pick is the
// URL anchor, a site preset, a text match or a selector (see inpage.ts).

import { isIP } from 'node:net'
import type { BrowserContext, Page } from 'puppeteer-core'
import { getBrowser } from './browser.ts'
import { frameHtml, frameSize } from './frame.ts'
import { checkPublicUrl, InputError, isPrivateAddress } from './guard.ts'
import { inspectPage, tidyPage, type Block, type Box, type InspectResult } from './inpage.ts'
import { resolveStyle, type CaptureRequest, type PickRequest } from './options.ts'

const NAV_TIMEOUT = 25_000
/** Tallest capture, in CSS px; whole-page captures are cut off here. */
const MAX_HEIGHT = 8000

export class SelectError extends InputError {
  readonly blocks: Block[]
  constructor(message: string, blocks: Block[]) {
    super(message)
    this.blocks = blocks
  }
}

export interface CaptureResult {
  png: Uint8Array
  /** The rule that picks the same block again, e.g. "#issuecomment-123". */
  select: string
  label: string
  /** The cropped area in page CSS px, margin included. */
  box: Box
  /** Final image size in device px. */
  size: { width: number; height: number }
  framed: boolean
}

export async function capture(req: CaptureRequest): Promise<CaptureResult> {
  const url = await checkPublicUrl(req.url)
  return withPage(req, url, async (page, context) => {
    const found = await inspect(page, req, url, req.select)
    const rule = req.select.trim() || 'auto'
    let box: Box
    let select = rule
    let label = ''
    if (rule === 'page' || rule === 'viewport') {
      const view = rule === 'viewport' ? { width: req.width, height: 900 } : found.page
      box = { x: 0, y: 0, width: view.width, height: Math.min(view.height, MAX_HEIGHT) }
      label = rule === 'page' ? 'Whole page' : 'Visible area'
    } else {
      if (!found.target) throw new SelectError(found.error ?? 'Nothing selected', found.blocks)
      // A dragged area (box:...) is taken exactly as drawn.
      box = withMargin(found.target.box, rule.startsWith('box:') ? 0 : req.margin, found.page)
      // A rule the caller wrote (github:..., text:..., #id) is kept; "auto" reports what it found.
      select = rule === 'auto' ? found.target.select : rule
      label = found.target.label
    }

    const shot = await page.screenshot({ type: 'png', clip: { ...box, scale: 1 }, captureBeyondViewport: true })
    const style = resolveStyle(req.style, url)
    if (!style) return { png: shot, select, label, box, size: scaled(box, req.scale), framed: false }

    // Draw the frame in a second tab of the same throwaway context.
    const framePage = await context.newPage()
    const size = frameSize(style, box)
    await framePage.setViewport({ width: size.width, height: size.height, deviceScaleFactor: req.scale })
    const src = `data:image/png;base64,${Buffer.from(shot).toString('base64')}`
    await framePage.setContent(frameHtml(style, { src, width: box.width, height: box.height }), { waitUntil: 'load' })
    const frame = await framePage.$('#frame')
    const png = await frame!.screenshot({ type: 'png', omitBackground: style.background === 'transparent' })
    return { png, select, label, box, size: scaled(size, req.scale), framed: true }
  })
}

export async function listBlocks(req: Omit<PickRequest, 'image'> & { image?: boolean }) {
  const url = await checkPublicUrl(req.url)
  return withPage({ ...req, scale: 1 }, url, async (page) => {
    const found = await inspect(page, req, url, 'auto')
    // The block boxes are in page px, so the picture starts at the page's top left at 1x.
    const height = Math.min(found.page.height, MAX_HEIGHT)
    const image = req.image
      ? `data:image/jpeg;base64,${Buffer.from(await page.screenshot({ type: 'jpeg', quality: 80, clip: { x: 0, y: 0, width: found.page.width, height, scale: 1 }, captureBeyondViewport: true })).toString('base64')}`
      : undefined
    return {
      ...(image && { image, imageHeight: height }),
      url: page.url(),
      title: await page.title(),
      page: found.page,
      auto: found.target ? { select: found.target.select, label: found.target.label } : null,
      blocks: found.blocks.map((b, i) => ({ n: i + 1, ...roundBox(b), select: b.select, label: b.label, tag: b.tag })),
    }
  })
}

export async function withPage<T>(
  opts: { width: number; theme: 'light' | 'dark'; scale: number },
  url: URL,
  run: (page: Page, context: BrowserContext) => Promise<T>,
  /** Runs before the page loads, e.g. to add a script to every document. */
  prepare?: (page: Page) => Promise<void>,
): Promise<T> {
  const browser = await getBrowser()
  const context = await browser.createBrowserContext()
  try {
    const page = await context.newPage()
    await page.setViewport({ width: opts.width, height: 900, deviceScaleFactor: opts.scale })
    await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: opts.theme }])
    await guardRequests(page)
    await prepare?.(page)
    try {
      await page.goto(loadUrl(url), { waitUntil: 'networkidle2', timeout: NAV_TIMEOUT })
    } catch (err) {
      // Pages that never go quiet (polling, analytics) are still usable once loaded.
      const ready = await page.evaluate(() => document.readyState).catch(() => 'loading')
      if (ready === 'loading') throw new InputError(`Could not load ${url.href}: ${err instanceof Error ? err.message : String(err)}`)
    }
    return await run(page, context)
  } finally {
    await context.close().catch(() => {})
  }
}

/** Blocks the page from reaching private addresses, including by redirect. */
async function guardRequests(page: Page) {
  await page.setRequestInterception(true)
  page.on('request', (r) => {
    let u: URL
    try {
      u = new URL(r.url())
    } catch {
      return void r.continue()
    }
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return void r.continue()
    const host = u.hostname.replace(/^\[|\]$/g, '')
    if (host === 'localhost' || host.endsWith('.localhost') || (isIP(host) && isPrivateAddress(host))) return void r.abort('blockedbyclient')
    if (r.isNavigationRequest() && r.frame() === page.mainFrame()) {
      checkPublicUrl(u.href).then(
        () => r.continue(),
        () => r.abort('blockedbyclient'),
      )
      return
    }
    void r.continue()
  })
}

export async function inspect(
  page: Page,
  opts: { hideSticky: boolean; hideBanners: boolean },
  url: URL,
  rule: string,
): Promise<InspectResult> {
  await page.evaluate(async () => {
    // Lazy images below the fold would capture as blanks.
    for (const img of document.querySelectorAll('img[loading="lazy"]')) img.setAttribute('loading', 'eager')
    const pending = [...document.images].filter((i) => !i.complete)
    await Promise.race([Promise.all(pending.map((i) => new Promise((r) => i.addEventListener('loadend', r, { once: true })))), new Promise((r) => setTimeout(r, 3000))])
    await document.fonts.ready
  })
  await page.evaluate(tidyPage, { sticky: opts.hideSticky, banners: opts.hideBanners })
  return page.evaluate(inspectPage, { rule, hash: url.hash })
}

/**
 * The address to load. A plain #anchor is left off, so the page doesn't draw
 * its "targeted" highlight (GitHub outlines the linked comment in blue); the
 * anchor still picks the block. Hash routes like #/settings stay.
 */
function loadUrl(url: URL): string {
  if (!url.hash || url.hash.includes('/')) return url.href
  const u = new URL(url.href)
  u.hash = ''
  return u.href
}

function withMargin(b: Box, margin: number, page: { width: number; height: number }): Box {
  const x = Math.max(0, Math.floor(b.x - margin))
  const y = Math.max(0, Math.floor(b.y - margin))
  const right = Math.min(page.width, Math.ceil(b.x + b.width + margin))
  const bottom = Math.min(page.height, Math.ceil(b.y + b.height + margin), y + MAX_HEIGHT)
  return { x, y, width: right - x, height: bottom - y }
}

const roundBox = (b: Box): Box => ({ x: Math.round(b.x), y: Math.round(b.y), width: Math.round(b.width), height: Math.round(b.height) })
const scaled = (b: { width: number; height: number }, s: number) => ({ width: Math.round(b.width * s), height: Math.round(b.height * s) })
