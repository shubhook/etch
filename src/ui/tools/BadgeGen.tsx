import { useMemo } from 'react'
import { BADGE_COLOR_PRESETS, buildBadgeSvg, resolveBadgeColor } from '../../core/badge.ts'
import {
  canCopyImages,
  copyBlobToClipboard,
  copyTextToClipboard,
  downloadBlob,
  downloadSvg,
  svgSize,
  svgToPngBlob,
} from '../../core/export.ts'
import { BADGE_STYLES, type BadgeState } from '../../core/types.ts'
import { Button, Readout, Row, Segmented, TextInput } from '../components/controls.tsx'
import { useRunAction, type ExportAction } from '../components/ExportMenu.tsx'
import type { PanelSection } from '../components/SettingsPanel.tsx'
import { Stage, useZoom, ZoomToolbar } from '../components/Stage.tsx'
import { ToolLayout } from '../components/ToolLayout.tsx'
import type { ToolProps } from './types.ts'

const PNG_SCALE = 4
const STYLE_LABELS: Record<BadgeState['style'], string> = {
  flat: 'Flat',
  'flat-square': 'Square',
  plastic: 'Plastic',
}

export function BadgeGen({ state, onChange }: ToolProps<'badge'>) {
  const set = <K extends keyof BadgeState>(key: K, value: BadgeState[K]) => onChange({ ...state, [key]: value })

  const svg = useMemo(() => buildBadgeSvg(state), [state])
  const size = svgSize(svg)
  const zoom = useZoom(4)
  const runAction = useRunAction()

  const filename =
    [state.label, state.message].filter(Boolean).join('-').replace(/[^\w.-]+/g, '-') || 'badge'

  const exports: ExportAction[] = [
    { id: 'svg', label: 'Download SVG', done: `Downloaded ${filename}.svg`, run: () => downloadSvg(svg, `${filename}.svg`) },
    {
      id: 'png',
      label: `Download PNG @${PNG_SCALE}x`,
      short: 'Download PNG',
      done: `Downloaded ${filename}.png`,
      run: async () => downloadBlob(await svgToPngBlob(svg, { scale: PNG_SCALE }), `${filename}.png`),
    },
    { id: 'copy-svg', label: 'Copy SVG markup', short: 'Copy SVG', done: 'SVG copied', run: () => copyTextToClipboard(svg) },
    {
      id: 'copy-png',
      label: 'Copy PNG',
      done: 'PNG copied',
      disabled: !canCopyImages(),
      run: () => copyBlobToClipboard(svgToPngBlob(svg, { scale: PNG_SCALE })),
    },
  ]

  const sections: PanelSection[] = [
    {
      id: 'style',
      title: 'Style',
      controls: 1,
      content: (
        <Row label="Shape">
          <Segmented
            label="Badge style"
            value={state.style}
            options={BADGE_STYLES.map((s) => ({ value: s, label: STYLE_LABELS[s] }))}
            onChange={(v) => set('style', v)}
          />
        </Row>
      ),
    },
    {
      id: 'colors',
      title: 'Colors',
      controls: 2,
      content: (
        <>
          <ColorRow id="badge-color" label="Message" value={state.color} onChange={(v) => set('color', v)} />
          <div className="grid grid-cols-[96px_minmax(0,1fr)] gap-2 pb-1">
            <span />
            <div className="flex flex-wrap gap-1">
              {Object.entries(BADGE_COLOR_PRESETS).map(([name, hex]) => (
                <button
                  key={name}
                  type="button"
                  title={name}
                  aria-label={`Message color ${name}`}
                  aria-pressed={state.color === name}
                  onClick={() => set('color', name)}
                  className="size-[18px] rounded-[3px] border border-line aria-pressed:outline-2 aria-pressed:outline-offset-2 aria-pressed:outline-ink"
                  style={{ background: hex }}
                />
              ))}
            </div>
          </div>
          <ColorRow id="badge-label-color" label="Label" value={state.labelColor} onChange={(v) => set('labelColor', v)} />
        </>
      ),
    },
    {
      id: 'text',
      title: 'Text',
      controls: 2,
      content: (
        <>
          <Row label="Label" htmlFor="badge-label">
            <TextInput id="badge-label" value={state.label} onChange={(v) => set('label', v)} placeholder="build" />
          </Row>
          <Row label="Message" htmlFor="badge-message">
            <TextInput id="badge-message" value={state.message} onChange={(v) => set('message', v)} placeholder="passing" />
          </Row>
        </>
      ),
    },
    {
      id: 'export',
      title: 'Export',
      controls: 1,
      content: (
        <>
          <Readout label="Size" value={`${size.width} × ${size.height}`} />
          <Readout label={`PNG @${PNG_SCALE}x`} value={`${size.width * PNG_SCALE} × ${size.height * PNG_SCALE}`} />
          <Readout label="SVG" value={`${new Blob([svg]).size} B`} />
          <Readout label="Actual size" value={<span className="inline-flex align-middle" dangerouslySetInnerHTML={{ __html: svg }} />} />
          <div className="mt-2 grid grid-cols-2 gap-2">
            {exports.map((a, i) => (
              <Button key={a.id} variant={i === 0 ? 'primary' : 'default'} disabled={a.disabled} onClick={() => runAction(a)}>
                {a.short ?? a.label}
              </Button>
            ))}
          </div>
        </>
      ),
    },
  ]

  const canvas = (
    <Stage zoom={zoom} frameClassName="rounded-frame border border-line bg-panel p-8 shadow-hard">
      {/* buildBadgeSvg escapes all user text, so injecting it is safe. */}
      <div className="flex leading-none" dangerouslySetInnerHTML={{ __html: svg }} />
    </Stage>
  )

  return (
    <ToolLayout toolId="badge" canvas={canvas} toolbar={<ZoomToolbar zoom={zoom} />} sections={sections} exports={exports} />
  )
}

function ColorRow({
  id,
  label,
  value,
  onChange,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
}) {
  const resolved = resolveBadgeColor(value)
  const pickerValue = /^#[0-9a-f]{6}$/i.test(resolved) ? resolved : expandHex(resolved)
  return (
    <Row label={label} htmlFor={id}>
      <div className="flex gap-2">
        <input
          type="color"
          value={pickerValue}
          onChange={(e) => onChange(e.target.value)}
          aria-label={`${label} color picker`}
          className="h-9 w-10 shrink-0 cursor-pointer rounded-[4px] border border-line bg-transparent p-0.5"
        />
        <TextInput id={id} value={value} onChange={onChange} mono />
      </div>
    </Row>
  )
}

function expandHex(color: string): string {
  const m = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(color)
  return m ? `#${m[1]}${m[1]}${m[2]}${m[2]}${m[3]}${m[3]}` : '#000000'
}
