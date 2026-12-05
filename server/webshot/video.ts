// Video studio: records one block of a public page while a cursor moves onto
// it and rests there, so the clip shows the block's hover animation.
//
// The page's clock (performance.now, Date.now, requestAnimationFrame) is
// replaced before it loads. It runs normally while the page loads, then it
// freezes and only moves forward 1/fps per frame, with CSS transitions and
// Web Animations pinned to it. So every frame is evenly spaced however long a
// screenshot takes, and the clip plays back smoothly.
//
// Frames are streamed as they are taken (see the wire format in
// src/core/video.ts). The browser draws the cursor and encodes the MP4; this
// side only moves the real mouse so the page shows its hover state.

import {
  cursorAt,
  frameCount,
  frameLayout,
  REC_END,
  REC_ERROR,
  REC_FRAME,
  REC_HEADER,
  REC_REPEAT,
  VIDEO_SIZES,
  type VideoHeader,
} from '../../src/core/video.ts'
import { inspect, SelectError, withPage } from './capture.ts'
import { checkPublicUrl, InputError } from './guard.ts'
import type { VideoRequest } from './options.ts'

/** api/video.ts may run for 300 s (vercel.json); stop recording before that, with a clear error. */
const BUDGET_MS = 280_000
/**
 * Highest pixel density of a frame. The frame never has more pixels than the
 * video, so this only matters for tiny blocks, which past it are scaled up.
 */
const MAX_DENSITY = 6
const VIEWPORT_HEIGHT = 900
/** Frames run before recording, so fonts, images and entrance animations settle. */
const SETTLE_FRAMES = 30
/**
 * JPEG quality of a frame. At 95 a frame is visually lossless (about 51 dB
 * against PNG) at a tenth of the size; the H.264 encode loses far more.
 */
const QUALITY = 95

/**
 * Loads the page and finds the block. Resolves once frames are about to
 * start, with a stream of records; rejects (InputError, SelectError) when the
 * page or the block can't be used, so the caller can answer with a plain
 * JSON error instead of a broken stream.
 */
export async function startVideo(req: VideoRequest): Promise<{ stream: ReadableStream<Uint8Array>; header: VideoHeader }> {
  const started = Date.now()
  const url = await checkPublicUrl(req.url)
  const rule = req.select.trim() || 'auto'
  if (rule === 'page' || rule === 'viewport') throw new InputError('Pick one block of the page to record, not the whole page.')

  let controller!: ReadableStreamDefaultController<Uint8Array>
  let cancelled = false
  const stream = new ReadableStream<Uint8Array>({
    start: (c) => void (controller = c),
    cancel: () => void (cancelled = true),
  })
  const send = (type: number, payload: Uint8Array = new Uint8Array(0)) => {
    if (cancelled) return
    const head = new Uint8Array(5)
    head[0] = type
    new DataView(head.buffer).setUint32(1, payload.length)
    controller.enqueue(head)
    if (payload.length) controller.enqueue(payload)
  }
  const text = (value: unknown) => new TextEncoder().encode(JSON.stringify(value))

  return new Promise((resolve, reject) => {
    let streaming = false
    withPage(
      { width: req.width, theme: req.theme, scale: 1 },
      url,
      async (page) => {
        const found = await inspect(page, req, url, rule)
        if (!found.target) throw new SelectError(found.error ?? 'Nothing selected', found.blocks)
        let box = found.target.box
        const size = VIDEO_SIZES[req.aspect]
        const view = { width: req.width, height: VIEWPORT_HEIGHT }
        const { zoom, region } = frameLayout(box, size, req.fill, view)

        // Mark the block (and with "Only the block", hide the rest). A dragged
        // area (box:...) is no element, so it records with the page around it.
        const marked = await page.evaluate(isolateBlock, box, req.isolate)
        const isolated = req.isolate && marked

        // Bring the block to the middle of the window, through every container
        // that scrolls on the way (some pages scroll a <main>, not the window),
        // then measure where it landed. From here on, boxes are in window px.
        const seen = await page.evaluate(scrollToBlock, box)
        const ideal = { x: seen.x + region.x - box.x, y: seen.y + region.y - box.y }
        // The frame can't reach past the window; near a page edge it stops short.
        const clip = {
          x: Math.min(Math.max(ideal.x, 0), Math.max(0, view.width - region.width)),
          y: Math.min(Math.max(ideal.y, 0), Math.max(0, view.height - region.height)),
          width: region.width,
          height: region.height,
        }
        // Then the block would sit off-center. With the rest of the page hidden,
        // the block itself can move back to the center; the backgrounds behind
        // it stay put. (The CSS translate property, so the block's own
        // transforms still apply.)
        const shift = { x: clip.x - ideal.x, y: clip.y - ideal.y }
        if (isolated && (Math.abs(shift.x) > 0.5 || Math.abs(shift.y) > 0.5)) {
          await page.evaluate((s) => {
            const el = document.querySelector<HTMLElement>('[data-etch-block]')
            el?.style.setProperty('translate', `${s.x}px ${s.y}px`, 'important')
          }, shift)
          seen.x += shift.x
          seen.y += shift.y
        }

        // Device metrics belong to a CDP session, and Chrome renders with the
        // newest session's. So the pixel density is set on the session that
        // takes the screenshots; page.setViewport() would not reach it.
        const cdp = await page.createCDPSession()
        const density = Math.min(zoom, MAX_DENSITY)
        await cdp.send('Emulation.setDeviceMetricsOverride', { ...view, deviceScaleFactor: density, mobile: false })
        const frameWidth = Math.round(clip.width * density)
        const frameHeight = Math.round(clip.height * density)

        const block = {
          x: (seen.x - clip.x) / clip.width,
          y: (seen.y - clip.y) / clip.height,
          width: seen.width / clip.width,
          height: seen.height / clip.height,
        }
        const frames = frameCount(req.hover, req.fps)
        const header: VideoHeader = {
          ...size,
          frameWidth,
          frameHeight,
          fps: req.fps,
          frames,
          hover: req.hover,
          block,
          label: found.target.label,
          select: rule === 'auto' ? found.target.select : rule,
          url: page.url(),
        }

        streaming = true
        resolve({ stream, header })
        send(REC_HEADER, text(header))

        const mouseTo = async (p: { x: number; y: number }) => {
          const x = Math.min(view.width - 1, Math.max(0, clip.x + p.x * clip.width))
          const y = Math.min(view.height - 1, Math.max(0, clip.y + p.y * clip.height))
          await page.mouse.move(x, y)
        }
        const step = 1000 / req.fps
        await mouseTo(cursorAt(0, req.hover, block))
        await page.evaluate(() => (window as unknown as ClockWindow).__etchClock.freeze())
        for (let i = 0; i < SETTLE_FRAMES; i++) await page.evaluate((dt) => (window as unknown as ClockWindow).__etchClock.advance(dt), step)

        let last = ''
        let lastPoint = ''
        // A frame needs a screenshot when the mouse moved (the hover state may
        // change) or the page was animating; otherwise it repeats the last one.
        // Rests and the hover hold cost almost nothing this way.
        let stale = true
        for (let f = 0; f < frames; f++) {
          if (cancelled) return
          if (Date.now() - started > BUDGET_MS) {
            throw new Error(`Recording took too long (${f} of ${frames} frames). Try 30 fps or a shorter hover.`)
          }
          const p = cursorAt(f / req.fps, req.hover, block)
          const key = `${p.x.toFixed(4)},${p.y.toFixed(4)}`
          if (key !== lastPoint) {
            await mouseTo(p)
            stale = true
          }
          lastPoint = key
          const moving = await page.evaluate((dt) => (window as unknown as ClockWindow).__etchClock.advance(dt), step)
          if (!moving && !stale) {
            send(REC_REPEAT)
            continue
          }
          stale = moving
          const { data } = (await cdp.send('Page.captureScreenshot', {
            format: 'jpeg',
            quality: QUALITY,
            // CDP wants the clip in page coordinates, not window ones.
            clip: { ...clip, x: clip.x + seen.scrollX, y: clip.y + seen.scrollY, scale: 1 },
            captureBeyondViewport: false,
            optimizeForSpeed: true,
          })) as { data: string }
          // Still frames (before the cursor arrives, while it rests) are sent once.
          if (data === last) send(REC_REPEAT)
          else send(REC_FRAME, Buffer.from(data, 'base64'))
          last = data
        }
        send(REC_END)
        if (!cancelled) controller.close()
      },
      (page) => page.evaluateOnNewDocument(CLOCK).then(() => {}),
    ).catch((err: unknown) => {
      if (!streaming) return reject(err)
      console.error(err)
      send(REC_ERROR, text({ error: err instanceof Error ? err.message : String(err) }))
      if (!cancelled) controller.close()
    })
  })
}

interface ClockWindow {
  /** advance() says whether anything moved: animation frames ran or an animation is still playing. */
  __etchClock: { freeze(): void; advance(ms: number): boolean }
}

/**
 * The page clock. Real time until freeze(); after that, time moves only on
 * advance(ms), which also runs the queued animation frames and sets every CSS
 * transition and Web Animation to the new time. It returns false when nothing
 * on the page can have changed, so the frame needs no new screenshot.
 */
const CLOCK = `(() => {
  const realNow = performance.now.bind(performance)
  const realDate = Date.now
  const realRaf = window.requestAnimationFrame.bind(window)
  const realCancel = window.cancelAnimationFrame.bind(window)
  const FIRST = 1e9
  let frozen = false, now = 0, epoch = 0, queue = [], id = FIRST
  performance.now = () => (frozen ? now : realNow())
  Date.now = () => (frozen ? epoch + now : realDate())
  window.requestAnimationFrame = (cb) => {
    if (!frozen) return realRaf(cb)
    queue.push([++id, cb])
    return id
  }
  window.cancelAnimationFrame = (h) => {
    if (h > FIRST) queue = queue.filter(([i]) => i !== h)
    else realCancel(h)
  }
  const begun = new WeakMap()
  Object.defineProperty(window, '__etchClock', {
    value: {
      freeze() {
        now = realNow()
        epoch = realDate() - now
        frozen = true
      },
      advance(ms) {
        now += ms
        const run = queue
        queue = []
        for (const [, cb] of run) {
          try { cb(now) } catch (e) { console.error(e) }
        }
        let busy = run.length > 0
        for (const a of document.getAnimations()) {
          // Scroll-driven animations follow the scroll position, not time.
          if (a.timeline && !(a.timeline instanceof DocumentTimeline)) continue
          if (!begun.has(a)) begun.set(a, now - (Number(a.currentTime) || 0))
          try {
            a.pause()
            a.currentTime = now - begun.get(a)
            if (a.currentTime < (a.effect ? a.effect.getComputedTiming().endTime : 0)) busy = true
          } catch (e) {}
        }
        return busy
      },
    },
  })
})()`

/**
 * Finds the block's element by its box and marks it [data-etch-block]. With
 * hide, also hides everything but the block: every sibling of the block and
 * of each of its ancestors. The ancestors stay, so the backgrounds behind the
 * block still show. Runs in the page; false when no element has that box.
 */
function isolateBlock(box: { x: number; y: number; width: number; height: number }, hide: boolean): boolean {
  let best: Element | null = null
  let bestDiff = Infinity
  for (const el of document.body.querySelectorAll('*')) {
    const r = el.getBoundingClientRect()
    const diff = Math.abs(r.left + scrollX - box.x) + Math.abs(r.top + scrollY - box.y) + Math.abs(r.width - box.width) + Math.abs(r.height - box.height)
    if (diff < bestDiff) {
      bestDiff = diff
      best = el
    }
  }
  if (!best || bestDiff > 4) return false
  best.setAttribute('data-etch-block', '')
  if (!hide) return true
  for (let el: Element = best; el.parentElement; el = el.parentElement) {
    for (const sibling of el.parentElement.children) {
      if (sibling !== el && sibling instanceof HTMLElement) sibling.style.setProperty('visibility', 'hidden', 'important')
    }
    // The block may be moved to the center later (translate); an ancestor
    // that clips its overflow (a card column, a carousel) would cut it off.
    // Containers that scroll keep their clip: scrollToBlock() scrolls them.
    const parent = el.parentElement
    const cs = getComputedStyle(parent)
    const clips = /hidden|clip/.test(cs.overflowX + cs.overflowY) && !/auto|scroll/.test(cs.overflowX + cs.overflowY)
    if (clips && parent !== document.body && parent !== document.documentElement) {
      parent.style.setProperty('overflow', 'visible', 'important')
      parent.style.setProperty('clip-path', 'none', 'important')
      parent.style.setProperty('contain', 'none', 'important')
    }
  }
  return true
}

/**
 * Scrolls the marked block (or, for a dragged area, the window) so the block
 * sits in the middle of the window, and returns where it is now, in window px,
 * with the window's scroll offset.
 * scrollIntoView also scrolls any container between the block and the window.
 */
function scrollToBlock(box: { x: number; y: number; width: number; height: number }) {
  const el = document.querySelector('[data-etch-block]')
  if (el) {
    el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' })
    const r = el.getBoundingClientRect()
    return { x: r.left, y: r.top, width: r.width, height: r.height, scrollX, scrollY }
  }
  window.scrollTo({ left: 0, top: box.y + box.height / 2 - innerHeight / 2, behavior: 'instant' })
  return { x: box.x - scrollX, y: box.y - scrollY, width: box.width, height: box.height, scrollX, scrollY }
}
