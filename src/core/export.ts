// The one export pipeline every tool calls into: downloads, rasterizing,
// and clipboard writes. Browser-only (uses DOM, canvas, Clipboard API).

// html-to-image loads on the first image export (see nodeToPngBlob).
import type { toBlob as htmlToBlob } from 'html-to-image'

type HtmlToImageOptions = NonNullable<Parameters<typeof htmlToBlob>[1]>

// ---- downloads ----

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
  // Give the browser a tick to start the download before revoking.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function downloadText(text: string, filename: string, mime = 'text/plain'): void {
  downloadBlob(new Blob([text], { type: `${mime};charset=utf-8` }), filename)
}

export function downloadSvg(svg: string, filename: string): void {
  downloadText(svg, filename, 'image/svg+xml')
}

// ---- rasterizing ----

export interface RasterOptions {
  /** Output pixels per SVG/CSS pixel. Defaults to 2 for crisp output on HiDPI screens. */
  scale?: number
  /** Fill behind transparent areas. Omit for a transparent PNG. */
  background?: string
}

/** Read width/height from the root <svg> element, falling back to viewBox. */
export function svgSize(svg: string): { width: number; height: number } {
  const root = /<svg\b[^>]*>/i.exec(svg)?.[0] ?? ''
  const attr = (name: string) => {
    const m = new RegExp(`\\s${name}="([\\d.]+)(px)?"`, 'i').exec(root)
    return m ? Number(m[1]) : undefined
  }
  let width = attr('width')
  let height = attr('height')
  if (width === undefined || height === undefined) {
    const vb = /viewBox="[\d.-]+[\s,]+[\d.-]+[\s,]+([\d.]+)[\s,]+([\d.]+)"/i.exec(root)
    width ??= vb ? Number(vb[1]) : 300
    height ??= vb ? Number(vb[2]) : 150
  }
  return { width, height }
}

/** Rasterize an SVG string to PNG through an offscreen <img> and <canvas>. */
export async function svgToPngBlob(svg: string, options: RasterOptions = {}): Promise<Blob> {
  const { scale = 2, background } = options
  const { width, height } = svgSize(svg)

  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }))
  try {
    const img = new Image()
    img.decoding = 'async'
    img.src = url
    await img.decode()

    const canvas = document.createElement('canvas')
    canvas.width = Math.round(width * scale)
    canvas.height = Math.round(height * scale)
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas 2D context unavailable')

    if (background) {
      ctx.fillStyle = background
      ctx.fillRect(0, 0, canvas.width, canvas.height)
    }
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    return await canvasToBlob(canvas)
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Snapshot a rendered DOM node to PNG (used by code-to-image). */
export async function nodeToPngBlob(
  node: HTMLElement,
  options: RasterOptions & Omit<HtmlToImageOptions, 'pixelRatio' | 'backgroundColor'> = {},
): Promise<Blob> {
  const { scale = 2, background, ...rest } = options
  const { toBlob } = await import('html-to-image')
  const blob = await toBlob(node, {
    pixelRatio: scale,
    backgroundColor: background,
    cacheBust: true,
    ...rest,
  })
  if (!blob) throw new Error('Failed to render image')
  return blob
}

function canvasToBlob(canvas: HTMLCanvasElement, type = 'image/png'): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Canvas export failed'))), type)
  })
}

// ---- clipboard ----

export function canCopyImages(): boolean {
  return typeof ClipboardItem !== 'undefined' && !!navigator.clipboard?.write
}

/**
 * Copy an image to the clipboard. Accepts a promise so callers can start the
 * write synchronously inside the click handler; Safari drops the user-gesture
 * permission if the write happens after an await.
 */
export async function copyBlobToClipboard(
  blob: Blob | Promise<Blob>,
  type = 'image/png',
): Promise<void> {
  if (!canCopyImages()) throw new Error('This browser cannot copy images to the clipboard')
  await navigator.clipboard.write([new ClipboardItem({ [type]: blob })])
}

/** Copy plain text, plus an HTML flavor when given (rich paste into docs/email). */
export async function copyTextToClipboard(text: string, html?: string): Promise<void> {
  if (html && typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
    await navigator.clipboard.write([
      new ClipboardItem({
        'text/plain': new Blob([text], { type: 'text/plain' }),
        'text/html': new Blob([html], { type: 'text/html' }),
      }),
    ])
    return
  }
  await navigator.clipboard.writeText(text)
}
