import clsx from 'clsx'
import { effectiveDpi, mmForPx, PAPER_SIZES, printQuality, pxForMm } from '../../../core/design/ratio.ts'
import type { PrintState } from '../../../core/types.ts'
import { NumberInput, Row, Segmented } from '../../components/controls.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import type { ToolProps } from '../types.ts'
import { rowsText, ValueRows } from '../net/ValueRows.tsx'
import { n, PreviewHeading } from './kit.tsx'

const DPI_PRESETS = ['72', '150', '300', '600']
const QUALITY_CLASS = {
  Excellent: 'bg-add-bg text-add-ink',
  Good: 'bg-add-bg/60 text-add-ink',
  Fair: 'bg-warn/15 text-warn',
  Low: 'bg-del-bg text-del-ink',
} as const

/** Pixels ↔ printed size at a DPI, and how well an image fills common paper sizes. */
export function PrintTool({ state, onChange }: ToolProps<'print'>) {
  const set = <K extends keyof PrintState>(k: K, v: PrintState[K]) => onChange({ ...state, [k]: v })
  const { width: w, height: h, dpi } = state
  const mmW = mmForPx(w, dpi)
  const mmH = mmForPx(h, dpi)
  const rows = [
    { label: 'Print size', value: `${n(mmW / 25.4)} × ${n(mmH / 25.4)} in`, noCopy: true },
    { label: 'In cm', value: `${n(mmW / 10)} × ${n(mmH / 10)} cm`, noCopy: true },
    { label: 'Megapixels', value: n((w * h) / 1e6, 1), noCopy: true },
  ]
  const papers = PAPER_SIZES.map((p) => {
    const eff = effectiveDpi(w, h, p.w, p.h)
    return { ...p, eff, quality: printQuality(eff), need: `${pxForMm(p.w, dpi)} × ${pxForMm(p.h, dpi)}` }
  })

  return (
    <TextTool
      toolId="print"
      docName={state.name}
      fallbackName="print-size"
      extension="txt"
      outputLabel={`${w} × ${h} px at ${dpi} DPI`}
      outputText={[rowsText(rows), '', ...papers.map((p) => `${p.name}: needs ${p.need} px at ${dpi} DPI; this image prints at ${Math.round(p.eff)} DPI (${p.quality})`)].join('\n')}
      output={
        <>
          <ValueRows rows={rows} />
          <PreviewHeading meta={`pixels needed at ${dpi} DPI, and this image's DPI when it fills the page`}>Paper sizes</PreviewHeading>
          <table className="w-full border-collapse text-[13px]">
            <thead>
              <tr className="text-left text-[12px] text-mute">
                <th className="px-4 py-2 font-normal">Paper</th>
                <th className="px-2 py-2 font-normal">Needs (px)</th>
                <th className="px-4 py-2 text-right font-normal">Image DPI</th>
              </tr>
            </thead>
            <tbody>
              {papers.map((p) => (
                <tr key={p.id} className="border-t border-line">
                  <td className="px-4 py-2">
                    {p.name}
                    <span className="ml-2 text-[12px] text-mute">
                      {n(p.w, 1)} × {n(p.h, 1)} mm
                    </span>
                  </td>
                  <td className="px-2 py-2 font-mono text-[12px] tabular-nums">{p.need}</td>
                  <td className="px-4 py-2 text-right">
                    <span className={clsx('inline-block rounded-control px-2 py-0.5 font-mono text-[12px] tabular-nums', QUALITY_CLASS[p.quality])} title={p.quality}>
                      {Math.round(p.eff)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="m-0 border-t border-line px-4 py-3 text-[12px] text-mute">300 DPI or more looks sharp up close; 150 is fine for posters seen from a distance.</p>
        </>
      }
      right={[
        {
          id: 'image',
          title: 'Image',
          controls: 2,
          content: (
            <>
              <Row label="Width" htmlFor="print-w">
                <NumberInput id="print-w" value={w} min={1} max={100000} unit="px" onChange={(v) => set('width', v)} />
              </Row>
              <Row label="Height" htmlFor="print-h">
                <NumberInput id="print-h" value={h} min={1} max={100000} unit="px" onChange={(v) => set('height', v)} />
              </Row>
            </>
          ),
        },
        {
          id: 'dpi',
          title: 'Resolution',
          controls: 2,
          content: (
            <>
              <Row label="Presets">
                <Segmented label="DPI" value={DPI_PRESETS.includes(String(dpi)) ? String(dpi) : ''} options={DPI_PRESETS.map((d) => ({ value: d, label: d }))} onChange={(v) => set('dpi', Number(v))} />
              </Row>
              <Row label="DPI" htmlFor="print-dpi">
                <NumberInput id="print-dpi" value={dpi} min={10} max={2400} unit="dpi" onChange={(v) => set('dpi', v)} />
              </Row>
            </>
          ),
        },
      ]}
    />
  )
}
