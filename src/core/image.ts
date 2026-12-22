import type { ImageFormat } from './types.ts'

export const IMAGE_MIME: Record<ImageFormat, string> = { png: 'image/png', jpeg: 'image/jpeg', webp: 'image/webp' }

/** The output size for a width limit of `width` px. 0 keeps the original, and images are never enlarged. */
export function fitWidth(source: { width: number; height: number }, width: number): { width: number; height: number } {
  if (!width || width >= source.width) return { width: source.width, height: source.height }
  return { width, height: Math.max(1, Math.round((source.height * width) / source.width)) }
}

/** Redraws an image at a new size and encodes it. Runs in the browser; metadata such as location is dropped. */
export async function encodeImage(source: ImageBitmap, format: ImageFormat, quality: number, width: number): Promise<Blob> {
  const size = fitWidth(source, width)
  const canvas = document.createElement('canvas')
  canvas.width = size.width
  canvas.height = size.height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D is not available')
  if (format === 'jpeg') {
    // JPEG has no transparency.
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, size.width, size.height)
  }
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(source, 0, 0, size.width, size.height)
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, IMAGE_MIME[format], quality / 100))
  // A browser that can't write the format hands back a PNG.
  if (!blob || blob.type !== IMAGE_MIME[format]) throw new Error(`This browser can't write ${format.toUpperCase()} files at this size.`)
  return blob
}

export function formatBytes(n: number): string {
  if (n < 1000) return `${n} B`
  if (n < 1e6) return `${(n / 1000).toFixed(n < 1e4 ? 1 : 0)} KB`
  return `${(n / 1e6).toFixed(2)} MB`
}
