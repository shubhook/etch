import { useDeferredValue, useMemo } from 'react'
import { canCopyImages, copyBlobToClipboard, downloadBlob, svgToPngBlob } from '../../../core/export.ts'
import { forImage, svgSize, trySvg } from '../../../core/svg/svg.ts'
import { exportBaseName, type SvgPngState } from '../../../core/types.ts'
import { safeColor } from '../../../core/color/color.ts'
import { ColorField } from '../../components/ColorField.tsx'
import { NumberInput, Readout, Row, Segmented, Toggle } from '../../components/controls.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import { n } from '../design/kit.tsx'
import type { ToolProps } from '../types.ts'
import { PreviewBox, readTextFile, SvgImg } from './kit.tsx'

const SCALES = [1, 2, 3, 4]
const MAX = 8192
/** Safari's canvas limit, and the safe ceiling for every browser. */
const MAX_PIXELS = 4096 * 4096

/** SVG to PNG at any width, transparent or on a solid color. */
export function SvgPngTool({ state, onChange }: ToolProps<'svgpng'>) {
  const set = <K extends keyof SvgPngState>(k: K, v: SvgPngState[K]) => onChange({ ...state, [k]: v })
  const input = useDeferredValue(state.input)
  const parsed = useMemo(() => (input.trim() ? trySvg(input.trim()) : null), [input])
  const svg = parsed?.svg ?? null
  const natural = svg ? svgSize(svg.root) : null
  const width = state.width
  const height = natural ? Math.max(1, Math.round((width * natural.height) / natural.width)) : 0
  const tooBig = height > MAX || width * height > MAX_PIXELS
  const sized = svg ? forImage(svg, { width, height }) : ''
  const background = state.transparent ? undefined : safeColor(state.background, '#ffffff')
  const file = `${exportBaseName(state.name, 'image')}.png`
  const png = () => svgToPngBlob(sized, { scale: 1, background })
  const disabled = !svg || tooBig

  return (
    <TextTool
      toolId="svgpng"
      docName={state.name}
      fallbackName="image"
      extension="png"
      input={state.input}
      onInput={(v) => set('input', v)}
      onDropFile={(f) => readTextFile(f, (t) => set('input', t))}
      inputLabel="SVG"
      inputPlaceholder="Paste SVG markup or drop an .svg file"
      outputLabel="PNG"
      outputText={sized}
      outputMeta={svg ? `${width} × ${height} px` : null}
      error={parsed?.error ? { message: parsed.error.message, line: parsed.error.line, column: parsed.error.column } : null}
      exports={[
        { id: 'png', label: 'Download PNG', done: `Downloaded ${file}`, disabled, run: async () => downloadBlob(await png(), file) },
        { id: 'copy', label: 'Copy PNG', done: 'PNG copied', disabled: disabled || !canCopyImages(), run: () => copyBlobToClipboard(png()) },
      ]}
      output={
        svg ? (
          <PreviewBox backdrop="checker" className="m-4 min-h-80">
            <SvgImg
              svg={sized}
              className="max-h-[480px] max-w-full object-contain"
              style={{ width, aspectRatio: `${width} / ${height}`, height: 'auto', background }}
            />
          </PreviewBox>
        ) : (
          <p className="m-0 px-4 py-3 text-[13px] text-mute">Paste SVG markup to convert it.</p>
        )
      }
      right={[
        {
          id: 'size',
          title: 'Size',
          controls: 2,
          content: (
            <>
              <Row label="Width" htmlFor="svgpng-w">
                <NumberInput id="svgpng-w" value={state.width} min={1} max={MAX} unit="px" onChange={(v) => set('width', Math.round(v))} />
              </Row>
              {natural && (
                // Full width: four 48px+ options don't fit the Row's control column.
                // The current width selects its scale, if it is one.
                <Segmented
                  label="Scale"
                  value={String(SCALES.find((k) => Math.min(MAX, Math.round(natural.width * k)) === state.width) ?? '')}
                  options={SCALES.map((k) => ({ value: String(k), label: `${k}x` }))}
                  onChange={(k) => set('width', Math.min(MAX, Math.round(natural.width * Number(k))))}
                />
              )}
              {natural && <Readout label="SVG size" value={`${n(natural.width)} × ${n(natural.height)}`} />}
              {tooBig && <p className="m-0 text-[12px] text-del-ink">That's more than browsers can draw (about 16.7 million pixels). Pick a smaller width.</p>}
            </>
          ),
        },
        {
          id: 'background',
          title: 'Background',
          controls: 2,
          content: (
            <>
              <Toggle label="Transparent" checked={state.transparent} onChange={(v) => set('transparent', v)} />
              {!state.transparent && (
                <Row label="Color">
                  <ColorField value={state.background} onChange={(v) => set('background', v)} />
                </Row>
              )}
            </>
          ),
        },
      ]}
    />
  )
}
