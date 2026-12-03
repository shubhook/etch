import { useMemo } from 'react'
import { copyTextToClipboard, downloadText } from '../../../core/export.ts'
import { exportPlaygroundDoc } from '../../../core/playground/sandbox.ts'
import { CSS_STARTERS } from '../../../core/playground/starters.ts'
import { CSS_PLAYGROUND_TABS, exportBaseName, type CssPlaygroundState } from '../../../core/types.ts'
import { ToolLayout } from '../../components/ToolLayout.tsx'
import type { ToolProps } from '../types.ts'
import { CodeEditor, EditorTabs, Pane, PlaygroundCanvas, SandboxFrame } from './kit.tsx'
import { sandboxSection, startersSection } from './panels.tsx'
import { lineCount, SECTION_LABEL, usePlaygroundRun } from './run.ts'

const PLACEHOLDER = { css: 'Write CSS', html: 'Write the HTML your CSS styles' }

/**
 * CSS against some markup, rendered live. The frame gets no sandbox flags at
 * all, so `<script>` in the markup never runs.
 */
export function CssPlayground({ state, onChange }: ToolProps<'cssplayground'>) {
  const set = <K extends keyof CssPlaygroundState>(k: K, v: CssPlaygroundState[K]) => onChange({ ...state, [k]: v })
  const live = useMemo(() => ({ html: state.html, css: state.css }), [state.html, state.css])
  const { built, token } = usePlaygroundRun(live, { autoRun: true, scripts: false })
  const filename = (ext: string) => `${exportBaseName(state.name, 'styles')}.${ext}`

  const canvas = (
    <PlaygroundCanvas
      editor={
        <Pane
          title={
            <EditorTabs
              value={state.tab}
              options={CSS_PLAYGROUND_TABS.map((t) => ({ value: t, label: SECTION_LABEL[t], filled: !!state[t].trim() }))}
              onChange={(t) => set('tab', t)}
            />
          }
          meta={lineCount(state[state.tab])}
        >
          <CodeEditor key={state.tab} label={`${SECTION_LABEL[state.tab]} code`} value={state[state.tab]} onChange={(v) => set(state.tab, v)} placeholder={PLACEHOLDER[state.tab]} />
        </Pane>
      }
      output={
        <Pane title="Preview" className="flex-1" meta="scripts off">
          <SandboxFrame built={built} token={token} scripts={false} title="Preview" className="min-h-0 w-full flex-1" />
        </Pane>
      }
    />
  )

  return (
    <ToolLayout
      toolId="cssplayground"
      canvas={canvas}
      left={[
        startersSection({
          starters: CSS_STARTERS,
          state,
          matches: (s, st) => s.css === st.css && s.html === st.html,
          apply: (s, st) => ({ ...st, css: s.css, html: s.html }),
          onChange,
        }),
      ]}
      right={[sandboxSection(false)]}
      exports={[
        { id: 'copy-css', label: 'Copy CSS', done: 'CSS copied', disabled: !state.css, run: () => copyTextToClipboard(state.css) },
        { id: 'css', label: 'Download .css', done: `Downloaded ${filename('css')}`, disabled: !state.css, run: () => downloadText(state.css, filename('css'), 'text/css') },
        { id: 'copy-html', label: 'Copy HTML', done: 'HTML copied', disabled: !state.html, run: () => copyTextToClipboard(state.html) },
        {
          id: 'html',
          label: 'Download page .html',
          done: `Downloaded ${filename('html')}`,
          run: () => downloadText(exportPlaygroundDoc(live, state.name || 'Styles'), filename('html'), 'text/html'),
        },
      ]}
    />
  )
}
