import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { copyTextToClipboard } from '../../../core/export.ts'
import { optimizeSvg, type OptimizeResult, type SvgoOptions } from '../../../core/svg/optimize.ts'
import { formatBytes, forImage, svgDataUri, trySvg } from '../../../core/svg/svg.ts'
import type { SVG_BACKDROPS, SvgoState } from '../../../core/types.ts'
import { Slider, Toggle } from '../../components/controls.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import { PreviewHeading } from '../design/kit.tsx'
import type { ToolProps } from '../types.ts'
import { backdropSection, PreviewBox, readTextFile, SvgImg } from './kit.tsx'

type Svgo = typeof import('svgo/browser')

// svgo's browser build is about 165 KB gzipped (mostly its CSS parser), so it
// loads the first time this tool runs, not with the tool's view.
let svgo: Promise<Svgo> | null = null
const loadSvgo = () => (svgo ??= import('svgo/browser'))

type Result = OptimizeResult & { ms: number }

function optimize(lib: Svgo, o: SvgoOptions, input: string): Result {
  const started = performance.now()
  return { ...optimizeSvg(lib, input, o), ms: performance.now() - started }
}

/** SVG Optimizer: svgo's default preset with a few switches, and a before/after preview. */
export function SvgoTool({ state, onChange }: ToolProps<'svgo'>) {
  const set = <K extends keyof SvgoState>(k: K, v: SvgoState[K]) => onChange({ ...state, [k]: v })
  const input = useDeferredValue(state.input)
  const [lib, setLib] = useState<Svgo | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    loadSvgo().then(
      (m) => live && setLib(m),
      () => live && setLoadError('Couldn’t load the optimizer. Check the connection and reopen the tool.'),
    )
    return () => {
      live = false
    }
  }, [])

  const { precision, multipass, pretty, removeDimensions, keepIds } = state
  const result = useMemo(
    () => (lib && input.trim() ? optimize(lib, { precision, multipass, pretty, removeDimensions, keepIds }, input) : null),
    [lib, input, precision, multipass, pretty, removeDimensions, keepIds],
  )
  const ok = result && !result.error ? result.text : null
  const before = useMemo(() => byteLength(input), [input])
  const after = useMemo(() => (ok ? byteLength(ok) : 0), [ok])
  const saved = before ? Math.round(((before - after) / before) * 100) : 0

  return (
    <TextTool
      toolId="svgo"
      docName={state.name}
      fallbackName="image.min"
      extension="svg"
      mime="image/svg+xml"
      input={state.input}
      onInput={(v) => set('input', v)}
      onDropFile={(f) => readTextFile(f, (t) => set('input', t))}
      inputLabel="SVG"
      inputPlaceholder="Paste SVG markup or drop an .svg file"
      inputMeta={input ? formatBytes(before) : null}
      outputLabel="Optimized"
      outputText={result?.text ?? ''}
      outputMeta={result && !result.error ? `${formatBytes(before)} → ${formatBytes(after)} · ${saved >= 0 ? `${saved}% smaller` : 'larger'}` : null}
      error={loadError ? { message: loadError } : (result?.error ?? null)}
      onUseOutput={() => set('input', result?.text ?? '')}
      extraExports={[
        {
          id: 'uri',
          label: 'Copy as data URI',
          done: 'Data URI copied',
          disabled: !result || !!result.error,
          run: () => copyTextToClipboard(svgDataUri(result!.text)),
        },
      ]}
      output={
        !lib ? (
          <p className="m-0 px-4 py-3 text-[13px] text-mute">Loading the optimizer…</p>
        ) : !result ? (
          <p className="m-0 px-4 py-3 text-[13px] text-mute">Paste SVG markup to optimize it.</p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 p-4">
              <Figure label="Before" markup={input} bytes={before} backdrop={state.backdrop} />
              <Figure label="After" markup={ok ?? ''} bytes={after} backdrop={state.backdrop} />
            </div>
            <PreviewHeading meta={`${Math.max(1, Math.round(result.ms))} ms`}>Markup</PreviewHeading>
            <pre className="m-0 px-4 py-3 font-mono text-[12px] leading-relaxed break-all whitespace-pre-wrap select-text">{result.text}</pre>
          </>
        )
      }
      left={[backdropSection(state.backdrop, (v) => set('backdrop', v))]}
      right={[
        {
          id: 'options',
          title: 'Options',
          controls: 5,
          content: (
            <>
              <Slider id="svgo-precision" label="Precision" value={state.precision} min={0} max={8} step={1} unit=" dp" onChange={(v) => set('precision', v)} />
              <Toggle label="Repeat until no change" checked={state.multipass} onChange={(v) => set('multipass', v)} />
              <Toggle label="Pretty print" checked={state.pretty} onChange={(v) => set('pretty', v)} />
              <Toggle label="Drop width and height" checked={state.removeDimensions} onChange={(v) => set('removeDimensions', v)} />
              <Toggle label="Keep ids" checked={state.keepIds} onChange={(v) => set('keepIds', v)} />
            </>
          ),
        },
      ]}
    />
  )
}

const byteLength = (text: string) => new TextEncoder().encode(text).length

function Figure({ label, markup, bytes, backdrop }: { label: string; markup: string; bytes: number; backdrop: (typeof SVG_BACKDROPS)[number] }) {
  const svg = useMemo(() => (markup.trim() ? trySvg(markup.trim()).svg : null), [markup])
  return (
    <figure className="m-0 flex min-w-0 flex-col gap-2">
      <PreviewBox backdrop={backdrop} className="h-40 p-4">
        {svg && <SvgImg svg={forImage(svg)} alt={label} className="max-h-full max-w-full object-contain" />}
      </PreviewBox>
      <figcaption className="flex justify-between text-[12px] text-mute tabular-nums">
        <span>{label}</span>
        <span>{formatBytes(bytes)}</span>
      </figcaption>
    </figure>
  )
}
