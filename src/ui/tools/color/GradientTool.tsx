import { AnimatePresence, motion } from 'motion/react'
import { useRef, useState } from 'react'
import { backgroundCss, gradient, type GradientStop } from '../../../core/color/background.ts'
import { safeColor } from '../../../core/color/color.ts'
import { copyBlobToClipboard, copyTextToClipboard, downloadBlob, nodeToPngBlob } from '../../../core/export.ts'
import { exportBaseName, GRADIENT_KIND_IDS, INTERPOLATION_IDS, RADIAL_SHAPES, type GradientState } from '../../../core/types.ts'
import { ColorField } from '../../components/ColorField.tsx'
import { Button, IconButton, NumberInput, Row, Segmented, Slider } from '../../components/controls.tsx'
import { PlusIcon, TrashIcon } from '../../components/icons.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import { ENTER, EXIT } from '../../motion.ts'
import type { ToolProps } from '../types.ts'
import { CodeSection } from '../design/kit.tsx'
import { optionSection } from '../text/kit.tsx'
import { backgroundStyle } from './kit.tsx'

const KIND_INFO = {
  linear: { name: 'Linear', glyph: 'lin' },
  radial: { name: 'Radial', glyph: 'rad' },
  conic: { name: 'Conic', glyph: 'con' },
  mesh: { name: 'Mesh', glyph: 'mesh' },
} as const

const PRESETS: { name: string; stops: GradientStop[] }[] = [
  { name: 'Sunset', stops: [{ color: '#6366f1', pos: 0 }, { color: '#ec4899', pos: 50 }, { color: '#f59e0b', pos: 100 }] },
  { name: 'Ocean', stops: [{ color: '#0ea5e9', pos: 0 }, { color: '#22d3ee', pos: 50 }, { color: '#a7f3d0', pos: 100 }] },
  { name: 'Forest', stops: [{ color: '#14532d', pos: 0 }, { color: '#16a34a', pos: 60 }, { color: '#bef264', pos: 100 }] },
  { name: 'Ember', stops: [{ color: '#7f1d1d', pos: 0 }, { color: '#ef4444', pos: 45 }, { color: '#fbbf24', pos: 100 }] },
  { name: 'Lilac', stops: [{ color: '#f5d0fe', pos: 0 }, { color: '#c4b5fd', pos: 50 }, { color: '#93c5fd', pos: 100 }] },
  { name: 'Mono', stops: [{ color: '#18181b', pos: 0 }, { color: '#71717a', pos: 100 }] },
]

/** Linear, radial, conic and mesh gradients as CSS and PNG. */
export function GradientTool({ state, onChange }: ToolProps<'gradient'>) {
  const set = <K extends keyof GradientState>(k: K, v: GradientState[K]) => onChange({ ...state, [k]: v })
  const stops = state.stops.map((s) => ({ ...s, color: safeColor(s.color, '#000000') }))
  const bg = gradient({ ...state, stops })
  const css = `.gradient {\n  ${backgroundCss(bg).replace(/\n/g, '\n  ')}\n}`
  const exportRef = useRef<HTMLDivElement>(null)
  // Row keys for the stop list, so removing one folds that row away.
  const [keys, setKeys] = useState(() => ({ next: state.stops.length, ids: state.stops.map((_, i) => i) }))
  let ids = keys.ids
  if (ids.length !== state.stops.length) {
    ids = state.stops.map((_, i) => keys.next + i)
    setKeys({ next: keys.next + ids.length, ids })
  }
  const setStop = (i: number, patch: Partial<GradientStop>) => set('stops', state.stops.map((s, j) => (j === i ? { ...s, ...patch } : s)))
  const file = `${exportBaseName(state.name, 'gradient')}.png`
  const png = () => nodeToPngBlob(exportRef.current!, { scale: 1, cacheBust: false })

  return (
    <TextTool
      toolId="gradient"
      docName={state.name}
      fallbackName="gradient"
      extension="css"
      outputLabel={KIND_INFO[state.kind].name}
      outputMeta={`${state.stops.length} colors · ${state.width} × ${state.height}`}
      outputText={css}
      exports={[
        { id: 'css', label: 'Copy CSS', done: 'CSS copied', run: () => copyTextToClipboard(css) },
        { id: 'png', label: `Download PNG (${state.width} × ${state.height})`, done: `Downloaded ${file}`, run: async () => downloadBlob(await png(), file) },
        { id: 'copy-png', label: 'Copy PNG', done: 'Image copied', run: () => copyBlobToClipboard(png()) },
      ]}
      output={
        <>
          <div className="p-4">
            <div className="w-full rounded-float border border-line" style={{ aspectRatio: `${state.width} / ${state.height}`, ...backgroundStyle(bg) }} />
          </div>
          {/* Rendered off-screen at the export size, for the PNG. */}
          <div aria-hidden="true" className="pointer-events-none fixed top-0 -left-[100000px]">
            <div ref={exportRef} style={{ width: state.width, height: state.height, ...backgroundStyle(bg) }} />
          </div>
          <CodeSection title="CSS" code={css} what="CSS" />
        </>
      }
      left={[
        optionSection({
          id: 'kind',
          title: 'Type',
          value: state.kind,
          options: GRADIENT_KIND_IDS.map((k) => ({ value: k, ...KIND_INFO[k] })),
          onChange: (v) => set('kind', v),
        }),
        {
          id: 'presets',
          title: 'Presets',
          controls: 1,
          content: (
            <div className="-mx-2 flex flex-col">
              {PRESETS.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => set('stops', p.stops)}
                  className="flex h-8 items-center gap-3 rounded-float px-2 text-left text-[13px] font-medium text-mute hover:bg-sunken/60 hover:text-ink"
                >
                  <span className="size-4 shrink-0 rounded-[4px]" style={{ background: `linear-gradient(135deg, ${p.stops.map((s) => `${s.color} ${s.pos}%`).join(', ')})` }} />
                  {p.name}
                </button>
              ))}
            </div>
          ),
        },
      ]}
      right={[
        {
          id: 'colors',
          title: 'Colors',
          controls: state.stops.length * 2,
          action: (
            <IconButton
              label="Add color"
              disabled={state.stops.length >= 8}
              onClick={() => {
                setKeys({ next: keys.next + 1, ids: [...ids, keys.next] })
                set('stops', [...state.stops, { color: '#ffffff', pos: 100 }])
              }}
            >
              <PlusIcon />
            </IconButton>
          ),
          content: (
            <AnimatePresence initial={false}>
              {state.stops.map((s, i) => (
                <motion.div
                  key={ids[i]}
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto', transition: ENTER }}
                  exit={{ opacity: 0, height: 0, transition: EXIT }}
                  className="flex flex-col gap-2 overflow-hidden"
                >
                  <div className="grid grid-cols-[minmax(0,1fr)_36px] items-start gap-1">
                    <ColorField value={s.color} onChange={(v) => setStop(i, { color: v })} />
                    <IconButton
                      label={`Remove color ${i + 1}`}
                      disabled={state.stops.length <= 2}
                      onClick={() => {
                        setKeys({ ...keys, ids: ids.filter((_, j) => j !== i) })
                        set('stops', state.stops.filter((_, j) => j !== i))
                      }}
                    >
                      <TrashIcon />
                    </IconButton>
                  </div>
                  {state.kind !== 'mesh' && <Slider id={`grad-pos-${ids[i]}`} label="Position" value={s.pos} min={0} max={100} step={1} unit="%" onChange={(v) => setStop(i, { pos: v })} />}
                </motion.div>
              ))}
            </AnimatePresence>
          ),
        },
        {
          id: 'shape',
          title: 'Shape',
          controls: 4,
          content: (
            <>
              {(state.kind === 'linear' || state.kind === 'conic') && (
                <Slider id="grad-angle" label="Angle" value={state.angle} min={0} max={360} step={1} unit="°" onChange={(v) => set('angle', v)} />
              )}
              {(state.kind === 'radial' || state.kind === 'conic') && (
                <>
                  <Slider id="grad-x" label="Center X" value={state.centerX} min={0} max={100} step={1} unit="%" onChange={(v) => set('centerX', v)} />
                  <Slider id="grad-y" label="Center Y" value={state.centerY} min={0} max={100} step={1} unit="%" onChange={(v) => set('centerY', v)} />
                </>
              )}
              {state.kind === 'radial' && (
                <Row label="Shape">
                  <Segmented label="Shape" value={state.shape} options={RADIAL_SHAPES.map((s) => ({ value: s, label: s === 'circle' ? 'Circle' : 'Ellipse' }))} onChange={(v) => set('shape', v)} />
                </Row>
              )}
              {state.kind === 'mesh' && <Button onClick={() => set('seed', (state.seed + 1) % 2 ** 31)}>Shuffle blobs</Button>}
              {state.kind !== 'mesh' && (
                <Row label="Blend in">
                  <Segmented label="Blend in" value={state.interpolation} options={INTERPOLATION_IDS.map((s) => ({ value: s, label: s === 'srgb' ? 'sRGB' : s === 'oklab' ? 'OKLab' : 'OKLCH' }))} onChange={(v) => set('interpolation', v)} />
                </Row>
              )}
            </>
          ),
        },
        {
          id: 'export',
          title: 'Export size',
          controls: 2,
          content: (
            <>
              <Row label="Width" htmlFor="grad-w">
                <NumberInput id="grad-w" value={state.width} min={16} max={4096} unit="px" onChange={(v) => set('width', Math.round(v))} />
              </Row>
              <Row label="Height" htmlFor="grad-h">
                <NumberInput id="grad-h" value={state.height} min={16} max={4096} unit="px" onChange={(v) => set('height', Math.round(v))} />
              </Row>
            </>
          ),
        },
      ]}
    />
  )
}
