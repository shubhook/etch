// Video studio, browser side: reads the frame stream from /api/video, draws
// each frame with the cursor on a canvas, and encodes the canvas to H.264
// with WebCodecs, muxed into an MP4. Nothing is uploaded; the server only
// sends pictures of the page.

import { ArrayBufferTarget, Muxer } from 'mp4-muxer'
import { cursorAt, REC_END, REC_ERROR, REC_FRAME, REC_HEADER, REC_REPEAT, type VideoHeader } from '../../core/video.ts'

/** H.264 profiles to try, best first: High 4.2 covers 1080p at 60 fps. */
const CODECS = ['avc1.64002A', 'avc1.640028', 'avc1.4D402A', 'avc1.42E02A']
/** A keyframe every two seconds, so the clip seeks well when it loops. */
const KEYFRAME_SECONDS = 2
/** 40 Mbps: about 28 Mbps is used for 1440×1080 at 60 fps. */
const MAX_BITRATE = 40_000_000
/** The macOS-style arrow, in a 24-unit box with its tip at (5, 2.5). */
const ARROW = 'M5 2.5v17.2l4.3-4.1 2.7 6.2 3-1.3-2.7-6.1h6z'

export function canEncodeVideo(): boolean {
  return typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined'
}

export async function recordVideo({
  response,
  cursor,
  signal,
  onStart,
  onFrame,
}: {
  response: Response
  cursor: boolean
  signal: AbortSignal
  /** Called once the header arrives, with the canvas the frames are drawn on (show it for a live preview). */
  onStart: (canvas: HTMLCanvasElement, header: VideoHeader) => void
  onFrame: (index: number) => void
}): Promise<Blob> {
  if (!canEncodeVideo()) throw new Error("This browser can't encode video. Use a recent Chrome, Edge or Safari.")
  if (!response.body) throw new Error('The server sent no frames.')

  const reader = response.body.getReader()
  signal.addEventListener('abort', () => void reader.cancel().catch(() => {}), { once: true })

  let header: VideoHeader | null = null
  let canvas: HTMLCanvasElement | null = null
  let ctx: CanvasRenderingContext2D | null = null
  let encoder: VideoEncoder | null = null
  let muxer: Muxer<ArrayBufferTarget> | null = null
  let encodeError: Error | null = null
  let picture: ImageBitmap | null = null
  let index = 0
  const arrow = new Path2D(ARROW)

  const start = async (h: VideoHeader) => {
    header = h
    canvas = document.createElement('canvas')
    canvas.className = 'block size-full'
    canvas.width = h.width
    canvas.height = h.height
    ctx = canvas.getContext('2d')!
    ctx.imageSmoothingQuality = 'high'
    // Sharp text needs far more than a typical video bitrate. Most frames are
    // still, so the variable-rate file stays small anyway.
    const bitrate = Math.min(MAX_BITRATE, Math.round(h.width * h.height * h.fps * 0.3))
    const config = await pickConfig(h, bitrate)
    muxer = new Muxer({ target: new ArrayBufferTarget(), video: { codec: 'avc', width: h.width, height: h.height, frameRate: h.fps }, fastStart: 'in-memory' })
    encoder = new VideoEncoder({
      output: (chunk, meta) => muxer!.addVideoChunk(chunk, meta),
      error: (e) => (encodeError = e instanceof Error ? e : new Error(String(e))),
    })
    encoder.configure(config)
    onStart(canvas, h)
  }

  const draw = async () => {
    const h = header!
    const c = ctx!
    c.fillStyle = '#000'
    c.fillRect(0, 0, h.width, h.height)
    if (picture) c.drawImage(picture, 0, 0, h.width, h.height)
    if (cursor) {
      const p = cursorAt(index / h.fps, h.hover, h.block)
      const size = 0.037 * Math.min(h.width, h.height)
      const s = size / 24
      c.save()
      c.translate(p.x * h.width - 5 * s, p.y * h.height - 2.5 * s)
      c.scale(s, s)
      c.shadowColor = 'rgb(0 0 0 / 0.35)'
      c.shadowBlur = 3 * s
      c.shadowOffsetY = 2 * s
      c.lineJoin = 'round'
      c.lineWidth = 1.6
      c.fillStyle = '#111'
      c.strokeStyle = '#fff'
      c.stroke(arrow)
      c.shadowColor = 'transparent'
      c.fill(arrow)
      c.restore()
    }
    // Let the encoder catch up before queueing more.
    while (encoder!.encodeQueueSize > 8) await new Promise((r) => encoder!.addEventListener('dequeue', r, { once: true }))
    const frame = new VideoFrame(canvas!, { timestamp: Math.round((index * 1e6) / h.fps), duration: Math.round(1e6 / h.fps) })
    encoder!.encode(frame, { keyFrame: index % (h.fps * KEYFRAME_SECONDS) === 0 })
    frame.close()
    onFrame(index)
    index++
  }

  let buf: Uint8Array<ArrayBufferLike> = new Uint8Array(0)
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      buf = concat(buf, value)
      while (buf.length >= 5) {
        const length = new DataView(buf.buffer, buf.byteOffset, buf.byteLength).getUint32(1)
        if (buf.length < 5 + length) break
        const type = buf[0]
        const payload = buf.slice(5, 5 + length)
        buf = buf.slice(5 + length)
        if (encodeError) throw encodeError
        if (type === REC_HEADER) await start(JSON.parse(new TextDecoder().decode(payload)) as VideoHeader)
        else if (type === REC_FRAME || type === REC_REPEAT) {
          if (!header) throw new Error('The server sent frames before the header.')
          if (type === REC_FRAME) {
            picture?.close()
            picture = await createImageBitmap(new Blob([payload], { type: 'image/jpeg' }))
          }
          await draw()
        } else if (type === REC_ERROR) {
          throw new Error((JSON.parse(new TextDecoder().decode(payload)) as { error: string }).error)
        } else if (type === REC_END) {
          await encoder!.flush()
          if (encodeError) throw encodeError
          muxer!.finalize()
          return new Blob([muxer!.target.buffer], { type: 'video/mp4' })
        }
      }
    }
    if (signal.aborted) throw new DOMException('Recording stopped', 'AbortError')
    throw new Error('The connection closed before the video was finished. Try again.')
  } finally {
    ;(picture as ImageBitmap | null)?.close()
    // Assigned inside start(), which TypeScript can't follow.
    const enc = encoder as VideoEncoder | null
    if (enc && enc.state !== 'closed') enc.close()
  }
}

async function pickConfig(h: VideoHeader, bitrate: number): Promise<VideoEncoderConfig> {
  for (const codec of CODECS) {
    const config: VideoEncoderConfig = { codec, width: h.width, height: h.height, bitrate, framerate: h.fps, latencyMode: 'quality', avc: { format: 'avc' } }
    const support = await VideoEncoder.isConfigSupported(config).catch(() => null)
    if (support?.supported) return config
  }
  throw new Error(`This browser can't encode ${h.width}×${h.height} H.264 video. Try a smaller aspect ratio or another browser.`)
}

function concat(a: Uint8Array<ArrayBufferLike>, b: Uint8Array<ArrayBufferLike>): Uint8Array<ArrayBufferLike> {
  if (!a.length) return b
  const out = new Uint8Array(a.length + b.length)
  out.set(a)
  out.set(b, a.length)
  return out
}
