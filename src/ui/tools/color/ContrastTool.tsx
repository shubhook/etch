import clsx from 'clsx'
import { apcaContrast, contrastRatio, fixContrast, parseColor, toHex, tryParseColor, VISION_INFO, VISION_TYPES, simulateVision, wcagGrades, type Rgba } from '../../../core/color/color.ts'
import type { ContrastState } from '../../../core/types.ts'
import { ColorField } from '../../components/ColorField.tsx'
import { Button, Row, SwatchList, TextInput } from '../../components/controls.tsx'
import { SwapIcon } from '../../components/icons.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import type { ToolProps } from '../types.ts'
import { PreviewHeading } from '../design/kit.tsx'
import { Field, FormPane } from '../gen/form.tsx'

const PAIRS = [
  ['#6b7280', '#ffffff', 'Gray on white'],
  ['#ffffff', '#3b82f6', 'White on blue'],
  ['#fbbf24', '#ffffff', 'Amber on white'],
  ['#e5e7eb', '#111827', 'Light on dark'],
  ['#16a34a', '#dcfce7', 'Green on green'],
  ['#dc2626', '#111827', 'Red on dark'],
] as const

function Badge({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <span className={clsx('inline-flex items-center gap-1 rounded-control px-2 py-1 text-[12px] font-medium', ok ? 'bg-add-bg text-add-ink' : 'bg-del-bg text-del-ink')}>
      {ok ? 'Pass' : 'Fail'} <span className="font-normal">{children}</span>
    </span>
  )
}

/** WCAG 2 contrast and APCA for a text/background pair, with fixes and color-vision previews. */
export function ContrastTool({ state, onChange }: ToolProps<'contrast'>) {
  const set = <K extends keyof ContrastState>(k: K, v: ContrastState[K]) => onChange({ ...state, [k]: v })
  const fg = tryParseColor(state.fg)
  const bg = tryParseColor(state.bg)
  const ok = fg && bg
  const f: Rgba = fg ?? parseColor('#000')
  const b: Rgba = { ...(bg ?? parseColor('#fff')), a: 1 }
  const ratio = contrastRatio(f, b)
  const grades = wcagGrades(ratio)
  const lc = apcaContrast(f, b)
  const fixes = ([4.5, 7] as const).map((t) => ({ target: t, color: ratio >= t ? null : fixContrast(f, b, t) }))
  const text = state.text || 'Sample text'

  const form = (
    <FormPane className="grid gap-x-3 pb-5 @2xl:grid-cols-[1fr_auto_1fr] @2xl:items-end">
      <Field label="Text color" htmlFor="contrast-fg">
        <ColorField id="contrast-fg" value={state.fg} onChange={(v) => set('fg', v)} />
      </Field>
      <Button className="justify-self-start" onClick={() => onChange({ ...state, fg: state.bg, bg: state.fg })}>
        <SwapIcon />
        Swap
      </Button>
      <Field label="Background" htmlFor="contrast-bg">
        <ColorField id="contrast-bg" value={state.bg} onChange={(v) => set('bg', v)} alpha={false} />
      </Field>
    </FormPane>
  )

  const summary = `${toHex(f)} on ${toHex(b)}: ${ratio.toFixed(2)}:1. AA normal ${grades.aaNormal ? 'pass' : 'fail'}, AA large ${grades.aaLarge ? 'pass' : 'fail'}, AAA normal ${grades.aaaNormal ? 'pass' : 'fail'}, AAA large ${grades.aaaLarge ? 'pass' : 'fail'}. APCA Lc ${lc.toFixed(1)}.`

  return (
    <TextTool
      toolId="contrast"
      docName={state.name}
      fallbackName="contrast"
      extension="txt"
      inputView={form}
      inputLabel="Colors"
      stacked
      outputLabel={`${ratio.toFixed(2)}:1`}
      outputMeta={`APCA Lc ${lc.toFixed(1)}`}
      outputText={summary}
      error={ok ? null : { message: `Couldn't read ${!fg ? `"${state.fg}"` : `"${state.bg}"`} as a color.` }}
      output={
        <>
          <div className="flex flex-col gap-2 px-5 py-5" style={{ background: toHex(b), color: toHex(f) }}>
            <span className="text-[14px]">{text}</span>
            <span className="text-[18px]">{text}</span>
            <span className="text-[24px] leading-tight font-bold">{text}</span>
          </div>
          <div className="flex flex-col gap-3 p-5">
            <div className="flex items-baseline gap-3">
              <span className="font-mono text-[32px] leading-none font-semibold tabular-nums">{ratio.toFixed(2)}</span>
              <span className="text-[13px] text-mute">: 1 contrast (WCAG 2)</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge ok={grades.aaNormal}>AA text</Badge>
              <Badge ok={grades.aaLarge}>AA large</Badge>
              <Badge ok={grades.aaaNormal}>AAA text</Badge>
              <Badge ok={grades.aaaLarge}>AAA large</Badge>
              <Badge ok={grades.ui}>UI parts</Badge>
            </div>
            <p className="m-0 text-[12px] text-mute">
              Large text is 24px, or 18.67px bold. APCA Lc {Math.abs(lc).toFixed(0)}: {Math.abs(lc) >= 75 ? 'fine for body text' : Math.abs(lc) >= 60 ? 'fine for larger text' : Math.abs(lc) >= 45 ? 'headlines only' : 'too low for text'}.
            </p>
          </div>
          {fixes.some((x) => x.color) && (
            <>
              <PreviewHeading meta="same hue, new lightness">Closest passing text color</PreviewHeading>
              <div className="flex flex-col gap-2 p-5">
                {fixes.map(
                  ({ target, color }) =>
                    color && (
                      <div key={target} className="flex items-center gap-3">
                        <span className="w-20 text-[12px] text-mute">{target === 4.5 ? 'AA (4.5)' : 'AAA (7)'}</span>
                        <span className="rounded-control px-3 py-1 text-[13px]" style={{ background: toHex(b), color: toHex(color) }}>
                          {toHex(color)}
                        </span>
                        <Button variant="ghost" onClick={() => set('fg', toHex(color))}>
                          Use
                        </Button>
                      </div>
                    ),
                )}
              </div>
            </>
          )}
          <PreviewHeading meta="simulated">Color vision</PreviewHeading>
          <div className="grid grid-cols-2 gap-2 p-5">
            {VISION_TYPES.filter((v) => v !== 'normal').map((v) => {
              const sf = simulateVision(f, v)
              const sb = simulateVision(b, v)
              return (
                <div key={v} className="flex flex-col gap-1 rounded-float border border-line p-3" style={{ background: toHex(sb) }}>
                  <span className="text-[14px] font-semibold" style={{ color: toHex(sf) }}>
                    Aa {contrastRatio(sf, sb).toFixed(1)}:1
                  </span>
                  <span className="text-[11px]" style={{ color: toHex(sf), opacity: 0.8 }}>
                    {VISION_INFO[v].name}
                  </span>
                </div>
              )
            })}
          </div>
        </>
      }
      left={[
        {
          id: 'pairs',
          title: 'Examples',
          controls: 1,
          content: (
            // Examples set both colors; editing either one leaves no example selected.
            <SwatchList
              actions
              label="Examples"
              value={PAIRS.find(([fgc, bgc]) => state.fg === fgc && state.bg === bgc)?.[2]}
              onChange={(name) => {
                const pair = PAIRS.find((p) => p[2] === name)
                if (pair) onChange({ ...state, fg: pair[0], bg: pair[1] })
              }}
              options={PAIRS.map(([fgc, bgc, name]) => ({
                value: name,
                name,
                swatch: (
                  <span className="flex size-4 shrink-0 items-center justify-center rounded-[4px] border border-white/15 text-[10px] leading-none font-bold" style={{ background: bgc, color: fgc }}>
                    A
                  </span>
                ),
              }))}
            />
          ),
        },
      ]}
      right={[
        {
          id: 'sample',
          title: 'Sample',
          controls: 1,
          content: (
            <Row label="Text" htmlFor="contrast-text">
              <TextInput id="contrast-text" value={state.text} onChange={(v) => set('text', v)} />
            </Row>
          ),
        },
      ]}
    />
  )
}
