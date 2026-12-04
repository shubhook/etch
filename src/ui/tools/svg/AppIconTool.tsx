import { downloadBlob } from '../../../core/export.ts'
import type { IconShape } from '../../../core/svg/icon.ts'
import { appIconFiles, MASKABLE_SCALE } from '../../../core/svg/iconsets.ts'
import { APP_ICON_MASKS, exportBaseName, type AppIconState } from '../../../core/types.ts'
import { zip } from '../../../core/zip.ts'
import { ColorField } from '../../components/ColorField.tsx'
import { Readout, Row, Toggle } from '../../components/controls.tsx'
import type { ExportAction } from '../../components/ExportMenu.tsx'
import type { PanelSection } from '../../components/SettingsPanel.tsx'
import { ToolLayout } from '../../components/ToolLayout.tsx'
import { OVERLAY_CLEARANCE, useNarrow } from '../../shell.ts'
import { optionSection } from '../text/kit.tsx'
import type { ToolProps } from '../types.ts'
import { bytesBlob, drawIcon, DropHint, dropHandlers, glyphSections, hexOf, iconContent, pngBytes, renderIconFiles, sourceSection, SvgImg, useIconSource } from './kit.tsx'

const MASK_INFO = {
  squircle: { name: 'iOS', glyph: '▢', radius: '22.5%' },
  circle: { name: 'Android round', glyph: '○', radius: '50%' },
  square: { name: 'Square', glyph: '□', radius: '0' },
} as const

/** App Icon Generator: one square icon, exported in the sizes iOS, Android and the web ask for. */
export function AppIconTool({ state, onChange }: ToolProps<'appicon'>) {
  const set = <K extends keyof AppIconState>(k: K, v: AppIconState[K]) => onChange({ ...state, [k]: v })
  const src = useIconSource()
  const narrow = useNarrow()
  const content = iconContent(state, src)
  const draw = (size: number, shape: IconShape, scale = 1) => drawIcon(content!, state, size, shape, scale)
  const base = exportBaseName(state.name, 'app-icon')
  const files = appIconFiles({ ios: state.ios, android: state.android, pwa: state.pwa, bg: hexOf(state.bg) })
  const pngCount = files.filter((f) => f.type === 'png').length

  const exports: ExportAction[] = [
    {
      id: 'zip',
      label: `Download all (${pngCount} PNGs, .zip)`,
      short: 'Download all',
      done: `Downloaded ${base}.zip`,
      disabled: !content || files.length === 0,
      run: async () => downloadBlob(bytesBlob(zip(await renderIconFiles(files, draw)), 'application/zip'), `${base}.zip`),
    },
    {
      id: '1024',
      label: 'Download 1024 PNG',
      done: `Downloaded ${base}-1024.png`,
      disabled: !content,
      run: async () => downloadBlob(bytesBlob(await pngBytes(draw(1024, 'square')), 'image/png'), `${base}-1024.png`),
    },
  ]

  const previews: { label: string; svg: () => string; radius: string }[] = [
    { label: 'iOS', svg: () => draw(96, 'square'), radius: '22.5%' },
    { label: 'Android', svg: () => draw(96, 'circle'), radius: '0' },
    { label: 'Maskable', svg: () => draw(96, 'square', MASKABLE_SCALE), radius: '50%' },
    { label: 'Web', svg: () => draw(96, 'rounded'), radius: '0' },
  ]

  const canvas = (
    <div className="flex min-h-full flex-col items-center justify-center gap-10 px-6 py-12" style={narrow ? { paddingTop: OVERLAY_CLEARANCE } : undefined} {...(state.source === 'image' ? dropHandlers(src) : {})}>
      {content ? (
        <>
          <SvgImg svg={draw(256, 'square')} alt="App icon" className="size-64 shadow-frame" style={{ borderRadius: MASK_INFO[state.mask].radius }} />
          <div className="flex flex-wrap items-end justify-center gap-8">
            {previews.map((p) => (
              <figure key={p.label} className="m-0 flex flex-col items-center gap-2">
                <SvgImg svg={p.svg()} className="size-16" style={{ borderRadius: p.radius }} />
                <figcaption className="text-[12px] text-mute">{p.label}</figcaption>
              </figure>
            ))}
          </div>
        </>
      ) : (
        <DropHint src={src} />
      )}
    </div>
  )

  const left: PanelSection[] = [
    sourceSection(state, set),
    optionSection({
      id: 'mask',
      title: 'Preview mask',
      value: state.mask,
      options: APP_ICON_MASKS.map((m) => ({ value: m, name: MASK_INFO[m].name, glyph: MASK_INFO[m].glyph })),
      onChange: (v) => set('mask', v),
    }),
  ]

  const right: PanelSection[] = [
    ...glyphSections(state, set, src, 'app'),
    {
      id: 'background',
      title: 'Background',
      controls: 1,
      content: (
        <Row label="Color">
          <ColorField value={state.bg} onChange={(v) => set('bg', v)} alpha={false} />
        </Row>
      ),
    },
    {
      id: 'platforms',
      title: 'Platforms',
      controls: 3,
      content: (
        <>
          <Toggle label="iOS (Xcode asset catalog)" checked={state.ios} onChange={(v) => set('ios', v)} />
          <Toggle label="Android (mipmaps, adaptive)" checked={state.android} onChange={(v) => set('android', v)} />
          <Toggle label="Web app (PWA)" checked={state.pwa} onChange={(v) => set('pwa', v)} />
          <Readout label="Files" value={files.length} />
        </>
      ),
    },
  ]

  return <ToolLayout toolId="appicon" canvas={canvas} left={left} right={right} exports={exports} />
}
