import { contrastRatio, parseColor, toHex, tryParseColor } from '../../../core/color/color.ts'
import { harmony, HARMONY_INFO, nearestShade, paletteTokens, shadeScale } from '../../../core/color/palette.ts'
import { HARMONY_IDS, PALETTE_FORMAT_IDS, type PaletteState } from '../../../core/types.ts'
import { ColorField } from '../../components/ColorField.tsx'
import { Row, Select, TextInput } from '../../components/controls.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import type { ToolProps } from '../types.ts'
import { CodeSection, PreviewHeading } from '../design/kit.tsx'
import { optionSection } from '../text/kit.tsx'
import { Chip, inkOn } from './kit.tsx'

const FORMAT_LABEL = { css: 'CSS variables', tailwind: 'Tailwind v4 @theme', scss: 'Sass variables', json: 'JSON' } as const
const EXT = { css: 'css', tailwind: 'css', scss: 'scss', json: 'json' } as const

/** Harmonies and a 50–950 shade scale from one color, as tokens. */
export function PaletteTool({ state, onChange }: ToolProps<'palette'>) {
  const set = <K extends keyof PaletteState>(k: K, v: PaletteState[K]) => onChange({ ...state, [k]: v })
  const parsed = tryParseColor(state.base)
  const base = parsed ?? parseColor('#3b82f6')
  const prefix = state.prefix.trim().replace(/[^\w-]+/g, '-') || 'color'
  const colors = harmony(base, state.harmony)
  const shades = shadeScale(base)
  const near = nearestShade(base)
  const entries = [
    ...shades.map((s) => ({ name: `${prefix}-${s.step}`, color: s.color })),
    ...colors.slice(state.harmony === 'monochrome' ? 0 : 1).map((c, i) => ({ name: `${prefix}-accent-${i + 1}`, color: c })),
  ]
  const code = paletteTokens(entries, state.format)
  const white = parseColor('#fff')

  return (
    <TextTool
      toolId="palette"
      docName={state.name}
      fallbackName={`${prefix}-palette`}
      extension={EXT[state.format]}
      outputLabel={HARMONY_INFO[state.harmony].name}
      outputMeta={`${toHex(base)} · closest to ${near}`}
      outputText={code}
      error={parsed ? null : { message: `Couldn't read "${state.base}" as a color.` }}
      output={
        <>
          <PreviewHeading meta="click a color to copy it">Harmony</PreviewHeading>
          <div className="flex h-32 gap-1 p-4">
            {colors.map((c, i) => (
              <div key={i} className="flex min-w-0 flex-1 flex-col gap-1">
                <Chip color={c} className="min-h-0 flex-1 rounded-float" />
                <span className="truncate text-center font-mono text-[12px] text-mute">{toHex(c)}</span>
              </div>
            ))}
          </div>
          <PreviewHeading meta="contrast on white">Shades</PreviewHeading>
          <div className="flex flex-col gap-px p-4">
            {shades.map((s) => (
              <div key={s.step} className="flex h-bar items-center gap-3 rounded-[6px] px-3 font-mono text-[12px]" style={{ background: toHex(s.color), color: inkOn(s.color) }}>
                <span className="w-10">{s.step}</span>
                <span className="flex-1">{toHex(s.color)}</span>
                {s.step === near && <span className="font-sans">≈ base</span>}
                <span className="tabular-nums opacity-80">{contrastRatio(s.color, white).toFixed(1)}</span>
              </div>
            ))}
          </div>
          <CodeSection title={FORMAT_LABEL[state.format]} code={code} what="Tokens" />
        </>
      }
      left={[
        optionSection({
          id: 'harmony',
          title: 'Harmony',
          value: state.harmony,
          options: HARMONY_IDS.map((h) => ({ value: h, name: HARMONY_INFO[h].name, glyph: String(HARMONY_INFO[h].offsets.length) })),
          onChange: (v) => set('harmony', v),
        }),
      ]}
      right={[
        {
          id: 'base',
          title: 'Base color',
          controls: 1,
          content: <ColorField value={state.base} onChange={(v) => set('base', v)} alpha={false} />,
        },
        {
          id: 'tokens',
          title: 'Tokens',
          controls: 2,
          content: (
            <>
              <Row label="Name" htmlFor="palette-prefix">
                <TextInput id="palette-prefix" value={state.prefix} onChange={(v) => set('prefix', v)} placeholder="brand" mono />
              </Row>
              <Row label="Format">
                <Select value={state.format} options={PALETTE_FORMAT_IDS} labels={FORMAT_LABEL} onChange={(v) => set('format', v)} />
              </Row>
            </>
          ),
        },
      ]}
    />
  )
}
