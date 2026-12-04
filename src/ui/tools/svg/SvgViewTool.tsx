import { useDeferredValue, useMemo } from 'react'
import { copyTextToClipboard, downloadSvg } from '../../../core/export.ts'
import { formatBytes, forImage, inspectSvg, localName, svgDataUri, trySvg } from '../../../core/svg/svg.ts'
import type { XmlElement, XmlNode } from '../../../core/svg/xml.ts'
import { exportBaseName, SVG_VIEW_MODES, type SvgViewState } from '../../../core/types.ts'
import { TextTool } from '../../components/TextTool.tsx'
import { n, PreviewHeading } from '../design/kit.tsx'
import { optionSection, Stat } from '../text/kit.tsx'
import type { ToolProps } from '../types.ts'
import { backdropSection, PreviewBox, readTextFile, SvgImg } from './kit.tsx'

const MODE_INFO = {
  view: { name: 'Preview', glyph: '◧' },
  inspect: { name: 'Inspect', glyph: '</>' },
} as const

/** Elements listed in the tree before it stops; huge files would freeze the view otherwise. */
const TREE_LIMIT = 400

/** SVG Viewer and SVG Inspector: paste markup, see it rendered and, in Inspect, what it's made of. */
export function SvgViewTool({ state, onChange }: ToolProps<'svgview'>) {
  const set = <K extends keyof SvgViewState>(k: K, v: SvgViewState[K]) => onChange({ ...state, [k]: v })
  const input = useDeferredValue(state.input)
  const parsed = useMemo(() => (input.trim() ? trySvg(input.trim()) : null), [input])
  const svg = parsed?.svg ?? null
  const info = useMemo(() => (svg ? inspectSvg(svg) : null), [svg])
  const markup = svg ? forImage(svg) : ''
  const error = parsed?.error ? { message: parsed.error.message, line: parsed.error.line, column: parsed.error.column } : null
  const file = `${exportBaseName(state.name, info?.title || 'image')}.svg`

  const preview = svg && info && (
    <PreviewBox backdrop={state.backdrop} className={state.mode === 'view' ? 'm-4 min-h-80' : 'm-4 min-h-48'}>
      <SvgImg
        svg={markup}
        alt={info.title}
        className="max-w-full object-contain"
        // Tiny icons are drawn larger so their detail shows; object-contain keeps the shape.
        style={{ width: Math.max(info.size.width, 160), maxHeight: state.mode === 'view' ? 480 : 200, aspectRatio: `${info.size.width} / ${info.size.height}`, height: 'auto' }}
      />
    </PreviewBox>
  )

  return (
    <TextTool
      toolId="svgview"
      docName={state.name}
      fallbackName={info?.title || 'image'}
      extension="svg"
      mime="image/svg+xml"
      input={state.input}
      onInput={(v) => set('input', v)}
      onDropFile={(f) => readTextFile(f, (t) => set('input', t))}
      inputLabel="SVG"
      inputPlaceholder="Paste SVG markup or drop an .svg file"
      outputLabel={state.mode === 'view' ? 'Preview' : 'Inspector'}
      outputText={markup}
      outputMeta={info ? `${n(info.size.width)} × ${n(info.size.height)} · ${formatBytes(info.bytes)}` : null}
      error={error}
      output={
        !svg || !info ? (
          <p className="m-0 px-4 py-3 text-[13px] text-mute">Paste SVG markup to see it here.</p>
        ) : state.mode === 'view' ? (
          preview
        ) : (
          <>
            {preview}
            <PreviewHeading>Summary</PreviewHeading>
            <div className="px-4 py-2">
              <Stat label="Size" value={`${n(info.size.width)} × ${n(info.size.height)}${info.size.from === 'default' ? ' (default)' : ''}`} />
              <Stat label="viewBox" value={info.size.viewBox ? info.size.viewBox.map((v) => n(v)).join(' ') : 'none'} />
              <Stat label="File size" value={formatBytes(info.bytes)} />
              <Stat label="Elements" value={info.elements} />
              <Stat label="Nesting depth" value={info.depth} />
              {info.title && <Stat label="Title" value={info.title} />}
              {info.fonts.length > 0 && <Stat label="Fonts" value={info.fonts.join(', ')} />}
            </div>
            {info.warnings.length > 0 && (
              <>
                <PreviewHeading meta={info.warnings.length}>Notes</PreviewHeading>
                <ul className="m-0 flex list-disc flex-col gap-1 py-3 pr-4 pl-8 text-[13px]">
                  {info.warnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </>
            )}
            {info.colors.length > 0 && (
              <>
                <PreviewHeading meta={info.colors.length}>Colors</PreviewHeading>
                <div className="flex flex-wrap gap-2 px-4 py-3">
                  {info.colors.map((c) => (
                    <span key={c} className="inline-flex h-7 items-center gap-2 rounded-control bg-sunken pr-2 pl-1 font-mono text-[12px]">
                      {/* The color only reaches the page as an SVG image, never as a style value. */}
                      <SvgImg svg={`<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><rect width="20" height="20" rx="4" fill="${escapeAttr(c)}"/></svg>`} className="size-5" />
                      {c}
                    </span>
                  ))}
                </div>
              </>
            )}
            <PreviewHeading meta={info.tags.map(([t, k]) => `${t} ${k}`).join(' · ')}>Elements</PreviewHeading>
            <Tree root={svg.root} />
            {info.ids.length > 0 && (
              <>
                <PreviewHeading meta={info.ids.length}>Ids</PreviewHeading>
                <p className="m-0 px-4 py-3 font-mono text-[12px] leading-relaxed break-all">{info.ids.map((id) => `#${id}`).join('  ')}</p>
              </>
            )}
          </>
        )
      }
      exports={[
        { id: 'download', label: 'Download .svg', done: `Downloaded ${file}`, disabled: !svg, run: () => downloadSvg(markup, file) },
        { id: 'copy', label: 'Copy SVG', done: 'SVG copied', disabled: !svg, run: () => copyTextToClipboard(markup) },
        { id: 'uri', label: 'Copy as data URI', done: 'Data URI copied', disabled: !svg, run: () => copyTextToClipboard(svgDataUri(markup)) },
        {
          id: 'css',
          label: 'Copy as CSS background',
          done: 'CSS copied',
          disabled: !svg,
          run: () => copyTextToClipboard(`background-image: url("${svgDataUri(markup)}");`),
        },
      ]}
      left={[
        optionSection({
          id: 'mode',
          title: 'Mode',
          value: state.mode,
          options: SVG_VIEW_MODES.map((m) => ({ value: m, ...MODE_INFO[m] })),
          onChange: (v) => set('mode', v),
        }),
        backdropSection(state.backdrop, (v) => set('backdrop', v)),
      ]}
    />
  )
}

function escapeAttr(v: string): string {
  return v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
}

/** The element tree as indented tags with their key attributes. */
function Tree({ root }: { root: XmlElement }) {
  const rows: { depth: number; el: XmlElement }[] = []
  const visit = (nodes: XmlNode[], depth: number) => {
    for (const node of nodes) {
      if (rows.length >= TREE_LIMIT) return
      if (node.type !== 'element') continue
      rows.push({ depth, el: node })
      visit(node.children, depth + 1)
    }
  }
  visit([root], 0)
  return (
    <div className="overflow-x-auto py-2 font-mono text-[12px] leading-6">
      {rows.map(({ depth, el }, i) => (
        <div key={i} className="px-4 whitespace-nowrap" style={{ paddingLeft: 16 + depth * 16 }}>
          <span className="text-ink">{localName(el.name)}</span>
          <span className="text-mute">{summary(el)}</span>
        </div>
      ))}
      {rows.length >= TREE_LIMIT && <div className="px-4 text-mute">Showing the first {TREE_LIMIT} elements.</div>}
    </div>
  )
}

const KEY_ATTRS = ['id', 'class', 'viewBox', 'width', 'height', 'x', 'y', 'cx', 'cy', 'r', 'fill', 'stroke', 'transform', 'href', 'xlink:href', 'd', 'points']

function summary(el: XmlElement): string {
  const parts: string[] = []
  for (const k of KEY_ATTRS) {
    const v = el.attrs[k]
    if (v === undefined) continue
    parts.push(`${k}="${v.length > 32 ? `${v.slice(0, 32)}…` : v}"`)
    if (parts.length === 4) break
  }
  return parts.length ? ` ${parts.join(' ')}` : ''
}
