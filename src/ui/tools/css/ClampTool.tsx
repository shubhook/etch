import { motion } from 'motion/react'
import { clampAt, clampCss } from '../../../core/css/generators.ts'
import type { ClampState } from '../../../core/types.ts'
import { NumberInput, Row, Slider, TextInput } from '../../components/controls.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import { SLIDE } from '../../motion.ts'
import type { ToolProps } from '../types.ts'
import { CodeSection, n, PreviewHeading } from '../design/kit.tsx'

const W = 480
const H = 160

/** A CSS clamp() that scales a value between two viewport widths, with a chart of the result. */
export function ClampTool({ state, onChange }: ToolProps<'clamp'>) {
  const set = <K extends keyof ClampState>(k: K, v: ClampState[K]) => onChange({ ...state, [k]: v })
  const value = clampCss(state)
  const prop = /^[a-z-]{1,40}$/.test(state.property) ? state.property : 'font-size'
  const css = `.fluid {\n  ${prop}: ${value};\n}`
  const vp = state.previewViewport
  const size = clampAt(state, vp)

  // Chart: viewport on x (0 → 1.25 × max), size on y.
  const xMax = Math.max(state.maxViewport * 1.25, state.minViewport + 1)
  const yMax = Math.max(state.minSize, state.maxSize) * 1.15 || 1
  const px = (v: number) => (v / xMax) * W
  const py = (s: number) => H - (s / yMax) * H
  const pts = [0, state.minViewport, state.maxViewport, xMax].map((v) => `${n(px(v))},${n(py(clampAt(state, v)))}`).join(' ')

  return (
    <TextTool
      toolId="clamp"
      docName={state.name}
      fallbackName="clamp"
      extension="css"
      mime="text/css"
      outputLabel="clamp()"
      outputMeta={`${state.minSize} → ${state.maxSize}px between ${state.minViewport} and ${state.maxViewport}px`}
      outputText={css}
      output={
        <>
          <PreviewHeading meta={`${n(size)}px at a ${vp}px viewport`}>Preview</PreviewHeading>
          <div className="flex h-36 items-center overflow-hidden px-4">
            {prop === 'font-size' ? (
              <motion.span className="truncate leading-none font-semibold" initial={false} animate={{ fontSize: size }} transition={SLIDE}>
                Fluid heading
              </motion.span>
            ) : (
              <motion.span className="block h-bar rounded-control bg-primary" initial={false} animate={{ width: size }} transition={SLIDE} />
            )}
          </div>
          <PreviewHeading meta="size by viewport width">Curve</PreviewHeading>
          <div className="p-4">
            <svg viewBox={`-8 -8 ${W + 16} ${H + 28}`} className="w-full" role="img" aria-label="Value by viewport width">
              <line x1={0} y1={H} x2={W} y2={H} stroke="currentColor" strokeOpacity={0.15} />
              {[state.minViewport, state.maxViewport].map((v) => (
                <g key={v}>
                  <line x1={px(v)} y1={0} x2={px(v)} y2={H} stroke="currentColor" strokeOpacity={0.15} strokeDasharray="3 3" />
                  <text x={px(v)} y={H + 16} textAnchor="middle" fontSize={8} fill="currentColor" fillOpacity={0.55}>
                    {v}px
                  </text>
                </g>
              ))}
              <polyline points={pts} fill="none" stroke="var(--primary)" strokeWidth={2.5} strokeLinejoin="round" />
              <motion.circle r={5} fill="var(--primary)" initial={false} animate={{ cx: px(vp), cy: py(size) }} transition={SLIDE} />
            </svg>
          </div>
          <CodeSection title="CSS" code={css} what="CSS" />
        </>
      }
      right={[
        {
          id: 'values',
          title: 'Values',
          controls: 3,
          content: (
            <>
              <Row label="Property" htmlFor="clamp-prop">
                <TextInput id="clamp-prop" value={state.property} onChange={(v) => set('property', v)} placeholder="font-size" mono />
              </Row>
              <Row label="Min size" htmlFor="clamp-min">
                <NumberInput id="clamp-min" value={state.minSize} min={0} max={1000} unit="px" onChange={(v) => set('minSize', v)} />
              </Row>
              <Row label="Max size" htmlFor="clamp-max">
                <NumberInput id="clamp-max" value={state.maxSize} min={0} max={1000} unit="px" onChange={(v) => set('maxSize', v)} />
              </Row>
            </>
          ),
        },
        {
          id: 'viewport',
          title: 'Viewport',
          controls: 4,
          content: (
            <>
              <Row label="From" htmlFor="clamp-minvp">
                <NumberInput id="clamp-minvp" value={state.minViewport} min={100} max={state.maxViewport - 1} unit="px" onChange={(v) => set('minViewport', v)} />
              </Row>
              <Row label="To" htmlFor="clamp-maxvp">
                <NumberInput id="clamp-maxvp" value={state.maxViewport} min={state.minViewport + 1} max={4000} unit="px" onChange={(v) => set('maxViewport', v)} />
              </Row>
              <Slider id="clamp-root" label="1rem" value={state.root} min={8} max={32} step={1} unit="px" onChange={(v) => set('root', v)} />
              <Slider id="clamp-preview" label="Preview at" value={vp} min={100} max={Math.round(xMax)} step={5} unit="px" onChange={(v) => set('previewViewport', v)} />
            </>
          ),
        },
      ]}
    />
  )
}
