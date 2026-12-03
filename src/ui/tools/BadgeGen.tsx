import { useMemo } from 'react'
import { BADGE_COLOR_PRESETS, buildBadgeSvg, resolveBadgeColor, type BadgeColorPreset } from '../../core/badge.ts'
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
import { Button, PresetGrid, Readout, Row, TextInput } from '../components/controls.tsx'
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
const COLOR_LABELS: Record<BadgeColorPreset, string> = {
  brightgreen: 'Bright green',
  green: 'Green',
  yellow: 'Yellow',
  orange: 'Orange',
  red: 'Red',
  blue: 'Blue',
  lightgrey: 'Grey',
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

  const left: PanelSection[] = [
    {
      id: 'style',
      title: 'Style',
      controls: 1,
      content: (
        <PresetGrid
          label="Badge style"
          value={state.style}
          onChange={(v) => set('style', v)}
          options={BADGE_STYLES.map((s) => ({
            value: s,
            name: STYLE_LABELS[s],
            preview: <StylePreview svg={buildBadgeSvg({ ...state, style: s })} />,
          }))}
        />
      ),
    },
    {
      id: 'color',
      title: 'Color',
      controls: 1,
      content: (
        <PresetGrid
          label="Message color"
          value={state.color in BADGE_COLOR_PRESETS ? (state.color as BadgeColorPreset) : null}
          onChange={(v) => set('color', v)}
          options={(Object.entries(BADGE_COLOR_PRESETS) as [BadgeColorPreset, string][]).map(([name, hex]) => ({
            value: name,
            name: COLOR_LABELS[name],
            preview: <span className="size-full" style={{ background: hex }} />,
          }))}
        />
      ),
    },
  ]

  const right: PanelSection[] = [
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
      id: 'colors',
      title: 'Colors',
      controls: 2,
      content: (
        <>
          <ColorRow id="badge-color" label="Message" value={state.color} onChange={(v) => set('color', v)} />
          <ColorRow id="badge-label-color" label="Label" value={state.labelColor} onChange={(v) => set('labelColor', v)} />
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
    <Stage zoom={zoom} frameClassName="rounded-frame border border-line bg-panel p-8 shadow-frame">
      {/* buildBadgeSvg escapes all user text, so injecting it is safe. */}
      <div className="flex leading-none" dangerouslySetInnerHTML={{ __html: svg }} />
    </Stage>
  )

  return (
    <ToolLayout toolId="badge" canvas={canvas} toolbar={<ZoomToolbar zoom={zoom} />} left={left} right={right} exports={exports} />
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
          className="h-9 w-10 shrink-0 cursor-pointer rounded-control border border-line bg-transparent p-0.5"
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

/** The badge in one style, shrunk to fit a preset chip. */
function StylePreview({ svg }: { svg: string }) {
  return (
    <span
      className="flex w-full items-center justify-center px-1 [&>svg]:h-auto [&>svg]:max-w-full"
      // buildBadgeSvg escapes all user text, so injecting it is safe.
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  )
}
