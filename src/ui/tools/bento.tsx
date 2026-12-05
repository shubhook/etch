// Bento card art for the flagship tools: an animated live preview of each
// tool's current state. They have no frame of their own and sit
// straight on the card's glass. They hold still until the card is hovered;
// all motion runs on the card's "rest" / "hover" variants.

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
      <motion.div className="absolute inset-x-[8%] top-[22%]">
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
            // Sweeps once on the way in; jumps back unseen on the way out.
            variants={{ rest: { x: '-120%', transition: { duration: 0 } }, hover: { x: '360%', transition: { duration: 0.9, ease: EASE_IN_OUT } } }}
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
    <motion.div className="absolute inset-x-5 top-14 font-mono text-[12px] leading-[22px]">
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
    <motion.div className="absolute inset-x-0 top-[38%] flex justify-center">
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

/** Corner crop marks around the framed shot, drawn on hover. */
const CROP_MARKS = ['M2 12V2h10', 'M188 2h10v10', 'M198 118v10h-10', 'M12 128H2v-10']

function ShotArt({ state }: { state: ShotState }) {
  const bg = codeBackgroundCss(state.background)
  return (
    <div className="absolute inset-0 [perspective:900px]">
      <Glow background={state.background} className="top-[18%] left-[12%] h-[48%] w-[76%]" />
      <motion.div
        className="absolute inset-x-[10%] top-[16%]"
        // Starts tilted, like the tool's tilt presets, and lies flat on hover.
        variants={{ rest: { rotateY: -16, rotateX: 8 }, hover: { rotateY: 0, rotateX: 0 } }}
        transition={HOVER}
      >
        {/* The exported image: the backdrop with the window on it. */}
        <div className="relative rounded-[10px] p-3 shadow-[0_20px_40px_-18px_rgb(0_0_0/0.6)]" style={{ background: bg }}>
          <div className="overflow-hidden rounded-[6px] bg-white text-[#1f2328] shadow-[0_8px_20px_-10px_rgb(0_0_0/0.45)]">
            {state.chrome !== 'none' && (
              <div className="relative flex h-4 items-center gap-[3px] bg-[#f3f3f2] px-1.5">
                <span className="size-[5px] rounded-full bg-[#ff5f57]" />
                <span className="size-[5px] rounded-full bg-[#febc2e]" />
                <span className="size-[5px] rounded-full bg-[#28c840]" />
                {state.chrome === 'browser' && (
                  <span className="absolute inset-x-8 truncate rounded-[3px] bg-white px-1 text-center text-[6px] leading-[10px] text-[#8a8a86]">
                    {state.url || 'example.com'}
                  </span>
                )}
              </div>
            )}
            {/* A post: author, two lines of text and an image. */}
            <div className="flex flex-col gap-1 p-2">
              <div className="flex items-center gap-1">
                <span className="size-3 rounded-full" style={{ background: bg }} />
                <span className="h-1.5 w-10 rounded-full bg-[#d9d9d5]" />
                <span className="h-1.5 w-6 rounded-full bg-[#ececea]" />
              </div>
              <span className="h-1.5 w-full rounded-full bg-[#ececea]" />
              <span className="h-1.5 w-4/5 rounded-full bg-[#ececea]" />
              <span className="mt-0.5 block h-9 w-full rounded-[4px] opacity-85" style={{ background: bg }} />
            </div>
          </div>
          <svg aria-hidden="true" viewBox="0 0 200 130" preserveAspectRatio="none" className="pointer-events-none absolute -inset-2 size-[calc(100%+16px)] overflow-visible text-ink">
            {CROP_MARKS.map((d, i) => (
              <motion.path
                key={i}
                d={d}
                fill="none"
                stroke="currentColor"
                strokeWidth={1.5}
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
                variants={{ rest: { pathLength: 0, opacity: 0 }, hover: { pathLength: 1, opacity: 0.6 } }}
                transition={{ ...HOVER, delay: 0.15 + i * 0.05 }}
              />
            ))}
          </svg>
        </div>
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
