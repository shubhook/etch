import { copyTextToClipboard, downloadBlob, downloadSvg } from '../../../core/export.ts'
import type { IconShape } from '../../../core/svg/icon.ts'
import { faviconFiles, faviconHtml } from '../../../core/svg/iconsets.ts'
import { exportBaseName, ICON_SHAPES, type FaviconState } from '../../../core/types.ts'
import { zip } from '../../../core/zip.ts'
import { ColorField } from '../../components/ColorField.tsx'
import { Row, TextInput } from '../../components/controls.tsx'
import type { ExportAction } from '../../components/ExportMenu.tsx'
import type { PanelSection } from '../../components/SettingsPanel.tsx'
import { ToolLayout } from '../../components/ToolLayout.tsx'
import { OVERLAY_CLEARANCE, useNarrow } from '../../shell.ts'
import { CHECKER } from '../../components/ColorField.tsx'
import type { ToolProps } from '../types.ts'
import { bytesBlob, drawIcon, DropHint, dropHandlers, glyphSections, hexOf, icoBytes, iconContent, renderIconFiles, sourceSection, SvgImg, useIconSource } from './kit.tsx'

const SHAPE_NAME: Record<IconShape, string> = { none: 'No background', square: 'Square', rounded: 'Rounded', circle: 'Circle' }
const SIZES = [16, 32, 48, 180]

/**
 * Favicon Generator and Letter/Emoji Favicon Generator: one icon drawn from
 * text or an image, exported as the modern favicon set.
 */
export function FaviconTool({ state, onChange }: ToolProps<'favicon'>) {
  const set = <K extends keyof FaviconState>(k: K, v: FaviconState[K]) => onChange({ ...state, [k]: v })
  const src = useIconSource()
  const content = iconContent(state, src)
  const vector = content?.kind !== 'image'
  const draw = (size: number, shape: IconShape = state.shape, scale = 1) => drawIcon(content!, state, size, shape, scale)
  const base = exportBaseName(state.name, 'favicon')
  const bg = hexOf(state.bg)
  const html = faviconHtml({ vector })
  const narrow = useNarrow()

  const exports: ExportAction[] = [
    {
      id: 'zip',
      label: 'Download all (.zip)',
      done: `Downloaded ${base}.zip`,
      disabled: !content,
      run: async () => {
        const files = await renderIconFiles(faviconFiles({ shape: state.shape, vector, appName: state.appName, bg }), draw)
        downloadBlob(bytesBlob(zip(files), 'application/zip'), `${base}.zip`)
      },
    },
    {
      id: 'ico',
      label: 'Download favicon.ico',
      short: 'favicon.ico',
      done: 'Downloaded favicon.ico',
      disabled: !content,
      run: async () => downloadBlob(bytesBlob(await icoBytes((s) => draw(s), [16, 32, 48]), 'image/x-icon'), 'favicon.ico'),
    },
    { id: 'svg', label: 'Download icon.svg', short: 'icon.svg', done: 'Downloaded icon.svg', disabled: !content || !vector, run: () => downloadSvg(draw(32), 'icon.svg') },
    { id: 'html', label: 'Copy HTML tags', done: 'HTML copied', run: () => copyTextToClipboard(html) },
  ]

  const canvas = (
    <div className="flex min-h-full flex-col items-center justify-center gap-8 px-6 py-12" style={narrow ? { paddingTop: OVERLAY_CLEARANCE } : undefined} {...(state.source === 'image' ? dropHandlers(src) : {})}>
      {content ? (
        <>
          <div className="flex size-64 items-center justify-center rounded-frame border border-line shadow-frame" style={{ background: CHECKER }}>
            <SvgImg svg={draw(192)} alt="Favicon" className="size-48" />
          </div>
          <div className="flex items-end gap-6">
            {SIZES.map((size) => (
              <figure key={size} className="m-0 flex flex-col items-center gap-2">
                {/* Shown at device pixels: 16 means 16 CSS pixels here. */}
                <SvgImg svg={size === 180 ? draw(size, 'square') : draw(size)} className={size === 180 ? 'size-15 rounded-[12px]' : undefined} style={size === 180 ? undefined : { width: size, height: size }} />
                <figcaption className="font-mono text-[11px] text-mute">{size === 180 ? 'Apple 180' : size}</figcaption>
              </figure>
            ))}
          </div>
          <Tab icon={draw(32)} title={state.appName.trim() || 'My app'} />
        </>
      ) : (
        <DropHint src={src} />
      )}
    </div>
  )

  const left: PanelSection[] = [
    sourceSection(state, set),
    {
      id: 'shape',
      title: 'Shape',
      controls: 1,
      content: (
        <div role="radiogroup" aria-label="Shape" className="-mx-2 flex flex-col">
          {ICON_SHAPES.map((shape) => (
            <button
              key={shape}
              type="button"
              role="radio"
              aria-checked={state.shape === shape}
              onClick={() => set('shape', shape)}
              className={`flex h-8 items-center gap-3 rounded-float px-2 text-left text-[13px] font-medium ${state.shape === shape ? 'bg-sunken text-ink' : 'text-mute hover:bg-sunken/60 hover:text-ink'}`}
            >
              <ShapeSwatch shape={shape} />
              {SHAPE_NAME[shape]}
            </button>
          ))}
        </div>
      ),
    },
  ]

  const right: PanelSection[] = [
    ...glyphSections(state, set, src, 'fav'),
    {
      id: 'background',
      title: 'Background',
      controls: 1,
      content: (
        <Row label="Color">
          <ColorField value={state.bg} onChange={(v) => set('bg', v)} />
        </Row>
      ),
    },
    {
      id: 'manifest',
      title: 'Web manifest',
      controls: 1,
      content: (
        <Row label="App name" htmlFor="fav-app">
          <TextInput id="fav-app" value={state.appName} onChange={(v) => set('appName', v)} placeholder="My app" />
        </Row>
      ),
    },
    {
      id: 'html',
      title: 'HTML',
      controls: 0,
      content: (
        <pre className="m-0 overflow-x-auto rounded-control bg-sunken px-3 py-2 font-mono text-[11px] leading-relaxed select-text">{html}</pre>
      ),
    },
  ]

  return <ToolLayout toolId="favicon" canvas={canvas} left={left} right={right} exports={exports} />
}

function ShapeSwatch({ shape }: { shape: IconShape }) {
  const radius = { none: 4, square: 0, rounded: 4, circle: 8 }[shape]
  return <span className={`size-4 shrink-0 border ${shape === 'none' ? 'border-dashed border-mute' : 'border-black/10 bg-ink'}`} style={{ borderRadius: radius }} />
}

/** A browser tab with the 16px icon, to judge it where it'll be seen. */
function Tab({ icon, title }: { icon: string; title: string }) {
  return (
    <div className="flex h-10 w-64 items-center gap-2 rounded-t-[12px] border border-b-0 border-line bg-panel px-3 shadow-frame">
      <SvgImg svg={icon} className="size-4 shrink-0" />
      <span className="min-w-0 flex-1 truncate text-[12px]">{title}</span>
      <span className="text-[12px] text-mute">×</span>
    </div>
  )
}
