import { useMemo } from 'react'
import { contrastRatio, parseColor, safeColor } from '../../../core/color/color.ts'
import { canCopyImages, copyBlobToClipboard, copyTextToClipboard, downloadBlob, downloadSvg, svgToPngBlob } from '../../../core/export.ts'
import { qrSvg } from '../../../core/qr.ts'
import { exportBaseName, QR_LEVELS, type QrState } from '../../../core/types.ts'
import { ColorField } from '../../components/ColorField.tsx'
import { NumberInput, Row, Segmented, Slider } from '../../components/controls.tsx'
import { ToolLayout } from '../../components/ToolLayout.tsx'
import { attempt } from '../data/kit.tsx'
import { SvgImg } from '../svg/kit.tsx'
import type { ToolProps } from '../types.ts'

const COVER = { L: '7%', M: '15%', Q: '25%', H: '30%' } as const

/** A QR code for a link or any text. */
export function QrTool({ state, onChange }: ToolProps<'qr'>) {
  const set = <K extends keyof QrState>(k: K, v: QrState[K]) => onChange({ ...state, [k]: v })
  const fg = safeColor(state.fg, '#000000')
  const bg = safeColor(state.bg, '#ffffff')
  const { text, level, margin, size } = state
  const { value: svg, error } = useMemo(() => attempt(() => (text ? qrSvg({ text, level, margin, size, fg, bg }) : '')), [text, level, margin, size, fg, bg])
  const file = exportBaseName(state.name, 'qr-code')
  const png = () => svgToPngBlob(svg!, { scale: 1 })
  const disabled = !svg
  const faint = contrastRatio(parseColor(fg), parseColor(bg)) < 3

  return (
    <ToolLayout
      toolId="qr"
      canvas={
        <div className="flex h-full min-h-[480px] flex-col">
          <textarea
            aria-label="Link or text"
            value={text}
            onChange={(e) => set('text', e.target.value)}
            placeholder="Link or text"
            spellCheck={false}
            rows={3}
            className="pane shrink-0 resize-none px-5 py-4 font-mono text-[14px] leading-[22px] outline-none"
          />
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 p-6">
            {svg ? (
              <SvgImg svg={svg} alt={`QR code for ${text}`} className="min-h-0 w-full max-w-[400px] object-contain" />
            ) : (
              <p role={error ? 'alert' : undefined} className={error ? 'm-0 text-del-ink' : 'm-0 text-faint'}>
                {error?.message ?? 'Type a link or text to make a code.'}
              </p>
            )}
          </div>
        </div>
      }
      right={[
        {
          id: 'code',
          title: 'Error correction',
          controls: 2,
          content: (
            <>
              <Segmented label="Error correction" value={level} options={QR_LEVELS.map((l) => ({ value: l, label: l }))} onChange={(v) => set('level', v)} />
              <p className="m-0 text-[12px] text-mute">Up to {COVER[level]} of the code can be covered or damaged and it still scans.</p>
              <Slider id="qr-margin" label="Margin" value={margin} min={0} max={16} onChange={(v) => set('margin', v)} />
              {margin < 4 && <p className="m-0 text-[12px] text-warn">Some scanners need a margin of 4.</p>}
            </>
          ),
        },
        {
          id: 'colors',
          title: 'Colors',
          controls: 2,
          content: (
            <>
              <Row label="Code">
                <ColorField value={state.fg} onChange={(v) => set('fg', v)} />
              </Row>
              <Row label="Background">
                <ColorField value={state.bg} onChange={(v) => set('bg', v)} />
              </Row>
              {faint && <p className="m-0 text-[12px] text-warn">These colors are too close to scan reliably.</p>}
            </>
          ),
        },
        {
          id: 'size',
          title: 'Export',
          controls: 1,
          content: (
            <Row label="Size" htmlFor="qr-size">
              <NumberInput id="qr-size" value={size} min={64} max={4096} unit="px" onChange={(v) => set('size', Math.round(v))} />
            </Row>
          ),
        },
      ]}
      exports={[
        { id: 'png', label: 'Download PNG', done: `Downloaded ${file}.png`, disabled, run: async () => downloadBlob(await png(), `${file}.png`) },
        { id: 'svg', label: 'Download SVG', done: `Downloaded ${file}.svg`, disabled, run: () => downloadSvg(svg!, `${file}.svg`) },
        { id: 'copy', label: 'Copy PNG', done: 'PNG copied', disabled: disabled || !canCopyImages(), run: () => copyBlobToClipboard(png()) },
        { id: 'markup', label: 'Copy SVG markup', done: 'SVG copied', disabled, run: () => copyTextToClipboard(svg!) },
      ]}
    />
  )
}
