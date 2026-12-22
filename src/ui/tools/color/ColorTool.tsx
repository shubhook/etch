import {
  colorName,
  contrastRatio,
  formatColor,
  COLOR_FORMATS,
  parseColor,
  toCmykString,
  toHex,
  tryParseColor,
  type Rgba,
} from '../../../core/color/color.ts'
import { shadeScale } from '../../../core/color/palette.ts'
import { Picker } from '../../components/ColorField.tsx'
import { SwatchList } from '../../components/controls.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import type { ToolProps } from '../types.ts'
import { CodeSection, PreviewHeading } from '../design/kit.tsx'
import { rowsText, ValueRows, type ValueRow } from '../net/ValueRows.tsx'
import { paneInput } from '../gen/form.tsx'
import { Chip, inkOn } from './kit.tsx'

const PRESETS = [
  ['#ef4444', 'Red'],
  ['#f97316', 'Orange'],
  ['#eab308', 'Yellow'],
  ['#22c55e', 'Green'],
  ['#14b8a6', 'Teal'],
  ['#3b82f6', 'Blue'],
  ['#6366f1', 'Indigo'],
  ['#a855f7', 'Purple'],
  ['#ec4899', 'Pink'],
  ['#71717a', 'Gray'],
] as const

const FORMAT_LABEL = { hex: 'HEX', rgb: 'RGB', hsl: 'HSL', hwb: 'HWB', oklch: 'OKLCH', oklab: 'OKLab' } as const

/** Pick or paste a color and get it in every CSS format, with shades and contrast. */
export function ColorTool({ state, onChange }: ToolProps<'color'>) {
  const parsed = tryParseColor(state.value)
  const color: Rgba = parsed ?? parseColor('#000')
  const set = (value: string) => onChange({ ...state, value })
  const name = parsed ? colorName(parsed) : null
  const rows: ValueRow[] = parsed
    ? [
        ...COLOR_FORMATS.map((f) => ({ label: FORMAT_LABEL[f], value: formatColor(color, f) })),
        { label: 'CMYK', value: toCmykString(color), hint: 'approximate' },
        ...(name ? [{ label: 'CSS name', value: name }] : []),
      ]
    : []
  const white = contrastRatio(color, parseColor('#fff'))
  const black = contrastRatio(color, parseColor('#000'))
  const shades = shadeScale(color)

  const picker = (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-auto px-5 py-3">
      <input
        aria-label="Color"
        value={state.value}
        onChange={(e) => set(e.target.value)}
        placeholder="#3b82f6, rgb(…), oklch(…)"
        spellCheck={false}
        className={`${paneInput} font-mono ${parsed ? '' : 'text-del-ink'}`}
      />
      <Picker color={color} alpha onChange={(c) => set(toHex(c))} />
      <div className="flex h-20 items-end rounded-float p-3 font-mono text-[13px]" style={{ background: toHex(color), color: inkOn(color) }}>
        {toHex(color)}
      </div>
    </div>
  )

  return (
    <TextTool
      toolId="color"
      docName={state.name}
      fallbackName="color"
      extension="txt"
      inputView={picker}
      inputLabel="Color"
      inputMeta={name ?? undefined}
      outputLabel="Formats"
      outputMeta={null}
      outputText={rowsText(rows)}
      error={parsed ? null : { message: `Couldn't read "${state.value}". Try #3b82f6, rgb(59 130 246), hsl(217 91% 60%) or oklch(62% 0.19 260).` }}
      output={
        <>
          <ValueRows rows={rows} />
          <PreviewHeading meta="click to copy">Shades</PreviewHeading>
          <div className="grid grid-cols-11 gap-1 p-5">
            {shades.map((s) => (
              <div key={s.step} className="flex min-w-0 flex-col items-center gap-1">
                <Chip color={s.color} label={String(s.step)} className="h-bar w-full rounded-[6px]" />
                <span className="text-[10px] text-mute tabular-nums">{s.step}</span>
              </div>
            ))}
          </div>
          <PreviewHeading>Contrast</PreviewHeading>
          <div className="grid grid-cols-2 gap-2 p-5 text-[13px]">
            {[
              ['On white', '#ffffff', white],
              ['On black', '#000000', black],
            ].map(([label, bg, ratio]) => (
              <div key={label as string} className="flex flex-col gap-1 rounded-float border border-line p-3" style={{ background: bg as string }}>
                <span style={{ color: toHex(color) }} className="text-[18px] font-semibold">
                  Aa
                </span>
                <span className={bg === '#000000' ? 'text-white/70' : 'text-black/60'}>
                  {label}: {(ratio as number).toFixed(2)}:1 {(ratio as number) >= 4.5 ? 'AA' : (ratio as number) >= 3 ? 'AA large' : 'fails'}
                </span>
              </div>
            ))}
          </div>
          <CodeSection title="CSS custom property" code={`--color: ${toHex(color)};`} what="CSS" />
        </>
      }
      left={[
        {
          id: 'presets',
          title: 'Colors',
          controls: 1,
          content: (
            <SwatchList label="Colors" value={state.value.toLowerCase()} onChange={set} options={PRESETS.map(([value, name]) => ({ value, name, hint: value }))} />
          ),
        },
      ]}
    />
  )
}
