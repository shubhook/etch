import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { safeColor } from '../../../core/color/color.ts'
import { boxShadowCss, smoothShadow, textShadowCss, type ShadowLayer } from '../../../core/css/generators.ts'
import { SHADOW_MODES, type ShadowState } from '../../../core/types.ts'
import { ColorField } from '../../components/ColorField.tsx'
import { IconButton, Row, Slider, TextInput, Toggle } from '../../components/controls.tsx'
import { PlusIcon, TrashIcon } from '../../components/icons.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import { ENTER, EXIT, SLIDE } from '../../motion.ts'
import type { ToolProps } from '../types.ts'
import { CodeSection } from '../design/kit.tsx'
import { optionSection } from '../text/kit.tsx'

const L = (x: number, y: number, blur: number, spread: number, opacity: number, color = '#0f172a', inset = false): ShadowLayer => ({ x, y, blur, spread, color, opacity, inset })

const BOX_PRESETS: { name: string; layers: ShadowLayer[] }[] = [
  { name: 'Subtle', layers: [L(0, 1, 2, 0, 6), L(0, 4, 8, -2, 10), L(0, 12, 24, -4, 14)] },
  { name: 'Smooth layered', layers: smoothShadow(5, 32, 30, '#0f172a') },
  { name: 'Floating', layers: [L(0, 24, 48, -12, 25)] },
  { name: 'Hard', layers: [L(6, 6, 0, 0, 100, '#111111')] },
  { name: 'Inset', layers: [L(0, 2, 6, 0, 18, '#0f172a', true)] },
  { name: 'Glow', layers: [L(0, 0, 24, 4, 55, '#6366f1')] },
]

const TEXT_PRESETS: { name: string; layers: ShadowLayer[] }[] = [
  { name: 'Soft', layers: [L(0, 2, 8, 0, 30)] },
  { name: 'Hard drop', layers: [L(3, 3, 0, 0, 100, '#111111')] },
  { name: 'Neon', layers: [L(0, 0, 4, 0, 90, '#22d3ee'), L(0, 0, 16, 0, 80, '#22d3ee'), L(0, 0, 32, 0, 60, '#0ea5e9')] },
  { name: 'Long 3D', layers: Array.from({ length: 6 }, (_, i) => L(i + 1, i + 1, 0, 0, 100, '#94a3b8')) },
  { name: 'Outline', layers: [L(1, 1, 0, 0, 100, '#111111'), L(-1, -1, 0, 0, 100, '#111111'), L(1, -1, 0, 0, 100, '#111111'), L(-1, 1, 0, 0, 100, '#111111')] },
]

/** Layered box shadows and text shadows, edited layer by layer. */
export function ShadowTool({ state, onChange }: ToolProps<'shadow'>) {
  const set = <K extends keyof ShadowState>(k: K, v: ShadowState[K]) => onChange({ ...state, [k]: v })
  const isBox = state.mode === 'box'
  const layers = state.layers.map((l) => ({ ...l, color: safeColor(l.color, '#000000') }))
  const value = isBox ? boxShadowCss(layers) : textShadowCss(layers)
  const css = `.${isBox ? 'card' : 'title'} {\n  ${isBox ? 'box-shadow' : 'text-shadow'}: ${value};\n}`
  const surface = safeColor(state.surface, '#ffffff')
  const backdrop = safeColor(state.backdrop, '#f1f2f4')
  const presets = isBox ? BOX_PRESETS : TEXT_PRESETS
  const current = presets.find((p) => JSON.stringify(p.layers) === JSON.stringify(state.layers))?.name ?? ''

  const [keys, setKeys] = useState(() => ({ next: state.layers.length, ids: state.layers.map((_, i) => i) }))
  let ids = keys.ids
  if (ids.length !== state.layers.length) {
    ids = state.layers.map((_, i) => keys.next + i)
    setKeys({ next: keys.next + ids.length, ids })
  }
  const setLayer = (i: number, patch: Partial<ShadowLayer>) => set('layers', state.layers.map((l, j) => (j === i ? { ...l, ...patch } : l)))

  return (
    <TextTool
      toolId="shadow"
      docName={state.name}
      fallbackName={isBox ? 'box-shadow' : 'text-shadow'}
      extension="css"
      mime="text/css"
      outputLabel={isBox ? 'Box shadow' : 'Text shadow'}
      outputMeta={`${state.layers.length} ${state.layers.length === 1 ? 'layer' : 'layers'}`}
      outputText={css}
      output={
        <>
          <div className="flex h-80 items-center justify-center" style={{ background: backdrop }}>
            {isBox ? (
              <motion.div className="size-40" initial={false} animate={{ boxShadow: value.replace(/\n\s*/g, ' '), borderRadius: state.radius }} transition={SLIDE} style={{ background: surface }} />
            ) : (
              <motion.span
                className="px-4 text-center text-[64px] leading-none font-bold"
                initial={false}
                animate={{ textShadow: value.replace(/\n\s*/g, ' ') }}
                transition={SLIDE}
                style={{ color: surface }}
              >
                {state.text || 'Shadow'}
              </motion.span>
            )}
          </div>
          <CodeSection title="CSS" code={css} what="CSS" />
        </>
      }
      left={[
        optionSection({
          id: 'mode',
          title: 'Shadow',
          value: state.mode,
          options: SHADOW_MODES.map((m) => ({ value: m, name: m === 'box' ? 'Box shadow' : 'Text shadow', glyph: m === 'box' ? '[ ]' : 'Aa' })),
          onChange: (mode) => onChange({ ...state, mode, layers: (mode === 'box' ? BOX_PRESETS : TEXT_PRESETS)[0].layers, surface: mode === 'box' ? '#ffffff' : '#111111' }),
        }),
        {
          id: 'presets',
          title: 'Presets',
          controls: 1,
          content: (
            <div role="radiogroup" aria-label="Presets" className="-mx-2 flex flex-col">
              {presets.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  role="radio"
                  aria-checked={current === p.name}
                  onClick={() => set('layers', p.layers)}
                  className={`flex h-8 items-center gap-3 rounded-float px-2 text-left text-[13px] font-medium ${current === p.name ? 'bg-sunken text-ink' : 'text-mute hover:bg-sunken/60 hover:text-ink'}`}
                >
                  <span className="size-4 shrink-0 rounded-[4px] bg-panel" style={{ boxShadow: isBox ? boxShadowCss(p.layers.map((l) => ({ ...l, x: l.x / 4, y: l.y / 4, blur: l.blur / 4, spread: l.spread / 4 }))).replace(/\n\s*/g, ' ') : undefined }}>
                    {!isBox && <span className="block text-center text-[11px] leading-4 font-bold" style={{ textShadow: textShadowCss(p.layers.map((l) => ({ ...l, x: l.x / 3, y: l.y / 3, blur: l.blur / 3 }))).replace(/\n\s*/g, ' ') }}>A</span>}
                  </span>
                  {p.name}
                </button>
              ))}
            </div>
          ),
        },
      ]}
      right={[
        {
          id: 'layers',
          title: 'Layers',
          tab: 'Layers',
          controls: state.layers.length * 6,
          action: (
            <IconButton
              label="Add layer"
              disabled={state.layers.length >= 8}
              onClick={() => {
                setKeys({ next: keys.next + 1, ids: [...ids, keys.next] })
                set('layers', [...state.layers, L(0, 8, 16, 0, 20)])
              }}
            >
              <PlusIcon />
            </IconButton>
          ),
          content: (
            <AnimatePresence initial={false}>
              {state.layers.map((l, i) => (
                <motion.div
                  key={ids[i]}
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto', transition: ENTER }}
                  exit={{ opacity: 0, height: 0, transition: EXIT }}
                  className="flex flex-col gap-2 overflow-hidden border-b border-line pb-3 last:border-b-0"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-medium text-mute">Layer {i + 1}</span>
                    <IconButton
                      label={`Remove layer ${i + 1}`}
                      onClick={() => {
                        setKeys({ ...keys, ids: ids.filter((_, j) => j !== i) })
                        set('layers', state.layers.filter((_, j) => j !== i))
                      }}
                    >
                      <TrashIcon />
                    </IconButton>
                  </div>
                  <ColorField value={l.color} onChange={(v) => setLayer(i, { color: v })} alpha={false} />
                  <Slider id={`sh-x-${ids[i]}`} label="X" value={l.x} min={-64} max={64} step={1} unit="px" onChange={(v) => setLayer(i, { x: v })} />
                  <Slider id={`sh-y-${ids[i]}`} label="Y" value={l.y} min={-64} max={64} step={1} unit="px" onChange={(v) => setLayer(i, { y: v })} />
                  <Slider id={`sh-b-${ids[i]}`} label="Blur" value={l.blur} min={0} max={128} step={1} unit="px" onChange={(v) => setLayer(i, { blur: v })} />
                  {isBox && <Slider id={`sh-s-${ids[i]}`} label="Spread" value={l.spread} min={-32} max={32} step={1} unit="px" onChange={(v) => setLayer(i, { spread: v })} />}
                  <Slider id={`sh-o-${ids[i]}`} label="Opacity" value={l.opacity} min={0} max={100} step={1} unit="%" onChange={(v) => setLayer(i, { opacity: v })} />
                  {isBox && <Toggle label="Inset" checked={l.inset} onChange={(v) => setLayer(i, { inset: v })} />}
                </motion.div>
              ))}
            </AnimatePresence>
          ),
        },
        {
          id: 'preview',
          title: 'Preview',
          tab: 'Preview',
          controls: 3,
          content: (
            <>
              <Row label={isBox ? 'Card' : 'Text color'}>
                <ColorField value={state.surface} onChange={(v) => set('surface', v)} alpha={false} />
              </Row>
              <Row label="Background">
                <ColorField value={state.backdrop} onChange={(v) => set('backdrop', v)} alpha={false} />
              </Row>
              {isBox ? (
                <Slider id="sh-radius" label="Radius" value={state.radius} min={0} max={80} step={1} unit="px" onChange={(v) => set('radius', v)} />
              ) : (
                <Row label="Text" htmlFor="sh-text">
                  <TextInput id="sh-text" value={state.text} onChange={(v) => set('text', v)} />
                </Row>
              )}
            </>
          ),
        },
      ]}
    />
  )
}
