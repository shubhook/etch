// Bento card art for the flagship tools: a live preview of each tool's current
// state and an icon, both animated. They have no frame of their own and sit
// straight on the card's glass. Motion runs on the card's "rest" / "hover"
// variants, which the card passes down, plus one slow idle float.

import clsx from 'clsx'
import { motion, type Variants } from 'motion/react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { buildBadgeSvg } from '../../core/badge.ts'
import { computeDiff } from '../../core/diff.ts'
import { highlightToHtml, themeColors } from '../../core/highlight.ts'
import { codeBackgroundCss, type BadgeState, type CodeState, type DiffState, type ShotState, type ToolId, type ToolStateMap } from '../../core/types.ts'
import { EASE_IN_OUT, MOVE } from '../motion.ts'

const CODE_LINES = 9
const DIFF_ROWS = 7
const HOVER = { duration: 0.5, ease: EASE_IN_OUT }
/** A slow up-and-down drift so the cards feel alive at rest. */
const FLOAT = { y: [0, -5, 0], transition: { duration: 6, ease: EASE_IN_OUT, repeat: Infinity } }

/** The card's own background color, blurred into a soft light behind the art. */
function Glow({ background, className }: { background: string; className: string }) {
  return (
    <motion.div
      aria-hidden="true"
      className={clsx('absolute rounded-full blur-[48px]', className)}
      style={{ background: codeBackgroundCss(background) }}
      variants={{ rest: { opacity: 0.45, scale: 1 }, hover: { opacity: 0.7, scale: 1.08 } }}
      transition={HOVER}
    />
  )
}

function CodeArt({ state }: { state: CodeState }) {
  const [out, setOut] = useState<{ html: string; bg: string; fg: string } | null>(null)
  const code = state.code.split('\n').slice(0, CODE_LINES).join('\n') || ' '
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
    <div className="absolute inset-0 [perspective:1200px]">
      <Glow background={state.background} className="top-[26%] left-[10%] h-[42%] w-[80%]" />
      <motion.div className="absolute inset-x-[8%] top-[22%]" animate={FLOAT}>
        <motion.div
          className="relative w-full origin-center overflow-hidden rounded-[12px] shadow-[0_24px_48px_-20px_rgb(0_0_0/0.6)]"
          style={{ background: out?.bg, color: out?.fg }}
          variants={{ rest: { rotate: -4, rotateX: 8, scale: 0.98 }, hover: { rotate: -1, rotateX: 0, scale: 1 } }}
          transition={HOVER}
        >
          {state.windowChrome && (
            <div className="flex h-7 items-center gap-1.5 px-4">
              <span className="size-2.5 rounded-full bg-[#ff5f57]" />
              <span className="size-2.5 rounded-full bg-[#febc2e]" />
              <span className="size-2.5 rounded-full bg-[#28c840]" />
            </div>
          )}
          <div
            className={clsx('code-preview overflow-hidden px-4 pb-4 text-[14px] [&_pre]:whitespace-pre', !state.windowChrome && 'pt-4')}
            dangerouslySetInnerHTML={{ __html: out?.html ?? '' }}
          />
          {/* A band of light sweeps across the window on hover. */}
          <motion.span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 w-1/3 bg-[linear-gradient(100deg,transparent,rgb(255_255_255/0.12),transparent)]"
            variants={{ rest: { x: '-120%' }, hover: { x: '360%' } }}
            transition={{ duration: 0.9, ease: EASE_IN_OUT }}
          />
        </motion.div>
      </motion.div>
    </div>
  )
}

function DiffArt({ state }: { state: DiffState }) {
  const rows = useMemo(() => computeDiff(state.left, state.right, state.mode).rows, [state])
  // Show the first change with a little context, not just the top of the file.
  const first = Math.max(0, rows.findIndex((r) => r.type !== 'unchanged') - 2)
  const shown = rows.slice(first, first + DIFF_ROWS)
  return (
    <motion.div className="absolute inset-x-5 top-14 font-mono text-[12px] leading-[22px]" animate={FLOAT}>
      {shown.map((row, i) => {
        const changed = row.type !== 'unchanged'
        return (
          <motion.div
            key={i}
            className={clsx(
              'truncate rounded-[6px] px-2 whitespace-pre',
              row.type === 'added' && 'bg-add-bg text-add-ink',
              row.type === 'removed' && 'bg-del-bg text-del-ink',
              !changed && 'text-ink/80',
            )}
            // Hover pulls the change forward and lets the context fall back.
            variants={{ rest: { opacity: 1, x: 0 }, hover: changed ? { opacity: 1, x: 6 } : { opacity: 0.35, x: 0 } }}
            transition={{ ...MOVE, delay: i * 0.03 }}
          >
            {row.type === 'added' ? '+ ' : row.type === 'removed' ? '− ' : '  '}
            {row.text}
          </motion.div>
        )
      })}
    </motion.div>
  )
}

function BadgeArt({ state }: { state: BadgeState }) {
  const styles = useMemo(() => {
    const others = (['flat', 'flat-square', 'plastic'] as const).filter((s) => s !== state.style)
    return [others[0], others[1], state.style].map((style) => buildBadgeSvg({ ...state, style }))
  }, [state])
  // The current style in the middle, the other two above and below it, faded.
  // Hover spreads them apart and brings them up.
  const stack: Variants[] = [
    { rest: { y: -40, scale: 0.86, opacity: 0.3 }, hover: { y: -52, scale: 0.9, opacity: 0.6 } },
    { rest: { y: 40, scale: 0.86, opacity: 0.3 }, hover: { y: 52, scale: 0.9, opacity: 0.6 } },
    { rest: { scale: 1 }, hover: { scale: 1.06 } },
  ]
  return (
    <motion.div className="absolute inset-x-0 top-[38%] flex justify-center" animate={FLOAT}>
      <div className="relative">
        {styles.map((svg, i) => (
          <motion.div
            key={i}
            className={clsx('flex justify-center leading-none [&_svg]:h-8 [&_svg]:w-auto', i < 2 && 'absolute inset-0')}
            variants={stack[i]}
            transition={HOVER}
            // buildBadgeSvg escapes all user text, so injecting it is safe.
            dangerouslySetInnerHTML={{ __html: svg }}
          />
        ))}
      </div>
    </motion.div>
  )
}

function ShotArt({ state }: { state: ShotState }) {
  return (
    <div className="absolute inset-0 [perspective:900px]">
      <Glow background={state.background} className="top-[20%] left-[14%] h-[44%] w-[72%]" />
      <motion.div className="absolute inset-x-[14%] top-[22%]" animate={FLOAT}>
        <motion.div
          className="overflow-hidden rounded-[8px] bg-white shadow-[0_20px_40px_-16px_rgb(0_0_0/0.55)]"
          // Starts tilted, like the tool's tilt presets, and lies flat on hover.
          variants={{ rest: { rotateY: -18, rotateX: 8 }, hover: { rotateY: 0, rotateX: 0 } }}
          transition={HOVER}
        >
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
            <span className="mt-1 h-10 w-full rounded-[4px] bg-[#ececea]" />
          </div>
        </motion.div>
      </motion.div>
    </div>
  )
}

const ART: Partial<{ [K in ToolId]: (p: { state: ToolStateMap[K] }) => ReactNode }> = {
  code: CodeArt,
  diff: DiffArt,
  badge: BadgeArt,
  shot: ShotArt,
}

export function BentoArt({ id, state }: { id: ToolId; state: unknown }) {
  const Art = ART[id] as ((p: { state: unknown }) => ReactNode) | undefined
  return Art ? <Art state={state} /> : null
}

// ---- icons ----

/** 20px line icons whose parts move on the card's hover. */
function IconSvg({ children }: { children: ReactNode }) {
  return (
    <svg width={20} height={20} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  )
}

const ICONS: Partial<Record<ToolId, ReactNode>> = {
  code: (
    <IconSvg>
      <motion.path d="M7 6 3 10l4 4" variants={{ rest: { x: 0 }, hover: { x: -1.5 } }} transition={MOVE} />
      <motion.path d="m13 6 4 4-4 4" variants={{ rest: { x: 0 }, hover: { x: 1.5 } }} transition={MOVE} />
      <motion.path d="m11.25 4.5-2.5 11" variants={{ rest: { rotate: 0 }, hover: { rotate: 12 } }} transition={MOVE} style={{ originX: '50%', originY: '50%' }} />
    </IconSvg>
  ),
  diff: (
    <IconSvg>
      {/* The added and removed lines trade places. */}
      <motion.g variants={{ rest: { y: 0 }, hover: { y: 7 } }} transition={MOVE}>
        <path d="M3.5 6.5h4M5.5 4.5v4M10 6.5h6.5" />
      </motion.g>
      <motion.g variants={{ rest: { y: 0 }, hover: { y: -7 } }} transition={MOVE}>
        <path d="M3.5 13.5h4M10 13.5h6.5" />
      </motion.g>
    </IconSvg>
  ),
  badge: (
    <IconSvg>
      <rect x="2" y="6.25" width="16" height="7.5" rx="2" />
      <motion.path d="M8.5 6.25v7.5" variants={{ rest: { x: 0 }, hover: { x: 3 } }} transition={MOVE} />
    </IconSvg>
  ),
  shot: (
    <IconSvg>
      <rect x="2.75" y="3.75" width="14.5" height="12.5" rx="2.5" />
      <motion.circle cx="7.25" cy="8.25" r="1.25" variants={{ rest: { y: 0 }, hover: { y: -1.5 } }} transition={MOVE} />
      <path d="m3.5 14.5 4.25-4 3 2.75 2.5-2.25 3.75 3.5" />
    </IconSvg>
  ),
}

export function BentoIcon({ id, fallback }: { id: ToolId; fallback: ReactNode }) {
  return <>{ICONS[id] ?? fallback}</>
}
