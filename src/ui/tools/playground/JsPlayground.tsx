import clsx from 'clsx'
import { useCallback, useMemo } from 'react'
import { copyTextToClipboard, downloadText } from '../../../core/export.ts'
import { JS_STARTERS } from '../../../core/playground/starters.ts'
import { exportBaseName, type JsPlaygroundState } from '../../../core/types.ts'
import { Button, Toggle } from '../../components/controls.tsx'
import { ToolLayout } from '../../components/ToolLayout.tsx'
import type { ToolProps } from '../types.ts'
import { CodeEditor, ConsoleView, Pane, PlaygroundCanvas, RunButton, SandboxFrame } from './kit.tsx'
import { sandboxSection, startersSection } from './panels.tsx'
import { consoleText, lineCount, useConsole, usePlaygroundRun } from './run.ts'

/**
 * JavaScript with a console. The script runs in a sandboxed page; "Show page"
 * reveals that page above the console for code that draws into the DOM.
 */
export function JsPlayground({ state, onChange }: ToolProps<'jsplayground'>) {
  const set = <K extends keyof JsPlaygroundState>(k: K, v: JsPlaygroundState[K]) => onChange({ ...state, [k]: v })
  const live = useMemo(() => ({ js: state.js }), [state.js])
  const { built, token, run, stale } = usePlaygroundRun(live, { autoRun: state.autoRun, scripts: true })
  const { entries, onMessage, push, clear } = useConsole(token, built.lines)
  const onNavigated = useCallback(() => push({ kind: 'blocked', text: 'The page tried to navigate away, so etch reloaded it. The playground has no network access.' }), [push])
  const errors = entries.filter((e) => e.kind === 'error').length
  const filename = `${exportBaseName(state.name, 'script')}.js`

  const canvas = (
    <PlaygroundCanvas
      editor={
        <Pane title="JavaScript" meta={lineCount(state.js)}>
          <CodeEditor label="JavaScript code" value={state.js} onChange={(v) => set('js', v)} placeholder="Write JavaScript; console.log shows up on the right" />
        </Pane>
      }
      output={
        <>
          {/* The frame keeps its place in the tree whether or not it shows, so
              toggling "Show page" doesn't re-run the script. Hidden, it's kept
              off-screen at full size rather than display:none, so timers and
              requestAnimationFrame keep running. */}
          <Pane title="Page" className={clsx(state.showPage ? 'flex-[2] border-b border-line' : 'pointer-events-none fixed top-0 -left-[10000px] h-[400px] w-[600px] opacity-0')}>
            <SandboxFrame built={built} token={token} scripts title="Page" onMessage={onMessage} onNavigated={onNavigated} className="min-h-0 w-full flex-1" />
          </Pane>
          <Pane
            title="Console"
            className="flex-[3]"
            meta={stale ? 'Edited, press Run' : errors ? `${errors} ${errors === 1 ? 'error' : 'errors'}` : entries.length ? `${entries.length} ${entries.length === 1 ? 'line' : 'lines'}` : undefined}
            action={
              <>
                {entries.length > 0 && (
                  <Button variant="ghost" className="h-8 px-3" onClick={clear}>
                    Clear
                  </Button>
                )}
                <RunButton onRun={run} stale={stale} />
              </>
            }
          >
            <ConsoleView entries={entries} empty="Nothing logged yet. Use console.log to print values here." />
          </Pane>
        </>
      }
    />
  )

  return (
    <ToolLayout
      toolId="jsplayground"
      canvas={canvas}
      left={[
        startersSection({
          starters: JS_STARTERS,
          state,
          matches: (s, st) => s.js === st.js,
          apply: (s, st) => ({ ...st, js: s.js, showPage: s.id === 'dom' ? true : st.showPage }),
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
              <Toggle label="Show page" checked={state.showPage} onChange={(v) => set('showPage', v)} />
            </>
          ),
        },
        sandboxSection(true),
      ]}
      exports={[
        { id: 'copy-js', label: 'Copy JavaScript', done: 'JavaScript copied', disabled: !state.js, run: () => copyTextToClipboard(state.js) },
        { id: 'js', label: 'Download .js', done: `Downloaded ${filename}`, disabled: !state.js, run: () => downloadText(state.js, filename, 'text/javascript') },
        { id: 'console', label: 'Copy console', done: 'Console copied', disabled: !entries.length, run: () => copyTextToClipboard(consoleText(entries)) },
      ]}
    />
  )
}
