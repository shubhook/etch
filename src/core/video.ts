// Video studio: the shared timeline. The server moves the real mouse along
// this path while it captures frames, and the browser draws the cursor on the
// same path when it encodes the video, so the two always agree.
// Framework-free, like the rest of src/core.

export const VIDEO_ASPECTS = ['4:3', '1:1', '4:5', '16:9', '9:16'] as const
export type VideoAspect = (typeof VIDEO_ASPECTS)[number]

/** Output size per aspect ratio, in px. Every one is at most 1080p. */
export const VIDEO_SIZES: Record<VideoAspect, { width: number; height: number }> = {
  '4:3': { width: 1440, height: 1080 },
  '1:1': { width: 1080, height: 1080 },
  '4:5': { width: 1080, height: 1350 },
  '16:9': { width: 1920, height: 1080 },
  '9:16': { width: 1080, height: 1920 },
}

export const VIDEO_FPS = [30, 60] as const
export type VideoFps = (typeof VIDEO_FPS)[number]

/** Shortest and longest hover hold, in seconds. */
export const HOVER_RANGE = [1, 4] as const
/** Share of the frame the block may take, along its tighter side. */
export const FILL_RANGE = [0.3, 0.9] as const

/** The clip's phases, in seconds. It starts and ends at rest, so it loops cleanly. */
export function phases(hover: number) {
  return { restIn: 0.9, glideIn: 0.9, hover, glideOut: 0.8, restOut: 1.2 }
}

export function duration(hover: number): number {
  const p = phases(hover)
  return p.restIn + p.glideIn + p.hover + p.glideOut + p.restOut
}

export function frameCount(hover: number, fps: number): number {
  return Math.round(duration(hover) * fps)
}

/** A point or box in frame fractions: 0..1 across and down the output frame. */
export interface FramePoint {
  x: number
  y: number
}
export interface FrameBox extends FramePoint {
  width: number
  height: number
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const mix = (a: number, b: number, t: number) => a + (b - a) * t

/**
 * Where the cursor is at time `t` (seconds): parked off the right edge, then
 * it glides onto the block, rests there while the block shows its hover
 * state, and glides back out. `block` is the block's box in the frame.
 */
export function cursorAt(t: number, hover: number, block: FrameBox): FramePoint {
  const p = phases(hover)
  const off = { x: 1.05, y: 0.86 }
  const out = { x: 1.05, y: 0.9 }
  const on = { x: block.x + block.width * 0.62, y: block.y + block.height * 0.58 }
  let s = t - p.restIn
  if (s < 0) return off
  if (s < p.glideIn) {
    const k = ease(s / p.glideIn)
    return { x: mix(off.x, on.x, k), y: mix(off.y, on.y, k) }
  }
  s -= p.glideIn
  if (s < p.hover) return on
  s -= p.hover
  if (s < p.glideOut) {
    const k = ease(s / p.glideOut)
    return { x: mix(on.x, out.x, k), y: mix(on.y, out.y, k) }
  }
  return out
}

/**
 * How the page maps onto the frame. `zoom` is output px per page CSS px; the
 * region is the part of the page the frame shows, in page CSS px, centered
 * on the block. The block takes `fill` of the frame along its tighter side,
 * but the region never gets wider or taller than the browser window.
 */
export function frameLayout(
  block: { x: number; y: number; width: number; height: number },
  size: { width: number; height: number },
  fill: number,
  viewport: { width: number; height: number },
) {
  const fit = Math.min((fill * size.width) / block.width, (fill * size.height) / block.height)
  const zoom = Math.max(fit, size.width / viewport.width, size.height / viewport.height)
  const width = size.width / zoom
  const height = size.height / zoom
  const region = {
    x: block.x + block.width / 2 - width / 2,
    y: block.y + block.height / 2 - height / 2,
    width,
    height,
  }
  return { zoom, region }
}

// ---- wire format ----
// /api/video streams records: one type byte, a 4-byte big-endian length, then
// the payload. A header (JSON) comes first, then one record per frame.

export const REC_HEADER = 1
/** A new frame: JPEG bytes. */
export const REC_FRAME = 2
/** The same picture as the frame before (no payload). */
export const REC_REPEAT = 3
/** Something went wrong mid-stream (JSON: { error }). */
export const REC_ERROR = 4
export const REC_END = 5

export interface VideoHeader {
  /** Output size of the video, px. */
  width: number
  height: number
  /** Size of each frame picture, px (smaller when the zoom is capped). */
  frameWidth: number
  frameHeight: number
  fps: number
  frames: number
  hover: number
  /** The block in frame fractions, for the cursor path. */
  block: FrameBox
  label: string
  select: string
  url: string
}
