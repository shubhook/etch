import { useMemo } from 'react'
import { safeColor } from '../../../core/color/color.ts'
import { canCopyImages, copyBlobToClipboard, copyTextToClipboard, downloadBlob, downloadSvg, svgToPngBlob } from '../../../core/export.ts'
import { placeholderLabel, placeholderSvg } from '../../../core/svg/icon.ts'
import { formatBytes, svgDataUri } from '../../../core/svg/svg.ts'
import { exportBaseName, ICON_FONTS, type PlaceholderState } from '../../../core/types.ts'
import { ColorField } from '../../components/ColorField.tsx'
import { Button, NumberInput, Readout, Row, Select, Slider, TextInput } from '../../components/controls.tsx'
import type { ExportAction } from '../../components/ExportMenu.tsx'
import { AspectIcon } from '../../components/icons.tsx'
import type { PanelSection } from '../../components/SettingsPanel.tsx'
import { Stage, useZoom, ZoomToolbar } from '../../components/Stage.tsx'
import { ToolLayout } from '../../components/ToolLayout.tsx'
import { SwapIcon } from '../../components/icons.tsx'
import { SwatchList } from '../../components/controls.tsx'
import type { ToolProps } from '../types.ts'
import { SvgImg } from './kit.tsx'

const PRESETS = [
  { id: '1200x630', name: 'Open Graph', w: 1200, h: 630 },
  { id: '1600x900', name: 'Twitter / X card', w: 1600, h: 900 },
  { id: '1920x1080', name: 'Full HD', w: 1920, h: 1080 },
  { id: '1080x1080', name: 'Square post', w: 1080, h: 1080 },
  { id: '1080x1920', name: 'Story', w: 1080, h: 1920 },
  { id: '800x600', name: '4:3', w: 800, h: 600 },
  { id: '300x250', name: 'Ad rectangle', w: 300, h: 250 },
  { id: '728x90', name: 'Leaderboard ad', w: 728, h: 90 },
  { id: '150x150', name: 'Avatar', w: 150, h: 150 },
] as const

const FONT_LABEL = { sans: 'Sans serif', serif: 'Serif', mono: 'Monospace', rounded: 'Rounded' } as const

/** Placeholder Image Generator: a sized image with its dimensions on it, as SVG, PNG or a data URI. */
export function PlaceholderTool({ state, onChange }: ToolProps<'placeholder'>) {
  const set = <K extends keyof PlaceholderState>(k: K, v: PlaceholderState[K]) => onChange({ ...state, [k]: v })
  const svg = useMemo(
    () => placeholderSvg({ ...state, bg: safeColor(state.bg, '#e4e4e7'), fg: safeColor(state.fg, '#71717a') }),
    [state],
  )
  const zoom = useZoom(1)
  const base = exportBaseName(state.name, `placeholder-${state.width}x${state.height}`)
  const uri = svgDataUri(svg)
  const png = () => svgToPngBlob(svg, { scale: 1 })
  const preset = PRESETS.find((p) => p.w === state.width && p.h === state.height)?.id ?? ''

  const exports: ExportAction[] = [
    { id: 'png', label: 'Download PNG', done: `Downloaded ${base}.png`, run: async () => downloadBlob(await png(), `${base}.png`) },
    { id: 'svg', label: 'Download SVG', done: `Downloaded ${base}.svg`, run: () => downloadSvg(svg, `${base}.svg`) },
    { id: 'copy-png', label: 'Copy PNG', done: 'PNG copied', disabled: !canCopyImages(), run: () => copyBlobToClipboard(png()) },
    { id: 'uri', label: 'Copy as data URI', short: 'Copy data URI', done: 'Data URI copied', run: () => copyTextToClipboard(uri) },
    {
      id: 'img',
      label: 'Copy <img> tag',
      done: '<img> tag copied',
      run: () => copyTextToClipboard(`<img src="${uri}" width="${state.width}" height="${state.height}" alt="${placeholderLabel(state).replace(/"/g, '&quot;')}">`),
    },
  ]

  const left: PanelSection[] = [
    {
      id: 'presets',
      icon: AspectIcon,
      title: 'Sizes',
      controls: 1,
      content: (
        <SwatchList
          label="Size preset"
          value={preset}
          onChange={(id) => {
            const p = PRESETS.find((x) => x.id === id)
            if (p) onChange({ ...state, width: p.w, height: p.h })
          }}
          options={PRESETS.map((p) => ({
            value: p.id,
            name: p.name,
            hint: `${p.w}×${p.h}`,
            swatch: <AspectSwatch w={p.w} h={p.h} />,
          }))}
        />
      ),
    },
  ]

  const right: PanelSection[] = [
    {
      id: 'size',
      title: 'Size',
      controls: 3,
      content: (
        <>
          <Row label="Width" htmlFor="ph-w">
            <NumberInput id="ph-w" value={state.width} min={1} max={4096} unit="px" onChange={(v) => set('width', Math.round(v))} />
          </Row>
          <Row label="Height" htmlFor="ph-h">
            <NumberInput id="ph-h" value={state.height} min={1} max={4096} unit="px" onChange={(v) => set('height', Math.round(v))} />
          </Row>
          <Button onClick={() => onChange({ ...state, width: state.height, height: state.width })}>
            <SwapIcon />
            Swap width and height
          </Button>
        </>
      ),
    },
    {
      id: 'text',
      title: 'Text',
      controls: 3,
      content: (
        <>
          <Row label="Label" htmlFor="ph-text">
            <TextInput id="ph-text" value={state.text} onChange={(v) => set('text', v)} placeholder={`${state.width} × ${state.height}`} />
          </Row>
          <Row label="Font">
            <Select value={state.font} options={ICON_FONTS} labels={FONT_LABEL} onChange={(v) => set('font', v)} />
          </Row>
          <Slider id="ph-size" label="Size" value={state.textSize} min={5} max={100} step={1} unit="%" onChange={(v) => set('textSize', v)} />
        </>
      ),
    },
    {
      id: 'colors',
      title: 'Colors',
      controls: 2,
      content: (
        <>
          <Row label="Background">
            <ColorField value={state.bg} onChange={(v) => set('bg', v)} />
          </Row>
          <Row label="Text">
            <ColorField value={state.fg} onChange={(v) => set('fg', v)} />
          </Row>
        </>
      ),
    },
    {
      id: 'export',
      title: 'Export',
      controls: 0,
      content: (
        <>
          <Readout label="Size" value={`${state.width} × ${state.height}`} />
          <Readout label="SVG" value={formatBytes(new Blob([svg]).size)} />
        </>
      ),
    },
  ]

  const canvas = (
    <Stage zoom={zoom} frameClassName="rounded-frame border border-line bg-panel p-2 shadow-frame">
      <SvgImg svg={svg} alt={placeholderLabel(state)} className="block" style={{ width: state.width, height: state.height }} />
    </Stage>
  )

  return <ToolLayout toolId="placeholder" canvas={canvas} toolbar={<ZoomToolbar zoom={zoom} />} left={left} right={right} exports={exports} />
}

/** The preset's aspect ratio as a small outlined box. */
function AspectSwatch({ w, h }: { w: number; h: number }) {
  const k = 16 / Math.max(w, h)
  return (
    <span className="flex size-4 shrink-0 items-center justify-center">
      <span className="border border-mute" style={{ width: Math.max(3, w * k), height: Math.max(3, h * k) }} />
    </span>
  )
}
