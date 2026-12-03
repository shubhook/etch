// Small pieces shared by the text tools: glyph swatches/icons, option lists,
// and the indent control.

import type { ComponentType } from 'react'
import { INDENTS, type Indent } from '../../../core/types.ts'
import { Row, Segmented, SwatchList } from '../../components/controls.tsx'
import type { PanelSection } from '../../components/SettingsPanel.tsx'

/** A short mono label in a soft chip, used as a list swatch ("B64", "{}"). */
export function Glyph({ text }: { text: string }) {
  return (
    <span className="inline-flex h-5 min-w-8 shrink-0 items-center justify-center rounded-[6px] bg-sunken px-1 font-mono text-[10px] leading-none text-ink">
      {text}
    </span>
  )
}

/** A tool icon drawn from text, for catalog cards and the rail (e.g. "{}" for JSON). */
export function glyphIcon(text: string): ComponentType<{ size?: number }> {
  function GlyphIcon({ size = 18 }: { size?: number }) {
    return (
      <span
        aria-hidden="true"
        className="inline-flex shrink-0 items-center justify-center font-mono leading-none font-semibold tracking-tight"
        style={{ width: size, height: size, fontSize: text.length > 2 ? size * 0.42 : size * 0.6 }}
      >
        {text}
      </span>
    )
  }
  return GlyphIcon
}

/** A left-panel section listing options with glyph swatches. */
export function optionSection<T extends string>({
  id,
  title,
  icon,
  value,
  options,
  onChange,
}: {
  id: string
  title: string
  icon?: ComponentType<{ size?: number }>
  value: T
  options: { value: T; name: string; glyph: string; hint?: string }[]
  onChange: (value: T) => void
}): PanelSection {
  return {
    id,
    title,
    icon,
    controls: 1,
    content: (
      <SwatchList
        label={title}
        value={value}
        onChange={onChange}
        options={options.map((o) => ({ value: o.value, name: o.name, hint: o.hint, swatch: <Glyph text={o.glyph} /> }))}
      />
    ),
  }
}

/** A full-width "label ... value" line, for counts whose labels are too long for the 96px label column. */
export function Stat({ label, value }: { label: React.ReactNode; value: React.ReactNode }) {
  return (
    <div className="flex min-h-7 items-center justify-between gap-3 text-[13px]">
      <span className="text-mute">{label}</span>
      <span className="font-mono tabular-nums">{value}</span>
    </div>
  )
}

export const INDENT_STRINGS: Record<Indent, string> = { '2': '  ', '4': '    ', tab: '\t' }

export function IndentRow({ value, onChange }: { value: Indent; onChange: (v: Indent) => void }) {
  return (
    <Row label="Indent">
      <Segmented
        label="Indent"
        value={value}
        options={INDENTS.map((i) => ({ value: i, label: i === 'tab' ? 'Tab' : i }))}
        onChange={onChange}
      />
    </Row>
  )
}
