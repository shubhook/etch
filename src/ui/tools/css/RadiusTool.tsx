import { motion } from 'motion/react'
import { safeColor } from '../../../core/color/color.ts'
import { blobRadius, radiusCss } from '../../../core/css/generators.ts'
import { RADIUS_MODES, RADIUS_UNITS, type RadiusState } from '../../../core/types.ts'
import { ColorField } from '../../components/ColorField.tsx'
import { Button, Row, Segmented, Slider, Toggle } from '../../components/controls.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import { SLIDE } from '../../motion.ts'
import type { ToolProps } from '../types.ts'
import { CodeSection } from '../design/kit.tsx'
import { optionSection } from '../text/kit.tsx'

const CORNERS = [
  ['tl', 'Top left'],
  ['tr', 'Top right'],
  ['br', 'Bottom right'],
  ['bl', 'Bottom left'],
] as const

/** Border radius per corner, or an organic blob from eight radii. */
export function RadiusTool({ state, onChange }: ToolProps<'radius'>) {
  const set = <K extends keyof RadiusState>(k: K, v: RadiusState[K]) => onChange({ ...state, [k]: v })
  const isBlob = state.mode === 'blob'
  const value = isBlob ? blobRadius(state.seed, state.wobble) : radiusCss(state, state.unit)
  const css = `.shape {\n  border-radius: ${value};\n}`
  const color = safeColor(state.color, '#6366f1')
  const max = state.unit === '%' ? 50 : 120

  return (
    <TextTool
      toolId="radius"
      docName={state.name}
      fallbackName={isBlob ? 'blob' : 'border-radius'}
      extension="css"
      mime="text/css"
      outputLabel={isBlob ? 'Blob' : 'Border radius'}
      outputMeta={value.replace(/\s*\/\s*/, ' / ')}
      outputText={css}
      output={
        <>
          <div className="flex h-80 items-center justify-center bg-sunken/40">
            <motion.div className="size-56" initial={false} animate={{ borderRadius: value }} transition={SLIDE} style={{ background: color }} />
          </div>
          <CodeSection title="CSS" code={css} what="CSS" />
        </>
      }
      left={[
        optionSection({
          id: 'mode',
          title: 'Shape',
          value: state.mode,
          options: RADIUS_MODES.map((m) => ({ value: m, name: m === 'corners' ? 'Corners' : 'Blob', glyph: m === 'corners' ? 'px' : 'blob' })),
          onChange: (v) => set('mode', v),
        }),
      ]}
      right={[
        isBlob
          ? {
              id: 'blob',
              title: 'Blob',
              controls: 2,
              content: (
                <>
                  <Button onClick={() => set('seed', (state.seed + 1) % 2 ** 31)}>New blob</Button>
                  <Slider id="radius-wobble" label="Wobble" value={state.wobble} min={0} max={45} step={1} unit="%" onChange={(v) => set('wobble', v)} />
                </>
              ),
            }
          : {
              id: 'corners',
              title: 'Corners',
              controls: 6,
              content: (
                <>
                  <Row label="Unit">
                    <Segmented label="Unit" value={state.unit} options={RADIUS_UNITS.map((u) => ({ value: u, label: u }))} onChange={(v) => set('unit', v)} />
                  </Row>
                  <Toggle label="Same for all corners" checked={state.linked} onChange={(v) => onChange({ ...state, linked: v, tr: state.tl, br: state.tl, bl: state.tl })} />
                  {state.linked ? (
                    <Slider id="radius-all" label="Radius" value={Math.min(state.tl, max)} min={0} max={max} step={1} unit={state.unit} onChange={(v) => onChange({ ...state, tl: v, tr: v, br: v, bl: v })} />
                  ) : (
                    CORNERS.map(([k, label]) => (
                      <Slider key={k} id={`radius-${k}`} label={label} value={Math.min(state[k], max)} min={0} max={max} step={1} unit={state.unit} onChange={(v) => set(k, v)} />
                    ))
                  )}
                </>
              ),
            },
        {
          id: 'color',
          title: 'Preview',
          controls: 1,
          content: (
            <Row label="Color">
              <ColorField value={state.color} onChange={(v) => set('color', v)} alpha={false} />
            </Row>
          ),
        },
      ]}
    />
  )
}
