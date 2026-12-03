import clsx from 'clsx'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { FONT_FAMILIES, FONT_PAIRS, fontStack, googleFontsUrl, pairCss } from '../../../core/design/fonts.ts'
import { FONT_CATEGORY_IDS, FONT_MODES, type FontsState } from '../../../core/types.ts'
import { Button, Row, Select, Slider, SwatchList, TextInput } from '../../components/controls.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import type { ToolProps } from '../types.ts'
import { Glyph, optionSection } from '../text/kit.tsx'
import { CopyButton } from '../crypto/CopyButton.tsx'
import { CodeSection, PreviewHeading } from './kit.tsx'

const MODE_INFO = {
  preview: { name: 'Preview', glyph: 'Aa' },
  pairing: { name: 'Pairing', glyph: 'Aa+' },
} as const

const CATEGORY_NAME = { all: 'All', sans: 'Sans serif', serif: 'Serif', mono: 'Monospace', display: 'Display', handwriting: 'Handwriting' } as const

/** Stylesheets already added, so each family is requested once per page. */
const loaded = new Set<string>()

/** Adds Google Fonts stylesheets for these families (only the ones not loaded yet). */
function useGoogleFonts(names: string[]) {
  const key = names.join('|')
  useEffect(() => {
    for (const name of key.split('|')) {
      if (!name || loaded.has(name)) continue
      const href = googleFontsUrl([name])
      if (!href) continue
      loaded.add(name)
      const link = document.createElement('link')
      link.rel = 'stylesheet'
      link.href = href
      document.head.appendChild(link)
    }
  }, [key])
}

interface LocalFont {
  family: string
  file: string
}

/** Fonts from dropped files: read locally, registered with document.fonts, never uploaded or saved. */
function useLocalFonts() {
  const [fonts, setFonts] = useState<LocalFont[]>([])
  const add = async (files: FileList | File[]) => {
    for (const file of Array.from(files)) {
      if (!/\.(woff2?|ttf|otf)$/i.test(file.name)) {
        toast.error(`${file.name} is not a font file (.woff2, .woff, .ttf or .otf).`)
        continue
      }
      try {
        const family = `${file.name.replace(/\.[^.]+$/, '')} (local)`
        const face = new FontFace(family, await file.arrayBuffer())
        await face.load()
        document.fonts.add(face)
        setFonts((f) => [...f.filter((x) => x.family !== family), { family, file: file.name }])
      } catch {
        toast.error(`Couldn't read ${file.name} as a font.`)
      }
    }
  }
  return { fonts, add }
}

/** Google Fonts and your own font files: preview them side by side, or try heading/body pairs. */
export function FontsTool({ state, onChange }: ToolProps<'fonts'>) {
  const set = <K extends keyof FontsState>(k: K, v: FontsState[K]) => onChange({ ...state, [k]: v })
  const local = useLocalFonts()
  const fileInput = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  const families = FONT_FAMILIES.filter((f) => state.category === 'all' || f.category === state.category)
  useGoogleFonts(state.mode === 'preview' ? families.map((f) => f.name) : [state.heading, state.body])

  const mode = optionSection({
    id: 'mode',
    title: 'Mode',
    value: state.mode,
    options: FONT_MODES.map((m) => ({ value: m, ...MODE_INFO[m] })),
    onChange: (v) => set('mode', v),
  })
  const fileSection = {
    id: 'files',
    title: 'Your fonts',
    controls: 1,
    content: (
      <>
        <Button onClick={() => fileInput.current?.click()}>Add font files</Button>
        <input
          ref={fileInput}
          type="file"
          multiple
          accept=".woff2,.woff,.ttf,.otf"
          className="hidden"
          onChange={(e) => {
            if (e.target.files) void local.add(e.target.files)
            e.target.value = ''
          }}
        />
        <p className="m-0 text-[12px] text-mute">
          {local.fonts.length ? `${local.fonts.length} loaded. ` : ''}Or drop files on the canvas. They stay in this tab and are never uploaded or saved.
        </p>
      </>
    ),
  }
  const dropProps = {
    onDragOver: (e: React.DragEvent) => {
      e.preventDefault()
      setDragging(true)
    },
    onDragLeave: () => setDragging(false),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault()
      setDragging(false)
      void local.add(e.dataTransfer.files)
    },
  }

  if (state.mode === 'pairing') {
    const names = [...FONT_FAMILIES.map((f) => f.name), ...local.fonts.map((f) => f.family)]
    const css = pairCss(state.heading, state.body)
    const pair = FONT_PAIRS.find((p) => p.heading === state.heading && p.body === state.body)
    return (
      <TextTool
        toolId="fonts"
        docName={state.name}
        fallbackName="font-pairing"
        extension="css"
        mime="text/css"
        outputLabel={`${state.heading} + ${state.body}`}
        outputMeta={pair?.note}
        outputText={css}
        output={
          <div {...dropProps} className={clsx('min-h-full', dragging && 'bg-sunken')}>
            <article className="flex flex-col gap-3 px-6 py-6">
              <h1 className="m-0 text-[36px] leading-tight font-bold" style={{ fontFamily: fontStack(state.heading) }}>
                {state.text || 'The headline goes here'}
              </h1>
              <h2 className="m-0 text-[22px] leading-snug font-semibold" style={{ fontFamily: fontStack(state.heading) }}>
                A section heading in the same face
              </h2>
              <p className="m-0 max-w-[62ch] text-[16px] leading-relaxed" style={{ fontFamily: fontStack(state.body) }}>
                Body text sits under the headings and carries most of the reading. A good pairing gives the two faces different jobs: one has
                character for short lines, the other stays calm across long paragraphs, at small sizes, and in bold.
              </p>
              <p className="m-0 max-w-[62ch] text-[14px] leading-relaxed text-mute" style={{ fontFamily: fontStack(state.body) }}>
                0123456789 · “Quotes” — dashes · <b>Bold</b> · <i>Italic</i>
              </p>
            </article>
            <CodeSection title="CSS" code={css} what="CSS" />
          </div>
        }
        left={[
          mode,
          {
            id: 'pairs',
            title: 'Suggested pairs',
            controls: 1,
            content: (
              <SwatchList
                label="Suggested pairs"
                value={`${state.heading}|${state.body}`}
                onChange={(v) => {
                  const [heading, body] = v.split('|')
                  onChange({ ...state, heading, body })
                }}
                options={FONT_PAIRS.map((p) => ({ value: `${p.heading}|${p.body}`, name: `${p.heading} + ${p.body}`, swatch: <Glyph text="Aa" /> }))}
              />
            ),
          },
        ]}
        right={[
          {
            id: 'faces',
            title: 'Faces',
            controls: 3,
            content: (
              <>
                <Row label="Heading">
                  <Select value={state.heading} options={names} onChange={(v) => set('heading', v)} />
                </Row>
                <Row label="Body">
                  <Select value={state.body} options={names} onChange={(v) => set('body', v)} />
                </Row>
                <Row label="Headline" htmlFor="fonts-text">
                  <TextInput id="fonts-text" value={state.text} onChange={(v) => set('text', v)} />
                </Row>
              </>
            ),
          },
          fileSection,
        ]}
      />
    )
  }

  const rows = [...local.fonts.map((f) => ({ name: f.family, note: f.file, local: true })), ...families.map((f) => ({ name: f.name, note: CATEGORY_NAME[f.category], local: false }))]
  const outputText = [googleFontsUrl(families.map((f) => f.name)), '', ...rows.map((r) => `font-family: ${r.local ? `'${r.name}'` : fontStack(r.name)};`)].join('\n')

  return (
    <TextTool
      toolId="fonts"
      docName={state.name}
      fallbackName="fonts"
      extension="txt"
      outputLabel={CATEGORY_NAME[state.category]}
      outputMeta={`${rows.length} fonts`}
      outputText={outputText}
      output={
        <div {...dropProps} className={clsx('min-h-full', dragging && 'bg-sunken')}>
          {local.fonts.length > 0 && <PreviewHeading>Your fonts</PreviewHeading>}
          {rows.map((r, i) => (
            <div key={r.name}>
              {i === local.fonts.length && local.fonts.length > 0 && <PreviewHeading>Google Fonts</PreviewHeading>}
              <div className="flex items-start gap-3 border-b border-line py-3 pr-1 pl-4">
                <div className="min-w-0 flex-1">
                  <div className="flex gap-2 text-[12px]">
                    <span className="font-medium">{r.name}</span>
                    <span className="text-mute">{r.note}</span>
                  </div>
                  <div
                    className="truncate leading-snug"
                    style={{ fontFamily: r.local ? `'${r.name}'` : fontStack(r.name), fontSize: state.size, fontWeight: state.weight }}
                  >
                    {state.text || 'Sample text'}
                  </div>
                </div>
                <CopyButton text={`font-family: ${r.local ? `'${r.name}'` : fontStack(r.name)};`} label="CSS" what={`${r.name} CSS`} />
              </div>
            </div>
          ))}
        </div>
      }
      left={[
        mode,
        optionSection({
          id: 'category',
          title: 'Category',
          value: state.category,
          options: FONT_CATEGORY_IDS.map((c) => ({ value: c, name: CATEGORY_NAME[c], glyph: c === 'all' ? '*' : String(FONT_FAMILIES.filter((f) => f.category === c).length) })),
          onChange: (v) => set('category', v),
        }),
      ]}
      right={[
        {
          id: 'text',
          title: 'Text',
          controls: 3,
          content: (
            <>
              <Row label="Sample" htmlFor="fonts-sample">
                <TextInput id="fonts-sample" value={state.text} onChange={(v) => set('text', v)} />
              </Row>
              <Slider id="fonts-size" label="Size" value={state.size} min={12} max={96} step={1} unit="px" onChange={(v) => set('size', v)} />
              <Slider id="fonts-weight" label="Weight" value={state.weight} min={100} max={900} step={100} onChange={(v) => set('weight', v)} />
            </>
          ),
        },
        fileSection,
      ]}
    />
  )
}
