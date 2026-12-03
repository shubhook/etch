import { motion } from 'motion/react'
import { COMMON_RATIOS, goldenSequence, nearestRatio, PHI, reduceRatio, resize } from '../../../core/design/ratio.ts'
import { RATIO_MODES, RATIO_SIDES, type RatioState } from '../../../core/types.ts'
import { NumberInput, Row, Segmented, SwatchList } from '../../components/controls.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import { SLIDE } from '../../motion.ts'
import type { ToolProps } from '../types.ts'
import { Glyph, optionSection } from '../text/kit.tsx'
import { rowsText, ValueRows, type ValueRow } from '../net/ValueRows.tsx'
import { n, PreviewHeading } from './kit.tsx'

const MODE_INFO = {
  aspect: { name: 'Aspect ratio', glyph: '16:9' },
  golden: { name: 'Golden ratio', glyph: 'φ' },
} as const

/** Aspect ratios (reduce, resize, nearest common ratio) and golden-ratio proportions. */
export function RatioTool({ state, onChange }: ToolProps<'ratio'>) {
  const set = <K extends keyof RatioState>(k: K, v: RatioState[K]) => onChange({ ...state, [k]: v })
  const mode = optionSection({
    id: 'mode',
    title: 'Calculate',
    value: state.mode,
    options: RATIO_MODES.map((m) => ({ value: m, ...MODE_INFO[m] })),
    onChange: (v) => set('mode', v),
  })
  return state.mode === 'aspect' ? <Aspect state={state} set={set} mode={mode} /> : <Golden state={state} set={set} mode={mode} />
}

type Props = { state: RatioState; set: <K extends keyof RatioState>(k: K, v: RatioState[K]) => void; mode: ReturnType<typeof optionSection> }

function Aspect({ state, set, mode }: Props) {
  const { width: w, height: h } = state
  const other = resize(w, h, state.target, state.targetSide)
  const near = nearestRatio(w, h)
  const [newW, newH] = state.targetSide === 'width' ? [state.target, other] : [other, state.target]
  const rows: ValueRow[] = [
    { label: 'Ratio', value: reduceRatio(w, h) },
    { label: 'Decimal', value: n(w / h, 4) },
    { label: 'Nearest common', value: `${near.w}:${near.h}`, noCopy: true, hint: near.off < 0.005 ? near.name : `${near.name}, ${n(near.off * 100, 1)}% off` },
    { label: 'Resized', value: `${n(newW)} × ${n(newH)}` },
    { label: 'CSS', value: `aspect-ratio: ${reduceRatio(w, h).replace(':', ' / ')};` },
    { label: 'Padding hack', value: `padding-top: ${n((h / w) * 100, 4)}%;`, hint: 'for old browsers' },
  ]
  // The preview box fits inside 240×160 at the right shape.
  const scale = Math.min(240 / w, 160 / h)
  return (
    <TextTool
      toolId="ratio"
      docName={state.name}
      fallbackName="aspect-ratio"
      extension="txt"
      outputLabel={reduceRatio(w, h)}
      outputMeta={`${w} × ${h}`}
      outputText={rowsText(rows)}
      output={
        <>
          <PreviewHeading>Shape</PreviewHeading>
          <div className="flex h-56 items-center justify-center bg-sunken/40">
            <motion.div
              className="flex items-center justify-center rounded-control border-2 border-primary bg-primary/10 font-mono text-[12px]"
              initial={false}
              animate={{ width: w * scale, height: h * scale }}
              transition={SLIDE}
            >
              {reduceRatio(w, h)}
            </motion.div>
          </div>
          <ValueRows rows={rows} />
        </>
      }
      left={[
        mode,
        {
          id: 'common',
          title: 'Common ratios',
          controls: 1,
          content: (
            <SwatchList
              label="Common ratios"
              value={`${w / h}`}
              onChange={(v) => {
                const c = COMMON_RATIOS.find((x) => String(x.w / x.h) === v)!
                // Keep the width, set the height for the new ratio.
                set('height', Math.round((w * c.h) / c.w))
              }}
              options={COMMON_RATIOS.map((c) => ({ value: String(c.w / c.h), name: c.name, swatch: <Glyph text={`${c.w}:${c.h}`} /> }))}
            />
          ),
        },
      ]}
      right={[
        {
          id: 'size',
          title: 'Size',
          controls: 2,
          content: (
            <>
              <Row label="Width" htmlFor="ratio-w">
                <NumberInput id="ratio-w" value={w} min={1} max={100000} unit="px" onChange={(v) => set('width', v)} />
              </Row>
              <Row label="Height" htmlFor="ratio-h">
                <NumberInput id="ratio-h" value={h} min={1} max={100000} unit="px" onChange={(v) => set('height', v)} />
              </Row>
            </>
          ),
        },
        {
          id: 'resize',
          title: 'Resize to',
          controls: 2,
          content: (
            <>
              <Row label="Set">
                <Segmented label="Set" value={state.targetSide} options={RATIO_SIDES.map((s) => ({ value: s, label: s === 'width' ? 'Width' : 'Height' }))} onChange={(v) => set('targetSide', v)} />
              </Row>
              <Row label={state.targetSide === 'width' ? 'New width' : 'New height'} htmlFor="ratio-target">
                <NumberInput id="ratio-target" value={state.target} min={1} max={100000} unit="px" onChange={(v) => set('target', v)} />
              </Row>
            </>
          ),
        },
      ]}
    />
  )
}

function Golden({ state, set, mode }: Props) {
  const v = state.golden
  const seq = goldenSequence(v, 4)
  const rows: ValueRow[] = [
    { label: 'Larger (× φ)', value: n(v * PHI, 3) },
    { label: 'Smaller (÷ φ)', value: n(v / PHI, 3) },
    { label: 'Split: major', value: n(v / PHI, 3), hint: '61.8%' },
    { label: 'Split: minor', value: n(v - v / PHI, 3), hint: '38.2%' },
    { label: 'φ', value: String(PHI) },
  ]
  return (
    <TextTool
      toolId="ratio"
      docName={state.name}
      fallbackName="golden-ratio"
      extension="txt"
      outputLabel="Golden ratio"
      outputMeta={`φ ≈ ${n(PHI, 6)}`}
      outputText={[rowsText(rows), '', ...seq.map((s) => `φ^${s.power}: ${n(s.value, 3)}`)].join('\n')}
      output={
        <>
          <PreviewHeading meta="major + minor = whole">Split</PreviewHeading>
          <div className="flex h-24 gap-1 p-4">
            <div className="flex flex-[1.618] items-center justify-center rounded-control bg-primary font-mono text-[12px] text-on-primary">{n(v / PHI)}</div>
            <div className="flex flex-1 items-center justify-center rounded-control border border-line bg-sunken font-mono text-[12px]">{n(v - v / PHI)}</div>
          </div>
          <ValueRows rows={rows} />
          <PreviewHeading meta="each step × φ">Sequence</PreviewHeading>
          <ol className="m-0 list-none p-0 font-mono text-[13px]">
            {seq.map((s) => (
              <li key={s.power} className="flex gap-4 border-b border-line px-4 py-1.5 last:border-b-0">
                <span className="w-12 text-mute">φ^{s.power}</span>
                <span className={s.power === 0 ? 'font-semibold' : ''}>{n(s.value, 3)}</span>
              </li>
            ))}
          </ol>
        </>
      }
      left={[mode]}
      right={[
        {
          id: 'value',
          title: 'Value',
          controls: 1,
          content: (
            <Row label="Value" htmlFor="golden-v">
              <NumberInput id="golden-v" value={v} min={0.01} max={100000} onChange={(x) => set('golden', x)} />
            </Row>
          ),
        },
      ]}
    />
  )
}
