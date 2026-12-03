import clsx from 'clsx'
import { motion } from 'motion/react'
import { parseNumbers, snap, SPACING_STYLE_INFO, spacingScale, spacingTokens } from '../../../core/design/spacing.ts'
import { LENGTH_UNITS, SNAP_MODE_IDS, SPACING_STYLE_IDS, TOKEN_FORMAT_IDS, type SpacingState } from '../../../core/types.ts'
import { Row, Segmented, Select, Slider, TextInput } from '../../components/controls.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import { SLIDE } from '../../motion.ts'
import type { ToolProps } from '../types.ts'
import { optionSection } from '../text/kit.tsx'
import { CodeSection, n, PreviewHeading } from './kit.tsx'

const FORMAT_LABEL = { css: 'CSS variables', scss: 'Sass variables', json: 'JSON tokens', tailwind: 'Tailwind v4 @theme' } as const
const EXT = { css: 'css', scss: 'scss', json: 'json', tailwind: 'css' } as const

/** A spacing scale on a 4px/8px grid, as tokens, plus snapping odd values to the grid. */
export function SpacingTool({ state, onChange }: ToolProps<'spacing'>) {
  const set = <K extends keyof SpacingState>(k: K, v: SpacingState[K]) => onChange({ ...state, [k]: v })
  const tokens = spacingScale(state.base, state.style, state.count)
  const code = spacingTokens(tokens, state.format, { prefix: state.prefix.trim() || 'space', unit: state.unit })
  const maxPx = Math.max(1, ...tokens.map((t) => t.px))
  const checks = parseNumbers(state.check).slice(0, 40)

  return (
    <TextTool
      toolId="spacing"
      docName={state.name}
      fallbackName="spacing"
      extension={EXT[state.format]}
      outputLabel={`${state.base}px grid`}
      outputMeta={`${tokens.length} steps`}
      outputText={code}
      output={
        <>
          <PreviewHeading>Scale</PreviewHeading>
          <ol className="m-0 flex list-none flex-col gap-2 p-4">
            {tokens.map((t) => (
              <li key={t.name} className="grid grid-cols-[72px_56px_minmax(0,1fr)] items-center gap-3 text-[12px] tabular-nums">
                <span className="font-mono">{`${state.prefix || 'space'}-${t.name}`}</span>
                <span className="text-right text-mute">{n(t.px)}px</span>
                <span className="h-4 min-w-0">
                  <motion.span
                    className="block h-full rounded-[4px] bg-primary"
                    initial={false}
                    animate={{ width: `${(t.px / maxPx) * 100}%` }}
                    transition={SLIDE}
                    style={{ minWidth: 2 }}
                  />
                </span>
              </li>
            ))}
          </ol>
          {checks.length > 0 && (
            <>
              <PreviewHeading meta={`${state.snapMode} to ${state.base}px`}>Snapped values</PreviewHeading>
              <ul className="m-0 flex list-none flex-wrap gap-2 p-4">
                {checks.map((v, i) => {
                  const s = snap(v, state.base, state.snapMode)
                  return (
                    <li key={i} className={clsx('rounded-control px-2 py-1 font-mono text-[12px]', s === v ? 'bg-add-bg text-add-ink' : 'bg-sunken')}>
                      {n(v)} → {n(s)}
                    </li>
                  )
                })}
              </ul>
            </>
          )}
          <CodeSection title={FORMAT_LABEL[state.format]} code={code} what="Tokens" />
        </>
      }
      left={[
        optionSection({
          id: 'style',
          title: 'Scale',
          value: state.style,
          options: SPACING_STYLE_IDS.map((s) => ({ value: s, name: SPACING_STYLE_INFO[s].name, glyph: SPACING_STYLE_INFO[s].multipliers.filter((m) => m >= 1).slice(0, 4).join(',') })),
          onChange: (v) => set('style', v),
        }),
      ]}
      right={[
        {
          id: 'grid',
          title: 'Grid',
          controls: 2,
          content: (
            <>
              <Row label="Base (px)">
                <Segmented label="Base" value={String(state.base)} options={['4', '6', '8', '10'].map((v) => ({ value: v, label: v }))} onChange={(v) => set('base', Number(v))} />
              </Row>
              <Slider id="sp-count" label="Steps" value={state.count} min={1} max={16} step={1} onChange={(v) => set('count', v)} />
            </>
          ),
        },
        {
          id: 'tokens',
          title: 'Tokens',
          controls: 3,
          content: (
            <>
              <Row label="Format">
                <Select value={state.format} options={TOKEN_FORMAT_IDS} labels={FORMAT_LABEL} onChange={(v) => set('format', v)} />
              </Row>
              <Row label="Unit">
                <Segmented label="Unit" value={state.unit} options={LENGTH_UNITS.map((u) => ({ value: u, label: u }))} onChange={(v) => set('unit', v)} />
              </Row>
              {state.format !== 'tailwind' && (
                <Row label="Prefix" htmlFor="sp-prefix">
                  <TextInput id="sp-prefix" value={state.prefix} onChange={(v) => set('prefix', v)} placeholder="space" mono />
                </Row>
              )}
            </>
          ),
        },
        {
          id: 'snap',
          title: 'Snap to grid',
          controls: 2,
          content: (
            <>
              <Row label="Values" htmlFor="sp-check">
                <TextInput id="sp-check" value={state.check} onChange={(v) => set('check', v)} placeholder="13 22 37" mono />
              </Row>
              <Row label="Round">
                <Segmented label="Round" value={state.snapMode} options={SNAP_MODE_IDS.map((m) => ({ value: m, label: m === 'nearest' ? 'Nearest' : m === 'down' ? 'Down' : 'Up' }))} onChange={(v) => set('snapMode', v)} />
              </Row>
            </>
          ),
        },
      ]}
    />
  )
}
