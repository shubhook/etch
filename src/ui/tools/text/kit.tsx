// Small pieces shared by the text tools: option lists, counts and the indent
// control.

import { INDENTS, type Indent } from '../../../core/types.ts'
import { Row, Segmented, SwatchList } from '../../components/controls.tsx'
import { Select } from '../../components/Select.tsx'
import type { PanelSection } from '../../components/SettingsPanel.tsx'

/** One choice from a short list: rows in the panel, a segmented control or a dropdown in the control bar. */
export function optionSection<T extends string>({
  id,
  title,
  value,
  options,
  onChange,
}: {
  id: string
  title: string
  value: T
  options: { value: T; name: string; hint?: string }[]
  onChange: (value: T) => void
}): PanelSection {
  return {
    id,
    title,
    controls: 1,
    compact:
      options.length <= 4 && options.reduce((n, o) => n + o.name.length, 0) <= 36 ? (
        <Segmented label={title} value={value} options={options.map((o) => ({ value: o.value, label: o.name }))} onChange={onChange} />
      ) : (
        <div className="flex items-center gap-2 text-[13px] whitespace-nowrap text-mute">
          {title}
          <Select
            label={title}
            value={value}
            options={options.map((o) => o.value)}
            labels={Object.fromEntries(options.map((o) => [o.value, o.name])) as Record<T, string>}
            onChange={onChange}
          />
        </div>
      ),
    content: <SwatchList label={title} value={value} onChange={onChange} swatches={false} options={options} />,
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
