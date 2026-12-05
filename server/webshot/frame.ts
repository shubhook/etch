// Draws a capture in the Screenshot tool's frame (backdrop, window bar, card
// shadow, tilt) as a standalone HTML page, which the capture browser renders.
// Mirrors src/ui/tools/Screenshot.tsx; keep the two in step.

import { codeBackgroundCss } from '../../src/core/types.ts'
import type { FrameStyle } from './options.ts'

const TILTS = {
  flat: { x: 0, y: 0 },
  left: { x: 4, y: 14 },
  right: { x: 4, y: -14 },
  top: { x: 18, y: 0 },
} as const
const RING = { none: null, light: 'rgb(255 255 255 / 0.55)', dark: 'rgb(0 0 0 / 0.18)' } as const
const BAR_HEIGHT = { none: 0, mac: 40, browser: 48 } as const

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

/** Width and height of the whole frame for an image of the given CSS size. */
export function frameSize(style: FrameStyle, image: { width: number; height: number }) {
  const cardW = image.width
  const cardH = image.height + BAR_HEIGHT[style.chrome]
  const w = cardW + style.padding * 2
  const h = cardH + style.padding * 2
  if (style.aspect === 'auto') return { width: Math.ceil(w), height: Math.ceil(h) }
  const [a, b] = style.aspect.split(':').map(Number)
  const ratio = a / b
  return w / h < ratio ? { width: Math.ceil(h * ratio), height: Math.ceil(h) } : { width: Math.ceil(w), height: Math.ceil(w / ratio) }
}

export function frameHtml(style: FrameStyle, image: { src: string; width: number; height: number }): string {
  const size = frameSize(style, image)
  const tilt = TILTS[style.tilt]
  const ring = RING[style.border]
  const b = style.shadowBlur
  const drop = style.shadowOpacity > 0.5 ? `0 ${style.shadowOffset}px ${b}px ${-b / 4}px rgb(0 0 0 / ${style.shadowOpacity / 100})` : null
  const shadow = [ring && `0 0 0 1px ${ring}`, drop].filter(Boolean).join(', ') || 'none'
  const bar =
    style.chrome === 'none'
      ? ''
      : `<div class="bar ${style.chrome}"><i style="background:#ff5f57"></i><i style="background:#febc2e"></i><i style="background:#28c840"></i>${
          style.chrome === 'browser' ? `<span>${esc(style.url || 'example.com')}</span>` : ''
        }</div>`

  return `<!doctype html><html><head><meta charset="utf-8"><style>
html, body { margin: 0; background: transparent; }
#frame {
  width: ${size.width}px; height: ${size.height}px; box-sizing: border-box;
  display: flex; align-items: center; justify-content: center;
  background: ${codeBackgroundCss(style.background)}; perspective: 1600px;
}
#card {
  overflow: hidden; background: #fff; border-radius: ${style.cardRadius}px; box-shadow: ${shadow};
  transform: rotateX(${tilt.x}deg) rotateY(${tilt.y}deg);
}
.bar { position: relative; display: flex; align-items: center; gap: 8px; padding: 0 16px; background: #f3f3f2;
  font: 12px/1 -apple-system, 'Segoe UI', 'Inter', 'Noto Sans', Helvetica, Arial, sans-serif; }
.bar.mac { height: 40px; } .bar.browser { height: 48px; }
.bar i { width: 12px; height: 12px; border-radius: 50%; }
.bar span { position: absolute; left: 96px; right: 96px; height: 28px; display: flex; align-items: center; justify-content: center;
  border-radius: 8px; background: #fff; color: #6a6a66; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding: 0 12px; }
img { display: block; width: ${image.width}px; height: ${image.height}px; }
</style></head><body><div id="frame"><div id="card">${bar}<img src="${image.src}" alt=""></div></div></body></html>`
}
