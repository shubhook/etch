import { useRef } from 'react'
import { backgroundCss, pattern } from '../../../core/color/background.ts'
import { safeColor } from '../../../core/color/color.ts'
import { copyBlobToClipboard, copyTextToClipboard, downloadBlob, nodeToPngBlob } from '../../../core/export.ts'
import { exportBaseName, PATTERN_KIND_IDS, type PatternState } from '../../../core/types.ts'
import { ColorField } from '../../components/ColorField.tsx'
import { NumberInput, Row, Slider } from '../../components/controls.tsx'
import { SwapIcon } from '../../components/icons.tsx'
import { Button } from '../../components/controls.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import type { ToolProps } from '../types.ts'
import { CodeSection } from '../design/kit.tsx'
import { backgroundStyle } from './kit.tsx'

const KIND_NAME = { dots: 'Dots', grid: 'Grid', lines: 'Lines', diagonal: 'Diagonal stripes', checker: 'Checkerboard', zigzag: 'Zigzag', noise: 'Noise / grain' } as const

/** Repeating CSS backgrounds (dots, grid, stripes, checkers, zigzag) and noise textures, as CSS and PNG. */
export function PatternTool({ state, onChange }: ToolProps<'pattern'>) {
  const set = <K extends keyof PatternState>(k: K, v: PatternState[K]) => onChange({ ...state, [k]: v })
  const fg = safeColor(state.fg, '#c7cad1')
  const bgColor = safeColor(state.bg, '#f7f7f8')
  const bg = pattern({ ...state, fg, bg: bgColor })
  const css = `.pattern {\n  ${backgroundCss(bg).replace(/\n/g, '\n  ')}\n}`
  const exportRef = useRef<HTMLDivElement>(null)
  const file = `${exportBaseName(state.name, state.kind)}.png`
  const png = () => nodeToPngBlob(exportRef.current!, { scale: 1, cacheBust: false })
  const isNoise = state.kind === 'noise'

  return (
    <TextTool
      toolId="pattern"
      docName={state.name}
      fallbackName={state.kind}
      extension="css"
      outputLabel={KIND_NAME[state.kind]}
      outputMeta={isNoise ? `grain ${state.grain}` : `${state.size}px tile`}
      outputText={css}
      exports={[
        { id: 'css', label: 'Copy CSS', done: 'CSS copied', run: () => copyTextToClipboard(css) },
        { id: 'png', label: `Download PNG (${state.width} × ${state.height})`, done: `Downloaded ${file}`, run: async () => downloadBlob(await png(), file) },
        { id: 'copy-png', label: 'Copy PNG', done: 'Image copied', run: () => copyBlobToClipboard(png()) },
      ]}
      output={
        <>
          <div className="p-4">
            <div className="h-80 w-full rounded-float border border-line" style={backgroundStyle(bg)} />
          </div>
          <div aria-hidden="true" className="pointer-events-none fixed top-0 -left-[100000px]">
            <div ref={exportRef} style={{ width: state.width, height: state.height, ...backgroundStyle(bg) }} />
          </div>
          <CodeSection title="CSS" code={css} what="CSS" />
        </>
      }
      left={[
        {
          id: 'kind',
          title: 'Pattern',
          controls: 1,
          content: (
            <div role="radiogroup" aria-label="Pattern" className="-mx-2 flex flex-col">
              {PATTERN_KIND_IDS.map((k) => {
                const swatch = pattern({ ...state, kind: k, fg: '#71717a', bg: '#f4f4f5', size: 8, thickness: 1 })
                return (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={state.kind === k}
                    onClick={() => set('kind', k)}
                    className={`flex h-8 items-center gap-3 rounded-float px-2 text-left text-[13px] font-medium ${state.kind === k ? 'bg-sunken text-ink' : 'text-mute hover:bg-sunken/60 hover:text-ink'}`}
                  >
                    <span className="size-4 shrink-0 rounded-[4px] border border-black/10" style={backgroundStyle(swatch)} />
                    {KIND_NAME[k]}
                  </button>
                )
              })}
            </div>
          ),
        },
      ]}
      right={[
        {
          id: 'colors',
          title: 'Colors',
          controls: 3,
          content: (
            <>
              <Row label={isNoise ? 'Base' : 'Pattern'}>{isNoise ? <ColorField value={state.bg} onChange={(v) => set('bg', v)} /> : <ColorField value={state.fg} onChange={(v) => set('fg', v)} />}</Row>
              {!isNoise && (
                <>
                  <Row label="Background">
                    <ColorField value={state.bg} onChange={(v) => set('bg', v)} />
                  </Row>
                  <Button onClick={() => onChange({ ...state, fg: state.bg, bg: state.fg })}>
                    <SwapIcon />
                    Swap colors
                  </Button>
                </>
              )}
            </>
          ),
        },
        {
          id: 'shape',
          title: isNoise ? 'Grain' : 'Size',
          controls: 2,
          content: isNoise ? (
            <>
              <Slider id="pat-opacity" label="Strength" value={state.opacity} min={0} max={100} step={1} unit="%" onChange={(v) => set('opacity', v)} />
              <Slider id="pat-grain" label="Grain size" value={state.grain} min={1} max={10} step={1} onChange={(v) => set('grain', v)} />
            </>
          ) : (
            <>
              <Slider id="pat-size" label="Tile" value={state.size} min={4} max={120} step={1} unit="px" onChange={(v) => set('size', v)} />
              {state.kind !== 'checker' && state.kind !== 'zigzag' && (
                <Slider id="pat-thick" label={state.kind === 'dots' ? 'Dot radius' : 'Line width'} value={state.thickness} min={1} max={Math.max(1, Math.floor(state.size / 2))} step={1} unit="px" onChange={(v) => set('thickness', v)} />
              )}
            </>
          ),
        },
        {
          id: 'export',
          title: 'Export size',
          controls: 2,
          content: (
            <>
              <Row label="Width" htmlFor="pat-w">
                <NumberInput id="pat-w" value={state.width} min={16} max={4096} unit="px" onChange={(v) => set('width', Math.round(v))} />
              </Row>
              <Row label="Height" htmlFor="pat-h">
                <NumberInput id="pat-h" value={state.height} min={16} max={4096} unit="px" onChange={(v) => set('height', Math.round(v))} />
              </Row>
            </>
          ),
        },
      ]}
    />
  )
}
