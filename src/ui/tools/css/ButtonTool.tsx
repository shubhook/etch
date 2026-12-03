import { copyTextToClipboard } from '../../../core/export.ts'
import { safeColor } from '../../../core/color/color.ts'
import { buttonCss } from '../../../core/css/generators.ts'
import { BUTTON_SHADOW_IDS, type ButtonState } from '../../../core/types.ts'
import { ColorField } from '../../components/ColorField.tsx'
import { Row, Segmented, Slider, TextInput } from '../../components/controls.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import type { ToolProps } from '../types.ts'
import { CodeSection } from '../design/kit.tsx'

type Preset = Omit<ButtonState, 'schemaVersion' | 'name' | 'label'>
const P = (p: Partial<Preset>): Preset => ({ bg: '#2b2b2f', fg: '#ffffff', radius: 12, padX: 20, padY: 12, fontSize: 15, weight: 600, border: 0, borderColor: '#111111', shadow: 'raised', hover: 6, ...p })

const PRESETS: { name: string; p: Preset }[] = [
  { name: 'Dark', p: P({}) },
  { name: 'Blue', p: P({ bg: '#2563eb', radius: 8, shadow: 'soft' }) },
  { name: 'Pill', p: P({ bg: '#16a34a', radius: 99, padX: 24 }) },
  { name: 'Outline', p: P({ bg: '#ffffff', fg: '#111111', border: 1, borderColor: '#d4d4d8', shadow: 'soft', hover: 3 }) },
  { name: 'Brutal', p: P({ bg: '#ffde59', fg: '#111111', radius: 4, border: 2, borderColor: '#111111', shadow: 'hard', weight: 700 }) },
  { name: 'Large', p: P({ bg: '#7c3aed', radius: 14, padX: 28, padY: 16, fontSize: 17, shadow: 'soft' }) },
]

const escapeHtml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

/** A button with hover, active and focus states, as CSS and HTML. */
export function ButtonTool({ state, onChange }: ToolProps<'button'>) {
  const set = <K extends keyof ButtonState>(k: K, v: ButtonState[K]) => onChange({ ...state, [k]: v })
  const safe = { ...state, bg: safeColor(state.bg, '#2b2b2f'), fg: safeColor(state.fg, '#ffffff'), borderColor: safeColor(state.borderColor, '#111111') }
  const { css } = buttonCss(safe)
  const html = `<button class="button" type="button">${escapeHtml(state.label || 'Button')}</button>`
  // The same CSS, scoped to the preview so hover and press work live.
  const scoped = css.replace(/\.button/g, '.etch-preview-button')
  const current = PRESETS.find((x) => Object.entries(x.p).every(([k, v]) => state[k as keyof ButtonState] === v))?.name ?? ''

  return (
    <TextTool
      toolId="button"
      docName={state.name}
      fallbackName="button"
      extension="css"
      mime="text/css"
      outputLabel="Button"
      outputMeta="hover and press it"
      outputText={css}
      exports={[
        { id: 'css', label: 'Copy CSS', done: 'CSS copied', run: () => copyTextToClipboard(css) },
        { id: 'html', label: 'Copy HTML', done: 'HTML copied', run: () => copyTextToClipboard(html) },
        { id: 'both', label: 'Copy CSS and HTML', done: 'Copied', run: () => copyTextToClipboard(`<style>\n${css}\n</style>\n\n${html}`) },
      ]}
      output={
        <>
          <style>{scoped}</style>
          <div className="flex h-64 items-center justify-center bg-sunken/40">
            <button type="button" className="etch-preview-button">
              {state.label || 'Button'}
            </button>
          </div>
          <CodeSection title="CSS" code={css} what="CSS" />
          <CodeSection title="HTML" code={html} what="HTML" />
        </>
      }
      left={[
        {
          id: 'presets',
          title: 'Presets',
          controls: 1,
          content: (
            <div role="radiogroup" aria-label="Presets" className="-mx-2 flex flex-col">
              {PRESETS.map((x) => (
                <button
                  key={x.name}
                  type="button"
                  role="radio"
                  aria-checked={current === x.name}
                  onClick={() => onChange({ ...state, ...x.p })}
                  className={`flex h-8 items-center gap-3 rounded-float px-2 text-left text-[13px] font-medium ${current === x.name ? 'bg-sunken text-ink' : 'text-mute hover:bg-sunken/60 hover:text-ink'}`}
                >
                  <span className="h-4 w-6 shrink-0 rounded-[4px]" style={{ background: x.p.bg, border: x.p.border ? `1px solid ${x.p.borderColor}` : undefined }} />
                  {x.name}
                </button>
              ))}
            </div>
          ),
        },
      ]}
      right={[
        {
          id: 'content',
          title: 'Colors',
          tab: 'Style',
          controls: 3,
          content: (
            <>
              <Row label="Label" htmlFor="btn-label">
                <TextInput id="btn-label" value={state.label} onChange={(v) => set('label', v)} />
              </Row>
              <Row label="Fill">
                <ColorField value={state.bg} onChange={(v) => set('bg', v)} alpha={false} />
              </Row>
              <Row label="Text">
                <ColorField value={state.fg} onChange={(v) => set('fg', v)} alpha={false} />
              </Row>
            </>
          ),
        },
        {
          id: 'shape',
          title: 'Shape',
          tab: 'Style',
          controls: 3,
          content: (
            <>
              <Slider id="btn-radius" label="Radius" value={state.radius} min={0} max={99} step={1} unit="px" onChange={(v) => set('radius', v)} />
              <Slider id="btn-border" label="Border" value={state.border} min={0} max={4} step={1} unit="px" onChange={(v) => set('border', v)} />
              {state.border > 0 && (
                <Row label="Border color">
                  <ColorField value={state.borderColor} onChange={(v) => set('borderColor', v)} alpha={false} />
                </Row>
              )}
            </>
          ),
        },
        {
          id: 'size',
          title: 'Size',
          tab: 'Size',
          controls: 4,
          content: (
            <>
              <Slider id="btn-px" label="Padding X" value={state.padX} min={4} max={48} step={1} unit="px" onChange={(v) => set('padX', v)} />
              <Slider id="btn-py" label="Padding Y" value={state.padY} min={2} max={32} step={1} unit="px" onChange={(v) => set('padY', v)} />
              <Slider id="btn-fs" label="Font size" value={state.fontSize} min={11} max={24} step={1} unit="px" onChange={(v) => set('fontSize', v)} />
              <Row label="Weight">
                <Segmented label="Weight" value={String(state.weight)} options={['400', '500', '600', '700'].map((w) => ({ value: w, label: w }))} onChange={(v) => set('weight', Number(v))} />
              </Row>
            </>
          ),
        },
        {
          id: 'effects',
          title: 'Effects',
          tab: 'Size',
          controls: 2,
          content: (
            <>
              <Row label="Shadow">
                <Segmented label="Shadow" value={state.shadow} options={BUTTON_SHADOW_IDS.map((s) => ({ value: s, label: s[0].toUpperCase() + s.slice(1) }))} onChange={(v) => set('shadow', v)} />
              </Row>
              <Slider id="btn-hover" label="Hover darken" value={state.hover} min={0} max={20} step={1} onChange={(v) => set('hover', v)} />
            </>
          ),
        },
      ]}
    />
  )
}
