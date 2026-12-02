import { useMemo } from 'react'
import { BADGE_COLOR_PRESETS, buildBadgeSvg, resolveBadgeColor } from '../../core/badge.ts'
import {
  canCopyImages,
  copyBlobToClipboard,
  copyTextToClipboard,
  downloadBlob,
  downloadSvg,
  svgToPngBlob,
} from '../../core/export.ts'
import { BADGE_STYLES, type BadgeState } from '../../core/types.ts'
import { ExportBar } from '../components/ExportBar.tsx'
import { Field, Segmented, TextInput } from '../components/Field.tsx'
import { HistoryPanel } from '../components/HistoryPanel.tsx'
import type { ToolProps } from './types.ts'

const PNG_SCALE = 4

export function BadgeGen({ state, onChange }: ToolProps<'badge'>) {
  const set = <K extends keyof BadgeState>(key: K, value: BadgeState[K]) =>
    onChange({ ...state, [key]: value })

  const svg = useMemo(() => buildBadgeSvg(state), [state])
  const filename = [state.label, state.message].filter(Boolean).join('-').replace(/[^\w.-]+/g, '-') || 'badge'

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="flex min-w-0 flex-col gap-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Label">
            <TextInput value={state.label} onChange={(v) => set('label', v)} placeholder="build" />
          </Field>
          <Field label="Message">
            <TextInput value={state.message} onChange={(v) => set('message', v)} placeholder="passing" />
          </Field>
          <ColorField label="Message color" value={state.color} onChange={(v) => set('color', v)} />
          <ColorField label="Label color" value={state.labelColor} onChange={(v) => set('labelColor', v)} />
        </div>

        <Field label="Style" group>
          <div>
            <Segmented
              value={state.style}
              options={BADGE_STYLES.map((s) => ({ value: s, label: s }))}
              onChange={(v) => set('style', v)}
            />
          </div>
        </Field>

        <div className="flex flex-col gap-4 rounded-md border border-zinc-200 p-6">
          <div className="flex flex-wrap items-center gap-8">
            {/* buildBadgeSvg escapes all user text, so injecting it is safe. */}
            <div dangerouslySetInnerHTML={{ __html: svg }} />
            <div className="origin-left scale-[2]" dangerouslySetInnerHTML={{ __html: svg }} />
          </div>
        </div>

        <ExportBar
          actions={[
            { id: 'svg', label: 'Download SVG', run: () => downloadSvg(svg, `${filename}.svg`) },
            {
              id: 'png',
              label: 'Download PNG',
              run: async () => downloadBlob(await svgToPngBlob(svg, { scale: PNG_SCALE }), `${filename}.png`),
            },
            {
              id: 'copy-svg',
              label: 'Copy SVG',
              doneLabel: 'Copied',
              run: () => copyTextToClipboard(svg),
            },
            {
              id: 'copy-png',
              label: 'Copy PNG',
              doneLabel: 'Copied',
              disabled: !canCopyImages(),
              run: () => copyBlobToClipboard(svgToPngBlob(svg, { scale: PNG_SCALE })),
            },
          ]}
        />
      </div>

      <aside>
        <HistoryPanel
          tool="badge"
          current={state}
          onRestore={onChange}
          describe={(s) => `${s.style}, ${s.color}`}
        />
      </aside>
    </div>
  )
}

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  const resolved = resolveBadgeColor(value)
  const pickerValue = /^#[0-9a-f]{6}$/i.test(resolved) ? resolved : expandHex(resolved)

  return (
    <Field label={label} group>
      <div className="flex flex-col gap-2">
        <div className="flex gap-2">
          <input
            type="color"
            value={pickerValue}
            onChange={(e) => onChange(e.target.value)}
            className="h-8 w-10 shrink-0"
            aria-label={`${label} picker`}
          />
          <input
            value={value}
            aria-label={label}
            onChange={(e) => onChange(e.target.value)}
            className="min-w-0 flex-1 rounded-md border border-zinc-300 px-2 py-1 font-mono text-sm"
          />
        </div>
        <div className="flex flex-wrap gap-1">
          {Object.entries(BADGE_COLOR_PRESETS).map(([name, hex]) => (
            <button
              key={name}
              type="button"
              title={`${name} ${hex}`}
              onClick={() => onChange(name)}
              className="rounded px-1.5 py-0.5 text-[11px] text-white"
              style={{ background: hex }}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
    </Field>
  )
}

function expandHex(color: string): string {
  const m = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(color)
  return m ? `#${m[1]}${m[1]}${m[2]}${m[2]}${m[3]}${m[3]}` : '#000000'
}
