import clsx from 'clsx'
import { useDeferredValue, useMemo, useRef } from 'react'
import {
  computeDiff,
  diffToHtml,
  diffToText,
  formatJson,
  validateJson,
  type DiffRow,
  type JsonError,
} from '../../core/diff.ts'
import { copyTextToClipboard, downloadText } from '../../core/export.ts'
import { exportBaseName, type DiffMode, type DiffState } from '../../core/types.ts'
import { Button, Segmented } from '../components/controls.tsx'
import type { ExportAction } from '../components/ExportMenu.tsx'
import { EdgeFades } from '../components/EdgeFade.tsx'
import { SwapIcon } from '../components/icons.tsx'
import { ToolLayout } from '../components/ToolLayout.tsx'
import { NARROW_ACTIONS_CLEARANCE, OVERLAY_CLEARANCE, useNarrow } from '../shell.ts'
import { useOverflowEdges } from '../useOverflowEdges.ts'
import type { ToolProps } from './types.ts'

const MODES: { value: DiffMode; label: string }[] = [
  { value: 'text', label: 'Text' },
  { value: 'json', label: 'JSON' },
]

/** The two texts and their diff fill the canvas. Diff has no panel: its two controls sit beside Export. */
export function DiffJson({ state, onChange }: ToolProps<'diff'>) {
  const set = <K extends keyof DiffState>(key: K, value: DiffState[K]) => onChange({ ...state, [key]: value })

  // Typing stays responsive on large inputs; the diff catches up.
  const left = useDeferredValue(state.left)
  const right = useDeferredValue(state.right)
  const result = useMemo(() => computeDiff(left, right, state.mode), [left, right, state.mode])

  const narrow = useNarrow()
  const isJson = state.mode === 'json'
  const leftError = isJson ? jsonErrorOf(state.left) : undefined
  const rightError = isJson ? jsonErrorOf(state.right) : undefined

  function format(side: 'left' | 'right') {
    const { output, error } = formatJson(state[side])
    if (!error) set(side, output)
  }

  const diffFile = `${exportBaseName(state.name, 'changes')}.diff`
  const exports: ExportAction[] = [
    { id: 'text', label: 'Copy as text', done: 'Diff copied as text', run: () => copyTextToClipboard(diffToText(result.rows)) },
    {
      id: 'html',
      label: 'Copy as HTML',
      done: 'Diff copied as HTML',
      run: () => copyTextToClipboard(diffToText(result.rows), diffToHtml(result.rows)),
    },
    {
      id: 'download',
      label: 'Download .diff',
      done: `Downloaded ${diffFile}`,
      run: () => downloadText(diffToText(result.rows), diffFile, 'text/x-diff'),
    },
  ]

  const canvas = (
    // Narrow screens: tighter margins, and room for the controls row under the corner pills.
    <div className="p-3 min-[960px]:p-8" style={{ paddingTop: OVERLAY_CLEARANCE + (narrow ? NARROW_ACTIONS_CLEARANCE : 0) }}>
      <div className="mx-auto max-w-[1280px] overflow-hidden rounded-frame border border-line bg-panel shadow-frame">
        <div className="flex min-h-bar flex-wrap items-center gap-2 border-b border-line px-3 py-1">
          <span className="text-[13px] text-mute">
            {isJson && result.effectiveMode === 'text' ? (
              <span className="text-warn">Invalid JSON, showing a plain text diff.</span>
            ) : isJson ? (
              'Key order is ignored.'
            ) : null}
          </span>
          <span className="ml-auto font-mono text-[13px] tabular-nums">
            {result.identical ? (
              <span className="text-mute">No differences</span>
            ) : (
              <>
                <span className="text-add-ink">+{result.stats.added}</span>{' '}
                <span className="text-del-ink">−{result.stats.removed}</span>{' '}
                <span className="text-mute">{result.stats.unchanged} unchanged</span>
              </>
            )}
          </span>
        </div>

        <div className="grid grid-cols-2 border-b border-line">
          <Side
            title="Original"
            value={state.left}
            onChange={(v) => set('left', v)}
            error={leftError}
            onFormat={isJson ? () => format('left') : undefined}
          />
          <Side
            title="Changed"
            value={state.right}
            onChange={(v) => set('right', v)}
            error={rightError}
            onFormat={isJson ? () => format('right') : undefined}
            divider
          />
        </div>

        <DiffTable rows={result.rows} />
      </div>
    </div>
  )

  // Only two controls, so no panel: they sit beside Export over the canvas.
  const actions = (
    <>
      <div className="w-32">
        <Segmented label="Compare as" value={state.mode} options={MODES} onChange={(v) => set('mode', v)} />
      </div>
      <Button variant="ghost" onClick={() => onChange({ ...state, left: state.right, right: state.left })}>
        <SwapIcon /> Swap
      </Button>
    </>
  )

  return <ToolLayout toolId="diff" canvas={canvas} actions={actions} left={[]} right={[]} exports={exports} />
}

function jsonErrorOf(text: string): JsonError | undefined {
  const result = validateJson(text)
  return result.ok ? undefined : result.error
}

function Side({
  title,
  value,
  onChange,
  error,
  onFormat,
  divider,
}: {
  title: string
  value: string
  onChange: (value: string) => void
  error?: JsonError
  onFormat?: () => void
  divider?: boolean
}) {
  const input = useRef<HTMLTextAreaElement>(null)
  const edges = useOverflowEdges(input, value)

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key !== 'Tab' || e.shiftKey || e.metaKey || e.ctrlKey || e.altKey) return
    e.preventDefault()
    const el = e.currentTarget
    el.setRangeText('  ', el.selectionStart, el.selectionEnd, 'end')
    onChange(el.value)
  }

  return (
    <div className={clsx('flex min-w-0 flex-col', divider && 'border-l border-line')}>
      <div className="flex h-bar items-center justify-between pr-0.5 pl-3">
        <span className="text-[13px] font-semibold">{title}</span>
        {onFormat && (
          <Button variant="ghost" onClick={onFormat} disabled={!!error}>
            Format
          </Button>
        )}
      </div>
      {/* Long lines scroll sideways; a fade marks the clipped edge. Stops short of the resize grip. */}
      <div className="relative flex min-w-0">
        <textarea
          ref={input}
          aria-label={title}
          aria-invalid={error ? true : undefined}
          value={value}
          rows={12}
          wrap="off"
          spellCheck={false}
          autoCorrect="off"
          autoCapitalize="off"
          autoComplete="off"
          data-gramm="false"
          onKeyDown={onKeyDown}
          onChange={(e) => onChange(e.target.value)}
          className={clsx(
            'min-h-40 w-full resize-y bg-sunken px-3 py-2 font-mono text-[13px] leading-relaxed outline-none',
            error ? 'shadow-[inset_2px_0_0_var(--del-ink)]' : 'focus:shadow-[inset_2px_0_0_var(--accent)]',
          )}
        />
        <EdgeFades {...edges} color="var(--sunken)" bottom={14} />
      </div>
      {error && (
        <p className="m-0 px-3 py-2 text-[12px] leading-4 text-del-ink">
          {error.line !== undefined && `Line ${error.line}, col ${error.column}: `}
          {error.message}
        </p>
      )}
    </div>
  )
}

const ROW_STYLE = {
  added: 'bg-add-bg text-add-ink',
  removed: 'bg-del-bg text-del-ink',
  unchanged: '',
} as const

const ROW_PREFIX = { added: '+', removed: '−', unchanged: ' ' } as const

function DiffTable({ rows }: { rows: DiffRow[] }) {
  const scroller = useRef<HTMLDivElement>(null)
  const edges = useOverflowEdges(scroller, rows)
  if (rows.length === 0) {
    return <p className="m-0 px-4 py-6 text-[13px] text-mute">Both sides are empty.</p>
  }
  return (
    <div className="relative">
      <div ref={scroller} className="overflow-x-auto">
        <table className="w-full border-collapse font-mono text-[13px] leading-relaxed">
          <tbody>
            {rows.map((row, i) => (
              <tr key={i} className={ROW_STYLE[row.type]}>
                <td className="w-10 px-2 text-right text-mute opacity-70 select-none">{row.leftLine ?? ''}</td>
                <td className="w-10 px-2 text-right text-mute opacity-70 select-none">{row.rightLine ?? ''}</td>
                <td className="w-5 text-center select-none">{ROW_PREFIX[row.type]}</td>
                <td className="pr-4 whitespace-pre">{row.text}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <EdgeFades {...edges} color="var(--panel)" />
    </div>
  )
}
