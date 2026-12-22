import type { CSSProperties } from 'react'
import { toast } from 'sonner'
import type { Background } from '../../../core/color/background.ts'
import { toHex, type Rgba } from '../../../core/color/color.ts'
import { copyTextToClipboard } from '../../../core/export.ts'
import { CHECKER } from '../../components/ColorField.tsx'

export function backgroundStyle(bg: Background): CSSProperties {
  return { backgroundColor: bg.color, backgroundImage: bg.image, backgroundSize: bg.size, backgroundPosition: bg.position }
}

/** A color chip that copies its hex on click. */
export function Chip({ color, label, className, style }: { color: Rgba; label?: string; className?: string; style?: CSSProperties }) {
  const hex = toHex(color)
  return (
    <button
      type="button"
      title={`Copy ${hex}`}
      aria-label={`Copy ${label ? `${label} ` : ''}${hex}`}
      onClick={() => copyTextToClipboard(hex).then(() => toast.success(`${hex} copied`), (e: unknown) => toast.error(String(e)))}
      className={`relative cursor-copy overflow-hidden ${className ?? ''}`}
      style={{ background: CHECKER, ...style }}
    >
      <span className="absolute inset-0 rounded-[inherit] ring-1 ring-white/10 ring-inset" style={{ background: hex }} />
    </button>
  )
}

/** Text that reads on a color: black or white, whichever contrasts more. */
export function inkOn(c: Rgba): string {
  const y = 0.2126 * c.r ** 2.2 + 0.7152 * c.g ** 2.2 + 0.0722 * c.b ** 2.2
  return y > 0.36 ? '#000' : '#fff'
}
