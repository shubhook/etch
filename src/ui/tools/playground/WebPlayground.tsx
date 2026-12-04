import { useCallback, useMemo } from 'react'
import { copyTextToClipboard, downloadText } from '../../../core/export.ts'
import { exportPlaygroundDoc } from '../../../core/playground/sandbox.ts'
import { WEB_STARTERS } from '../../../core/playground/starters.ts'
import { exportBaseName, PLAYGROUND_TABS, type PlaygroundState } from '../../../core/types.ts'
import { Button, Toggle } from '../../components/controls.tsx'
import { ToolLayout } from '../../components/ToolLayout.tsx'
import type { ToolProps } from '../types.ts'
import { CodeEditor, ConsoleView, EditorTabs, Pane, PlaygroundCanvas, RunButton, SandboxFrame } from './kit.tsx'
import { sandboxSection, startersSection } from './panels.tsx'
import { consoleText, lineCount, SECTION_LABEL, useConsole, usePlaygroundRun } from './run.ts'

const PLACEHOLDER = { html: 'Write HTML for the <body>', css: 'Write CSS', js: 'Write JavaScript' }

/** HTML, CSS and JavaScript in three tabs, rendered live in a sandboxed frame with a console. */
export function WebPlayground({ state, onChange }: ToolProps<'playground'>) {
  const set = <K extends keyof PlaygroundState>(k: K, v: PlaygroundState[K]) => onChange({ ...state, [k]: v })
  const live = useMemo(() => ({ html: state.html, css: state.css, js: state.js }), [state.html, state.css, state.js])
  const { built, token, run, stale } = usePlaygroundRun(live, { autoRun: state.autoRun, scripts: true })
  const { entries, onMessage, push, clear } = useConsole(token, built.lines)
  const onNavigated = useCallback(() => push({ kind: 'blocked', text: 'The page tried to navigate away, so etch reloaded it. The playground has no network access.' }), [push])

  const errors = entries.filter((e) => e.kind === 'error').length
  const filename = (ext: string) => `${exportBaseName(state.name, 'playground')}.${ext}`

  const canvas = (
    <PlaygroundCanvas
      editor={
        <Pane
          title={
            <EditorTabs
              value={state.tab}
              options={PLAYGROUND_TABS.map((t) => ({ value: t, label: SECTION_LABEL[t], filled: !!state[t].trim() }))}
              onChange={(t) => set('tab', t)}
            />
          }
          meta={lineCount(state[state.tab])}
        >
          <CodeEditor
            key={state.tab}
            label={`${SECTION_LABEL[state.tab]} code`}
            value={state[state.tab]}
            onChange={(v) => set(state.tab, v)}
            placeholder={PLACEHOLDER[state.tab]}
          />
        </Pane>
      }
      output={
        <>
          <Pane
            title="Preview"
            className="flex-[3]"
            meta={stale ? 'Edited, press Run' : undefined}
            action={<RunButton onRun={run} stale={stale} />}
          >
            <SandboxFrame built={built} token={token} scripts title="Preview" onMessage={onMessage} onNavigated={onNavigated} className="min-h-0 w-full flex-1" />
          </Pane>
          {state.console && (
            <Pane
              title="Console"
              className="min-h-40 flex-[2] border-t border-line"
              meta={errors ? `${errors} ${errors === 1 ? 'error' : 'errors'}` : entries.length ? `${entries.length} ${entries.length === 1 ? 'line' : 'lines'}` : undefined}
              action={
                entries.length ? (
                  <Button variant="ghost" className="h-8 px-3" onClick={clear}>
                    Clear
                  </Button>
                ) : null
              }
            >
              <ConsoleView entries={entries} />
            </Pane>
          )}
        </>
      }
    />
  )

  return (
    <ToolLayout
      toolId="playground"
      canvas={canvas}
      left={[
        startersSection({
          starters: WEB_STARTERS,
          state,
          matches: (s, st) => s.html === st.html && s.css === st.css && s.js === st.js,
          apply: (s, st) => ({ ...st, html: s.html, css: s.css, js: s.js }),
          onChange,
        }),
      ]}
      right={[
        {
          id: 'run',
          title: 'Run',
          controls: 2,
          content: (
            <>
              <Toggle label="Run as you type" checked={state.autoRun} onChange={(v) => set('autoRun', v)} />
              <Toggle label="Console" checked={state.console} onChange={(v) => set('console', v)} />
            </>
          ),
        },
        sandboxSection(true),
      ]}
      exports={[
        {
          id: 'html',
          label: 'Download .html',
          done: `Downloaded ${filename('html')}`,
          run: () => downloadText(exportPlaygroundDoc(live, state.name || 'Playground'), filename('html'), 'text/html'),
        },
        { id: 'copy-html', label: 'Copy HTML', done: 'HTML copied', disabled: !state.html, run: () => copyTextToClipboard(state.html) },
        { id: 'copy-css', label: 'Copy CSS', done: 'CSS copied', disabled: !state.css, run: () => copyTextToClipboard(state.css) },
        { id: 'copy-js', label: 'Copy JavaScript', done: 'JavaScript copied', disabled: !state.js, run: () => copyTextToClipboard(state.js) },
        { id: 'console', label: 'Copy console', done: 'Console copied', disabled: !entries.length, run: () => copyTextToClipboard(consoleText(entries)) },
      ]}
    />
  )
}
