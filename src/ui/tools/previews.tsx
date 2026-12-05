// Small live previews of each tool's current output, for the bento cards.
// They render the tool's state as it is now, not a stock screenshot.

import clsx from 'clsx'
import { useEffect, useMemo, useState } from 'react'
import { buildBadgeSvg } from '../../core/badge.ts'
import { computeDiff } from '../../core/diff.ts'
import { highlightToHtml, themeColors } from '../../core/highlight.ts'
import { codeBackgroundCss, type BadgeState, type CodeState, type DiffState, type ShotState } from '../../core/types.ts'

const CODE_PREVIEW_LINES = 9
const DIFF_PREVIEW_ROWS = 7

export function CodePreview({ state }: { state: CodeState }) {
  const [out, setOut] = useState<{ html: string; bg: string; fg: string } | null>(null)
  const code = state.code.split('\n').slice(0, CODE_PREVIEW_LINES).join('\n') || ' '

  useEffect(() => {
    let cancelled = false
    Promise.all([highlightToHtml(code, state.lang, state.theme), themeColors(state.theme)]).then(([html, c]) => {
      if (!cancelled) setOut({ html, ...c })
    })
    return () => {
      cancelled = true
    }
  }, [code, state.lang, state.theme])

  return (
    <div className="flex size-full items-center justify-center p-6" style={{ background: state.background }}>
      <div
        className="w-full max-w-[420px] overflow-hidden rounded-[8px] shadow-frame"
        style={{ background: out?.bg, color: out?.fg }}
      >
        {state.windowChrome && (
          <div className="flex h-6 items-center gap-1 px-3">
            <span className="size-2 rounded-full bg-[#ff5f57]" />
            <span className="size-2 rounded-full bg-[#febc2e]" />
            <span className="size-2 rounded-full bg-[#28c840]" />
          </div>
        )}
        <div
          className={clsx('code-preview fade-right overflow-hidden px-3 pb-3', !state.windowChrome && 'pt-3')}
          dangerouslySetInnerHTML={{ __html: out?.html ?? '' }}
        />
      </div>
    </div>
  )
}

export function DiffPreview({ state }: { state: DiffState }) {
  const rows = useMemo(() => computeDiff(state.left, state.right, state.mode).rows, [state])
  // Show the first change with a little context, not just the top of the file.
  const first = Math.max(0, rows.findIndex((r) => r.type !== 'unchanged') - 2)
  const shown = rows.slice(first, first + DIFF_PREVIEW_ROWS)
  return (
    <div className="flex size-full items-start p-4">
      <div className="w-full overflow-hidden rounded-control border border-line bg-panel font-mono text-[11px] leading-[18px]">
        {shown.map((row, i) => (
          <div
            key={i}
            className={clsx(
              'truncate px-2 whitespace-pre',
              row.type === 'added' && 'bg-add-bg text-add-ink',
              row.type === 'removed' && 'bg-del-bg text-del-ink',
            )}
          >
            {row.type === 'added' ? '+ ' : row.type === 'removed' ? '− ' : '  '}
            {row.text}
          </div>
        ))}
      </div>
    </div>
  )
}

export function BadgePreview({ state }: { state: BadgeState }) {
  const svg = useMemo(() => buildBadgeSvg(state), [state])
  return (
    <div className="flex size-full items-center justify-center p-4">
      {/* buildBadgeSvg escapes all user text, so injecting it is safe. */}
      <div className="flex origin-center scale-[1.75] leading-none" dangerouslySetInnerHTML={{ __html: svg }} />
    </div>
  )
}

/** A stand-in page in the screenshot tool's current frame and backdrop. */
export function ShotPreview({ state }: { state: ShotState }) {
  return (
    <div className="flex size-full items-center justify-center p-4" style={{ background: codeBackgroundCss(state.background) }}>
      <div className="w-full max-w-[200px] overflow-hidden rounded-[8px] bg-white shadow-frame">
        {state.chrome !== 'none' && (
          <div className="flex h-4 items-center gap-1 bg-[#f3f3f2] px-2">
            <span className="size-1.5 rounded-full bg-[#ff5f57]" />
            <span className="size-1.5 rounded-full bg-[#febc2e]" />
            <span className="size-1.5 rounded-full bg-[#28c840]" />
          </div>
        )}
        <div className="flex flex-col gap-1 p-2">
          <span className="h-2 w-2/3 rounded-full bg-[#e4e4e1]" />
          <span className="h-2 w-full rounded-full bg-[#eeeeec]" />
          <span className="h-2 w-5/6 rounded-full bg-[#eeeeec]" />
          <span className="mt-1 h-8 w-full rounded-[4px] bg-[#ececea]" />
        </div>
      </div>
    </div>
  )
}
