import qrcode from 'qrcode-generator'
import type { QrState } from './types.ts'

const utf8 = new TextEncoder()
qrcode.stringToBytes = (s) => [...utf8.encode(s)]

/** The code as a square of dark and light modules. Throws when the text is too long for a QR code. */
export function qrModules(text: string, level: QrState['level']): boolean[][] {
  const qr = qrcode(0, level)
  qr.addData(text)
  try {
    qr.make()
  } catch {
    throw new Error('This text is too long for a QR code. Shorten it or lower the error correction.')
  }
  const n = qr.getModuleCount()
  return Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => qr.isDark(y, x)))
}

/** One path for every dark module, so the SVG stays small and has no seams. `fg` and `bg` must be plain colors. */
export function qrSvg({ text, level, margin, fg, bg, size }: Pick<QrState, 'text' | 'level' | 'margin' | 'fg' | 'bg' | 'size'>): string {
  const rows = qrModules(text, level)
  const side = rows.length + margin * 2
  let d = ''
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (!row[x]) continue
      const start = x
      while (row[x + 1]) x++
      d += `M${start + margin} ${y + margin}h${x - start + 1}v1h-${x - start + 1}z`
    }
  })
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${side} ${side}" shape-rendering="crispEdges"><rect width="${side}" height="${side}" fill="${bg}"/><path fill="${fg}" d="${d}"/></svg>`
}
