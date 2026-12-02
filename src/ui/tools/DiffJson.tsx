import clsx from 'clsx'
import { useDeferredValue, useMemo } from 'react'
import { computeDiff, diffToHtml, diffToText, formatJson, validateJson, type JsonError } from '../../core/diff.ts'
import { copyTextToClipboard, downloadText } from '../../core/export.ts'
import type { DiffMode, DiffState } from '../../core/types.ts'
import { CodeArea } from '../components/CodeArea.tsx'
import { ExportBar } from '../components/ExportBar.tsx'
import { Segmented } from '../components/Field.tsx'
import { HistoryPanel } from '../components/HistoryPanel.tsx'
import type { ToolProps } from './types.ts'

const MODES: { value: DiffMode; label: string }[] = [
  { value: 'text', label: 'Text' },
  { value: 'json', label: 'JSON' },
]

export function DiffJson({ state, onChange }: ToolProps<'diff'>) {
  const set = <K extends keyof DiffState>(key: K, value: DiffState[K]) =>
    onChange({ ...state, [key]: value })

  // Typing stays responsive on large inputs; the diff catches up.
  const left = useDeferredValue(state.left)
  const right = useDeferredValue(state.right)
  const result = useMemo(() => computeDiff(left, right, state.mode), [left, right, state.mode])

  const isJson = state.mode === 'json'
  const leftError = isJson ? jsonErrorOf(state.left) : undefined
  const rightError = isJson ? jsonErrorOf(state.right) : undefined

  function format(side: 'left' | 'right') {
    const { output, error } = formatJson(state[side])
    if (!error) set(side, output)
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <Segmented value={state.mode} options={MODES} onChange={(v) => set('mode', v)} />
          <button
            type="button"
            onClick={() => onChange({ ...state, left: state.right, right: state.left })}
            className="rounded-md border border-zinc-300 px-3 py-1 text-sm hover:bg-zinc-100"
          >
            Swap sides
          </button>
          {isJson && (
            <span className="text-xs text-zinc-500">Key order is ignored in JSON mode.</span>
          )}
        </div>

        <div className="grid gap-4 md:grid-cols-2">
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
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-zinc-600">
            {result.identical ? (
              'No differences.'
            ) : (
              <>
                <span className="text-green-700">+{result.stats.added}</span>{' '}
                <span className="text-red-700">−{result.stats.removed}</span>{' '}
                <span>{result.stats.unchanged} unchanged</span>
              </>
            )}
            {isJson && result.effectiveMode === 'text' && (
              <span className="ml-2 text-amber-700">Invalid JSON, showing a plain text diff.</span>
            )}
          </p>
          <ExportBar
            actions={[
              {
                id: 'text',
                label: 'Copy as text',
                doneLabel: 'Copied',
                run: () => copyTextToClipboard(diffToText(result.rows)),
              },
              {
                id: 'html',
                label: 'Copy as HTML',
                doneLabel: 'Copied',
                run: () => copyTextToClipboard(diffToText(result.rows), diffToHtml(result.rows)),
              },
              {
                id: 'download',
                label: 'Download .diff',
                run: () => downloadText(diffToText(result.rows), 'changes.diff', 'text/x-diff'),
              },
            ]}
          />
        </div>

        <DiffTable rows={result.rows} />
      </div>

      <aside>
        <HistoryPanel
          tool="diff"
          current={state}
          onRestore={onChange}
          describe={(s) => `${s.mode}, ${s.left.length + s.right.length} chars`}
        />
      </aside>
    </div>
  )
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
}: {
  title: string
  value: string
  onChange: (value: string) => void
  error?: JsonError
  onFormat?: () => void
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <span className="text-xs text-zinc-600">{title}</span>
        {onFormat && (
          <button
            type="button"
            onClick={onFormat}
            disabled={!!error}
            className="text-xs text-zinc-700 underline disabled:opacity-40"
          >
            Format
          </button>
        )}
      </div>
      <CodeArea value={value} onChange={onChange} invalid={!!error} ariaLabel={title} />
      {error && (
        <p className="text-xs text-red-700">
          {error.line !== undefined && `Line ${error.line}, col ${error.column}: `}
          {error.message}
        </p>
      )}
    </div>
  )
}

const ROW_STYLE = {
  added: 'bg-green-50 text-green-900',
  removed: 'bg-red-50 text-red-900',
  unchanged: 'text-zinc-700',
} as const

const ROW_PREFIX = { added: '+', removed: '−', unchanged: ' ' } as const

function DiffTable({ rows }: { rows: ReturnType<typeof computeDiff>['rows'] }) {
  if (rows.length === 0) {
    return <p className="text-sm text-zinc-500">Both sides are empty.</p>
  }
  return (
    <div className="overflow-auto rounded-md border border-zinc-200">
      <table className="w-full border-collapse font-mono text-[13px] leading-relaxed">
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className={ROW_STYLE[row.type]}>
              <td className="w-10 select-none px-2 text-right text-zinc-400">{row.leftLine ?? ''}</td>
              <td className="w-10 select-none px-2 text-right text-zinc-400">{row.rightLine ?? ''}</td>
              <td className={clsx('w-5 select-none text-center')}>{ROW_PREFIX[row.type]}</td>
              <td className="whitespace-pre pr-4">{row.text}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
