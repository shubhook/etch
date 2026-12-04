import { useMemo, useRef, useState } from 'react'
import { copyTextToClipboard, downloadBlob, downloadSvg, downloadText, svgToPngBlob } from '../../../core/export.ts'
import { cleanPrefix, sheetCss, sheetLayout, sheetSvg, symbolSprite, symbolUsage, uniqueSlugs } from '../../../core/svg/sprite.ts'
import { forImage, svgDataUri, trySvg, type ParsedSvg } from '../../../core/svg/svg.ts'
import { exportBaseName, SPRITE_MODES, type SpriteState } from '../../../core/types.ts'
import { zip } from '../../../core/zip.ts'
import { Button, Readout, Row, Slider, TextInput, Toggle } from '../../components/controls.tsx'
import { CloseIcon } from '../../components/icons.tsx'
import type { ExportAction } from '../../components/ExportMenu.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import { CodeSection } from '../design/kit.tsx'
import { optionSection } from '../text/kit.tsx'
import type { ToolProps } from '../types.ts'
import { BACKDROP_STYLE, bytesBlob, SvgImg } from './kit.tsx'

const MODE_INFO = {
  symbol: { name: 'SVG symbols', glyph: '<use>', hint: 'SVG only' },
  sheet: { name: 'PNG sheet + CSS', glyph: 'css', hint: 'any image' },
} as const

interface Icon {
  key: number
  name: string
  /** Set for SVG files. */
  svg: ParsedSvg | null
  /** A data: URI the sheet draws from. */
  href: string
}

let nextKey = 1

function readDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result))
    r.onerror = () => reject(r.error)
    r.readAsDataURL(file)
  })
}

/** Sprite Sheet Generator: icons in, one <symbol> sprite or one packed PNG with CSS out. Files stay in memory. */
export function SpriteTool({ state, onChange }: ToolProps<'sprite'>) {
  const set = <K extends keyof SpriteState>(k: K, v: SpriteState[K]) => onChange({ ...state, [k]: v })
  const [icons, setIcons] = useState<Icon[]>([])
  const [errors, setErrors] = useState<string[]>([])
  const fileInput = useRef<HTMLInputElement>(null)

  const add = async (files: File[], pasted?: string) => {
    const added: Icon[] = []
    const failed: string[] = []
    const addSvg = (name: string, text: string) => {
      const r = trySvg(text.trim())
      if (r.error) failed.push(`${name}: ${r.error.message}`)
      else added.push({ key: nextKey++, name, svg: r.svg, href: svgDataUri(forImage(r.svg)) })
    }
    if (pasted) addSvg('pasted.svg', pasted)
    for (const file of files) {
      try {
        if (file.type === 'image/svg+xml' || /\.svg$/i.test(file.name)) addSvg(file.name, await file.text())
        else if (file.type.startsWith('image/')) added.push({ key: nextKey++, name: file.name, svg: null, href: await readDataUrl(file) })
        else failed.push(`${file.name}: not an image`)
      } catch {
        failed.push(`${file.name}: couldn't be read`)
      }
    }
    setIcons((list) => [...list, ...added])
    setErrors(failed)
  }

  const prefix = cleanPrefix(state.prefix)
  const usable = useMemo(() => (state.mode === 'symbol' ? icons.filter((i) => i.svg) : icons), [icons, state.mode])
  const skipped = icons.length - usable.length
  const slugs = useMemo(() => uniqueSlugs(usable.map((i) => i.name)), [usable])
  const ids = useMemo(() => slugs.map((s) => (prefix ? `${prefix}-${s}` : s)), [slugs, prefix])
  const base = exportBaseName(state.name, 'sprite')

  const sprite = useMemo(() => (state.mode === 'symbol' && usable.length ? symbolSprite(usable.map((i, n) => ({ id: ids[n], svg: i.svg! }))) : ''), [state.mode, usable, ids])
  const { cell, gap, columns } = state
  const layout = useMemo(() => sheetLayout(slugs, { cell, gap, columns }), [slugs, cell, gap, columns])
  const sheet = useMemo(() => (state.mode === 'sheet' && usable.length ? sheetSvg(layout, usable, state.cell) : ''), [state.mode, usable, layout, state.cell])
  const css = state.mode === 'sheet' && usable.length ? sheetCss(layout, { prefix, cell: state.cell, file: `${base}.png`, retina: state.retina }) : ''
  const scale = state.retina ? 2 : 1
  const png = () => svgToPngBlob(sheet, { scale })
  const empty = usable.length === 0

  const exports: ExportAction[] =
    state.mode === 'symbol'
      ? [
          { id: 'svg', label: 'Download sprite .svg', done: `Downloaded ${base}.svg`, disabled: empty, run: () => downloadSvg(sprite, `${base}.svg`) },
          { id: 'copy', label: 'Copy sprite', done: 'Sprite copied', disabled: empty, run: () => copyTextToClipboard(sprite) },
        ]
      : [
          {
            id: 'zip',
            label: 'Download PNG and CSS (.zip)',
            short: 'Download .zip',
            done: `Downloaded ${base}.zip`,
            disabled: empty,
            run: async () => {
              const bytes = new Uint8Array(await (await png()).arrayBuffer())
              downloadBlob(bytesBlob(zip([{ name: `${base}.png`, data: bytes }, { name: `${base}.css`, data: css }]), 'application/zip'), `${base}.zip`)
            },
          },
          { id: 'png', label: `Download PNG${state.retina ? ' @2x' : ''}`, done: `Downloaded ${base}.png`, disabled: empty, run: async () => downloadBlob(await png(), `${base}.png`) },
          { id: 'css', label: 'Download CSS', done: `Downloaded ${base}.css`, disabled: empty, run: () => downloadText(css, `${base}.css`, 'text/css') },
          { id: 'copy-css', label: 'Copy CSS', done: 'CSS copied', disabled: empty, run: () => copyTextToClipboard(css) },
        ]

  const inputView = (
    <div
      className="flex min-h-64 flex-1 flex-col bg-sunken"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault()
        void add([...e.dataTransfer.files])
      }}
      onPaste={(e) => {
        const files = [...e.clipboardData.files]
        const text = e.clipboardData.getData('text/plain')
        if (files.length) void add(files)
        else if (/<svg[\s>]/i.test(text)) void add([], text)
      }}
    >
      <div className="flex items-center gap-3 border-b border-line p-3 text-[13px] text-mute">
        <span className="flex-1">Drop, paste or choose icons. They stay in this tab.</span>
        <Button onClick={() => fileInput.current?.click()}>Choose files</Button>
        <input
          ref={fileInput}
          type="file"
          multiple
          accept="image/*,.svg"
          className="hidden"
          onChange={(e) => {
            void add([...(e.target.files ?? [])])
            e.target.value = ''
          }}
        />
      </div>
      {errors.length > 0 && (
        <ul className="m-0 list-none border-b border-line px-3 py-2 text-[12px] text-del-ink">
          {errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
      <ul className="m-0 flex list-none flex-col p-2">
        {icons.map((icon) => (
          <li key={icon.key} className="flex h-10 items-center gap-3 rounded-control px-2 text-[13px] hover:bg-panel">
            <img src={icon.href} alt="" className="size-6 shrink-0 object-contain" />
            <span className="min-w-0 flex-1 truncate">{icon.name}</span>
            {state.mode === 'symbol' && !icon.svg && <span className="text-[12px] text-mute">not SVG, skipped</span>}
            <button
              type="button"
              aria-label={`Remove ${icon.name}`}
              onClick={() => setIcons((list) => list.filter((i) => i.key !== icon.key))}
              className="flex size-7 items-center justify-center rounded-control text-mute hover:bg-sunken hover:text-ink"
            >
              <CloseIcon size={14} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  )

  const output = empty ? (
    <p className="m-0 px-4 py-3 text-[13px] text-mute">{icons.length ? 'None of these icons are SVGs. Add SVG files or switch to a PNG sheet.' : 'Add icons to build a sprite.'}</p>
  ) : state.mode === 'symbol' ? (
    <>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(96px,1fr))] gap-2 p-4">
        {usable.map((icon, n) => (
          <figure key={icon.key} className="m-0 flex flex-col items-center gap-2 rounded-float border border-line p-3">
            <img src={icon.href} alt="" className="size-8 object-contain" />
            <figcaption className="w-full truncate text-center font-mono text-[11px] text-mute" title={ids[n]}>
              #{ids[n]}
            </figcaption>
          </figure>
        ))}
      </div>
      <CodeSection title="Usage" code={symbolUsage(ids[0], `${base}.svg`)} what="Usage" />
      <CodeSection title={`${base}.svg`} code={sprite} what="Sprite" />
    </>
  ) : (
    <>
      <div className="flex justify-center p-4">
        <div className="overflow-auto rounded-float border border-line" style={BACKDROP_STYLE.checker}>
          <SvgImg svg={sheet} style={{ width: layout.width, height: layout.height, maxWidth: 'none' }} />
        </div>
      </div>
      <CodeSection title="Usage" code={`<i class="${prefix || 'sprite'} ${prefix || 'sprite'}-${slugs[0]}"></i>`} what="Usage" />
      <CodeSection title={`${base}.css`} code={css} what="CSS" />
    </>
  )

  return (
    <TextTool
      toolId="sprite"
      docName={state.name}
      fallbackName="sprite"
      extension={state.mode === 'symbol' ? 'svg' : 'css'}
      inputView={inputView}
      inputLabel="Icons"
      inputMeta={icons.length ? `${icons.length} ${icons.length === 1 ? 'file' : 'files'}${skipped ? `, ${skipped} skipped` : ''}` : null}
      outputLabel={state.mode === 'symbol' ? 'Sprite' : 'Sheet'}
      outputMeta={empty ? null : state.mode === 'symbol' ? `${usable.length} symbols` : `${layout.width * scale} × ${layout.height * scale} px`}
      outputText={state.mode === 'symbol' ? sprite : css}
      output={output}
      exports={exports}
      left={[
        optionSection({
          id: 'mode',
          title: 'Sprite type',
          value: state.mode,
          options: SPRITE_MODES.map((m) => ({ value: m, ...MODE_INFO[m] })),
          onChange: (v) => set('mode', v),
        }),
      ]}
      right={[
        {
          id: 'names',
          title: 'Names',
          controls: 1,
          content: (
            <Row label="Prefix" htmlFor="sprite-prefix">
              <TextInput id="sprite-prefix" value={state.prefix} onChange={(v) => set('prefix', v)} placeholder="icon" mono />
            </Row>
          ),
        },
        ...(state.mode === 'sheet'
          ? [
              {
                id: 'grid',
                title: 'Grid',
                controls: 4,
                content: (
                  <>
                    <Slider id="sprite-cell" label="Cell" value={state.cell} min={8} max={256} step={4} unit="px" onChange={(v) => set('cell', v)} />
                    <Slider id="sprite-gap" label="Gap" value={state.gap} min={0} max={32} step={1} unit="px" onChange={(v) => set('gap', v)} />
                    <Slider id="sprite-cols" label="Columns" value={state.columns} min={0} max={24} step={1} onChange={(v) => set('columns', v)} />
                    <Toggle label="Retina PNG (2x)" checked={state.retina} onChange={(v) => set('retina', v)} />
                    <Readout label="Columns" value={state.columns === 0 ? `auto (${layout.columns})` : layout.columns} />
                  </>
                ),
              },
            ]
          : []),
      ]}
    />
  )
}
