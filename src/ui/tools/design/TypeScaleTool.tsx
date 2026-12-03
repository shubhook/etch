import { motion } from 'motion/react'
import { ratioName, SCALE_RATIOS, scaleCss, stepName, typeScale } from '../../../core/design/typescale.ts'
import { SCALE_NAMINGS, type TypeScaleState } from '../../../core/types.ts'
import { NumberInput, Row, Segmented, Select, Slider, SwatchList, TextInput, Toggle } from '../../components/controls.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import { SLIDE } from '../../motion.ts'
import type { ToolProps } from '../types.ts'
import { Glyph } from '../text/kit.tsx'
import { CodeSection, n, PreviewHeading } from './kit.tsx'

const RATIO_OPTIONS = SCALE_RATIOS.map((r) => String(r.value))
const RATIO_LABELS = Object.fromEntries(SCALE_RATIOS.map((r) => [String(r.value), `${r.value} ${r.name}`]))

/** A modular type scale, fixed or fluid between two viewport widths, as CSS custom properties. */
export function TypeScaleTool({ state, onChange }: ToolProps<'typescale'>) {
  const set = <K extends keyof TypeScaleState>(k: K, v: TypeScaleState[K]) => onChange({ ...state, [k]: v })
  const steps = typeScale(state)
  const css = scaleCss(steps, state.naming)
  // Fluid preview: each size at the chosen viewport width, clamped like the CSS.
  const vp = Math.min(Math.max(state.previewViewport, state.minViewport), state.maxViewport)
  const t = state.maxViewport > state.minViewport ? (vp - state.minViewport) / (state.maxViewport - state.minViewport) : 0
  const sizeAt = (min: number, max: number) => (state.fluid ? min + (max - min) * t : min)

  return (
    <TextTool
      toolId="typescale"
      docName={state.name}
      fallbackName="type-scale"
      extension="css"
      mime="text/css"
      outputLabel="Type scale"
      outputMeta={`${ratioName(state.ratio)} · ${state.ratio}${state.fluid ? ` → ${state.maxRatio}` : ''}`}
      outputText={css}
      output={
        <>
          <PreviewHeading meta={state.fluid ? `at a ${vp}px viewport` : undefined}>Preview</PreviewHeading>
          <ol className="m-0 flex list-none flex-col p-0">
            {steps.map((s) => (
              <li key={s.step} className="flex flex-col gap-1 border-b border-line px-4 py-3 last:border-b-0">
                <div className="flex gap-3 text-[12px] text-mute tabular-nums">
                  <span className="font-mono text-ink">{stepName(s.step, state.naming)}</span>
                  <span>{state.fluid ? `${n(s.min)} → ${n(s.max)}px` : `${n(s.min)}px`}</span>
                </div>
                <motion.span
                  className="block min-w-0 truncate leading-tight"
                  initial={false}
                  animate={{ fontSize: `${sizeAt(s.min, s.max)}px` }}
                  transition={SLIDE}
                >
                  {state.sample || 'Sample text'}
                </motion.span>
              </li>
            ))}
          </ol>
          <CodeSection title="CSS custom properties" code={css} what="CSS" />
        </>
      }
      left={[
        {
          id: 'ratio',
          title: 'Ratio',
          controls: 1,
          content: (
            <SwatchList
              label="Ratio"
              value={String(state.ratio)}
              onChange={(v) => set('ratio', Number(v))}
              options={SCALE_RATIOS.map((r) => ({ value: String(r.value), name: r.name, swatch: <Glyph text={String(r.value)} /> }))}
            />
          ),
        },
      ]}
      right={[
        {
          id: 'scale',
          title: 'Scale',
          controls: 5,
          content: (
            <>
              <Slider id="ts-base" label="Base size" value={state.base} min={10} max={28} step={1} unit="px" onChange={(v) => set('base', v)} />
              <Slider id="ts-up" label="Steps up" value={state.stepsUp} min={0} max={10} step={1} onChange={(v) => set('stepsUp', v)} />
              <Slider id="ts-down" label="Steps down" value={state.stepsDown} min={0} max={5} step={1} onChange={(v) => set('stepsDown', v)} />
              <Row label="Names">
                <Segmented label="Names" value={state.naming} options={SCALE_NAMINGS.map((v) => ({ value: v, label: v === 'step' ? 'step-1' : 'xl, lg' }))} onChange={(v) => set('naming', v)} />
              </Row>
              <Row label="Sample" htmlFor="ts-sample">
                <TextInput id="ts-sample" value={state.sample} onChange={(v) => set('sample', v)} />
              </Row>
            </>
          ),
        },
        {
          id: 'fluid',
          title: 'Fluid',
          controls: 6,
          content: (
            <>
              <Toggle label="Scale with the viewport (clamp)" checked={state.fluid} onChange={(v) => set('fluid', v)} />
              {state.fluid && (
                <>
                  <Row label="Min viewport" htmlFor="ts-minvp">
                    <NumberInput id="ts-minvp" value={state.minViewport} min={200} max={state.maxViewport - 1} unit="px" onChange={(v) => set('minViewport', v)} />
                  </Row>
                  <Row label="Max viewport" htmlFor="ts-maxvp">
                    <NumberInput id="ts-maxvp" value={state.maxViewport} min={state.minViewport + 1} max={4000} unit="px" onChange={(v) => set('maxViewport', v)} />
                  </Row>
                  <Slider id="ts-maxbase" label="Base at max" value={state.maxBase} min={10} max={32} step={1} unit="px" onChange={(v) => set('maxBase', v)} />
                  <Row label="Ratio at max">
                    <Select value={String(state.maxRatio)} options={RATIO_OPTIONS} labels={RATIO_LABELS} onChange={(v) => set('maxRatio', Number(v))} />
                  </Row>
                  <Slider
                    id="ts-preview"
                    label="Preview at"
                    value={vp}
                    min={state.minViewport}
                    max={state.maxViewport}
                    step={8}
                    unit="px"
                    onChange={(v) => set('previewViewport', v)}
                  />
                </>
              )}
            </>
          ),
        },
      ]}
    />
  )
}
