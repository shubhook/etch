import { convertUnit, CSS_UNITS, fmtNumber, UNIT_INFO, type CssUnit } from '../../../core/design/units.ts'
import type { UnitsState } from '../../../core/types.ts'
import { NumberInput, Row, Slider } from '../../components/controls.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import type { ToolProps } from '../types.ts'
import { optionSection } from '../text/kit.tsx'
import { rowsText, ValueRows } from '../net/ValueRows.tsx'
import { CodeSection } from './kit.tsx'

const TABLE_PX = [10, 12, 14, 16, 18, 20, 24, 28, 32, 40, 48, 64]

/** One length in every CSS unit, given a root and parent font size and a viewport. */
export function UnitsTool({ state, onChange }: ToolProps<'units'>) {
  const set = <K extends keyof UnitsState>(k: K, v: UnitsState[K]) => onChange({ ...state, [k]: v })
  const ctx = { root: state.root, parent: state.parent, viewportWidth: state.viewportWidth, viewportHeight: state.viewportHeight }
  const rows = CSS_UNITS.filter((u) => u !== state.unit).map((u) => ({
    label: u === '%' ? '% (font size)' : u,
    value: `${fmtNumber(convertUnit(state.value, state.unit, u, ctx))}${u}`,
    hint: UNIT_INFO[u],
  }))
  const table = TABLE_PX.map((px) => `${String(px).padStart(3)}px = ${fmtNumber(px / state.root)}rem`).join('\n')

  return (
    <TextTool
      toolId="units"
      docName={state.name}
      fallbackName="units"
      extension="txt"
      outputLabel={`${fmtNumber(state.value)}${state.unit}`}
      outputMeta={`root ${state.root}px · viewport ${state.viewportWidth}×${state.viewportHeight}`}
      outputText={rowsText(rows)}
      output={
        <>
          <ValueRows rows={rows} />
          <CodeSection title={`px to rem at ${state.root}px`} code={table} what="Table" />
        </>
      }
      left={[
        optionSection({
          id: 'unit',
          title: 'From',
          value: state.unit,
          options: CSS_UNITS.map((u) => ({ value: u as CssUnit, name: UNIT_INFO[u], glyph: u })),
          onChange: (v) => set('unit', v),
        }),
      ]}
      right={[
        {
          id: 'value',
          title: 'Value',
          controls: 1,
          content: (
            <Row label="Value" htmlFor="units-value">
              <NumberInput id="units-value" value={state.value} step={1} unit={state.unit} onChange={(v) => set('value', v)} />
            </Row>
          ),
        },
        {
          id: 'context',
          title: 'Context',
          controls: 4,
          content: (
            <>
              <Slider id="units-root" label="Root font size" value={state.root} min={8} max={32} step={1} unit="px" onChange={(v) => set('root', v)} />
              <Slider id="units-parent" label="Parent font size" value={state.parent} min={8} max={48} step={1} unit="px" onChange={(v) => set('parent', v)} />
              <Row label="Viewport W" htmlFor="units-vw">
                <NumberInput id="units-vw" value={state.viewportWidth} min={1} max={10000} unit="px" onChange={(v) => set('viewportWidth', v)} />
              </Row>
              <Row label="Viewport H" htmlFor="units-vh">
                <NumberInput id="units-vh" value={state.viewportHeight} min={1} max={10000} unit="px" onChange={(v) => set('viewportHeight', v)} />
              </Row>
            </>
          ),
        },
      ]}
    />
  )
}
