import { safeColor } from '../../../core/color/color.ts'
import { brutalCss, glassCss, neuCss, NEU_SHAPES } from '../../../core/css/generators.ts'
import { SURFACE_STYLES, type SurfaceState } from '../../../core/types.ts'
import { ColorField } from '../../components/ColorField.tsx'
import { Row, Select, Slider } from '../../components/controls.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import type { ToolProps } from '../types.ts'
import { CodeSection } from '../design/kit.tsx'
import { optionSection } from '../text/kit.tsx'

const STYLE_INFO = {
  glass: { name: 'Glassmorphism', glyph: 'glass' },
  neu: { name: 'Neumorphism', glyph: 'neu' },
  brutal: { name: 'Neo-brutalism', glyph: 'brut' },
} as const

/** Turns "a: b;" lines into a React style object (for the live preview). */
function styleFrom(css: string): React.CSSProperties {
  const out: Record<string, string> = {}
  for (const m of css.matchAll(/([a-z-]+):\s*([^;]+);/g)) {
    const key = m[1].replace(/^-webkit-/, 'Webkit-').replace(/-([a-z])/g, (_, c: string) => c.toUpperCase())
    out[key] = m[2].replace(/\n\s*/g, ' ')
  }
  return out as React.CSSProperties
}

/** Glass, neumorphic and neo-brutalist card styles as CSS. */
export function SurfaceTool({ state, onChange }: ToolProps<'surface'>) {
  const set = <K extends keyof SurfaceState>(k: K, v: SurfaceState[K]) => onChange({ ...state, [k]: v })
  const s = {
    ...state,
    tint: safeColor(state.tint, '#ffffff'),
    base: safeColor(state.base, '#e0e5ec'),
    fill: safeColor(state.fill, '#ffde59'),
    ink: safeColor(state.ink, '#111111'),
  }
  const body =
    s.style === 'glass'
      ? glassCss({ tint: s.tint, opacity: s.opacity, blur: s.blur, saturation: s.saturation, border: s.border, radius: s.radius })
      : s.style === 'neu'
        ? neuCss({ base: s.base, distance: s.distance, blur: s.softness, intensity: s.intensity, shape: s.shape, radius: s.radius })
        : brutalCss({ fill: s.fill, ink: s.ink, border: s.borderWidth, offset: s.offset, radius: s.radius })
  const css = `.card {\n  ${body.replace(/\n/g, '\n  ')}\n}`
  const backdrop =
    s.style === 'glass'
      ? { background: 'radial-gradient(at 20% 25%, #f472b6 0, transparent 45%), radial-gradient(at 80% 30%, #60a5fa 0, transparent 45%), radial-gradient(at 50% 85%, #fbbf24 0, transparent 50%), #818cf8' }
      : s.style === 'neu'
        ? { background: s.base }
        : { background: '#f5f0e8' }

  return (
    <TextTool
      toolId="surface"
      docName={state.name}
      fallbackName={s.style}
      extension="css"
      mime="text/css"
      outputLabel={STYLE_INFO[s.style].name}
      outputText={css}
      output={
        <>
          <div className="flex h-80 items-center justify-center" style={backdrop}>
            <div className="flex h-40 w-56 flex-col justify-end gap-1 p-5" style={styleFrom(body)}>
              <span className="text-[16px] font-semibold" style={{ color: s.style === 'brutal' ? s.ink : s.style === 'glass' ? '#fff' : '#4b5563' }}>
                {STYLE_INFO[s.style].name}
              </span>
              <span className="text-[12px]" style={{ color: s.style === 'brutal' ? s.ink : s.style === 'glass' ? 'rgb(255 255 255 / 0.8)' : '#6b7280' }}>
                A card in this style.
              </span>
            </div>
          </div>
          <CodeSection title="CSS" code={css} what="CSS" />
        </>
      }
      left={[
        optionSection({
          id: 'style',
          title: 'Style',
          value: s.style,
          options: SURFACE_STYLES.map((v) => ({ value: v, ...STYLE_INFO[v] })),
          onChange: (v) => set('style', v),
        }),
      ]}
      right={[
        s.style === 'glass'
          ? {
              id: 'glass',
              title: 'Glass',
              controls: 5,
              content: (
                <>
                  <Row label="Tint">
                    <ColorField value={state.tint} onChange={(v) => set('tint', v)} alpha={false} />
                  </Row>
                  <Slider id="sf-opacity" label="Fill" value={s.opacity} min={0} max={100} step={1} unit="%" onChange={(v) => set('opacity', v)} />
                  <Slider id="sf-blur" label="Blur" value={s.blur} min={0} max={40} step={1} unit="px" onChange={(v) => set('blur', v)} />
                  <Slider id="sf-sat" label="Saturation" value={s.saturation} min={50} max={300} step={5} unit="%" onChange={(v) => set('saturation', v)} />
                  <Slider id="sf-border" label="Border" value={s.border} min={0} max={100} step={1} unit="%" onChange={(v) => set('border', v)} />
                </>
              ),
            }
          : s.style === 'neu'
            ? {
                id: 'neu',
                title: 'Neumorphism',
                controls: 5,
                content: (
                  <>
                    <Row label="Base">
                      <ColorField value={state.base} onChange={(v) => set('base', v)} alpha={false} />
                    </Row>
                    <Row label="Shape">
                      <Select value={s.shape} options={NEU_SHAPES} labels={{ flat: 'Flat', concave: 'Concave', convex: 'Convex', pressed: 'Pressed' }} onChange={(v) => set('shape', v)} />
                    </Row>
                    <Slider id="sf-dist" label="Distance" value={s.distance} min={1} max={40} step={1} unit="px" onChange={(v) => set('distance', v)} />
                    <Slider id="sf-soft" label="Softness" value={s.softness} min={0} max={80} step={1} unit="px" onChange={(v) => set('softness', v)} />
                    <Slider id="sf-int" label="Intensity" value={s.intensity} min={0} max={100} step={1} unit="%" onChange={(v) => set('intensity', v)} />
                  </>
                ),
              }
            : {
                id: 'brutal',
                title: 'Neo-brutalism',
                controls: 4,
                content: (
                  <>
                    <Row label="Fill">
                      <ColorField value={state.fill} onChange={(v) => set('fill', v)} alpha={false} />
                    </Row>
                    <Row label="Ink">
                      <ColorField value={state.ink} onChange={(v) => set('ink', v)} alpha={false} />
                    </Row>
                    <Slider id="sf-bw" label="Border" value={s.borderWidth} min={0} max={8} step={1} unit="px" onChange={(v) => set('borderWidth', v)} />
                    <Slider id="sf-off" label="Shadow offset" value={s.offset} min={0} max={20} step={1} unit="px" onChange={(v) => set('offset', v)} />
                  </>
                ),
              },
        {
          id: 'shape',
          title: 'Corners',
          controls: 1,
          content: <Slider id="sf-radius" label="Radius" value={s.radius} min={0} max={48} step={1} unit="px" onChange={(v) => set('radius', v)} />,
        },
      ]}
    />
  )
}
