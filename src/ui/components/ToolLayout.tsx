import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { INSET, LEFT_PANEL_WIDTH, RIGHT_PANEL_WIDTH, useNarrow, useShell } from '../shell.ts'
import { ExportMenu, type ExportAction } from './ExportMenu.tsx'
import { ENTER, EXIT, MOVE, TAP, TAP_TRANSITION } from '../motion.ts'
import { ActivePill, IconButton } from './controls.tsx'
import { SidebarIcon } from './icons.tsx'
import { LeftRail, RAIL_WIDTH } from './LeftRail.tsx'
import { SettingsPanel, type PanelSection } from './SettingsPanel.tsx'

type Side = 'left' | 'right'

const SIDE_LABEL: Record<Side, string> = { left: 'Presets', right: 'Properties' }

/**
 * What each tool renders: the canvas, an optional canvas toolbar, settings
 * sections for each side, and export actions. A side with no sections mounts
 * no panel, and the canvas takes that width.
 *
 * Wide viewports show both panels at full height. Hiding the left panel turns
 * it into a narrow rail of section buttons (hover or click for a flyout) and
 * the canvas grows into the freed space. Hiding the right panel leaves a small
 * reopen pill in its slot and the canvas keeps its size. Narrow viewports show
 * one panel at a time, picked with tabs in the top bar, over a scrim.
 */
export function ToolLayout({
  toolId,
  canvas,
  toolbar,
  left,
  right,
  exports,
}: {
  toolId: string
  canvas: ReactNode
  toolbar?: ReactNode
  left: PanelSection[]
  right: PanelSection[]
  exports: ExportAction[]
}) {
  const { exportSlot, panelTabsSlot, titleSlot, toolName, docName, setDocName } = useShell()
  const narrow = useNarrow()
  const [openSide, setOpenSide] = useState<Side | null>(null)
  const [collapsed, setCollapsed] = useCollapsed()

  const hasLeft = left.length > 0
  const hasRight = right.length > 0
  const sides = [hasLeft && 'left', hasRight && 'right'].filter(Boolean) as Side[]

  const showLeft = hasLeft && (narrow ? openSide === 'left' : !collapsed.left)
  const showRight = hasRight && (narrow ? openSide === 'right' : !collapsed.right)

  // Left: the canvas grows into the space a collapsed panel frees, up to the rail.
  // Right: the canvas keeps its slot; the reopen pill sits in the empty slot.
  const canvasLeft =
    narrow || !hasLeft ? INSET : INSET + (collapsed.left ? RAIL_WIDTH : LEFT_PANEL_WIDTH) + INSET
  const canvasRight = narrow || !hasRight ? INSET : INSET + RIGHT_PANEL_WIDTH + INSET

  // Narrow: the header button closes the overlay. Wide: it collapses the panel.
  const hide = (side: Side) => (narrow ? setOpenSide(null) : setCollapsed({ ...collapsed, [side]: true }))
  const show = (side: Side) => setCollapsed({ ...collapsed, [side]: false })

  useEffect(() => {
    if (!narrow || !openSide) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpenSide(null)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [narrow, openSide])

  return (
    <>
      <motion.main
        aria-label="Canvas"
        className="absolute top-0 overflow-auto rounded-shell bg-canvas"
        style={{ right: canvasRight, bottom: INSET }}
        initial={false}
        animate={{ left: canvasLeft }}
        transition={MOVE}
      >
        {canvas}
      </motion.main>

      {/* Tool name pill in the top row. Wide: centered over the canvas column
          (shifted by the difference between the two panel widths). Narrow: next
          to the back button, truncating if space runs out. */}
      {titleSlot &&
        createPortal(
          <motion.h1
            className={clsx('m-0 flex h-13 min-w-0 items-center gap-1 rounded-pill border border-line bg-panel pr-2 text-[14px] font-medium shadow-panel', narrow ? 'pl-2' : 'pl-5')}
            initial={false}
            animate={{ x: narrow ? 0 : (canvasLeft - canvasRight) / 2 }}
            transition={MOVE}
          >
            {/* Below 960px there's only room for the document name. */}
            {!narrow && (
              <>
                <span className="shrink-0 text-mute">{toolName}</span>
                <span className="shrink-0 text-mute/60" aria-hidden="true">
                  /
                </span>
              </>
            )}
            <DocNameInput value={docName} onChange={setDocName} />
          </motion.h1>,
          titleSlot,
        )}

      {toolbar && (
        <motion.div
          className="pointer-events-none absolute flex justify-center"
          style={{ right: canvasRight, bottom: INSET + 12 }}
          initial={false}
          animate={{ left: canvasLeft }}
          transition={MOVE}
        >
          <div className="pointer-events-auto">{toolbar}</div>
        </motion.div>
      )}

      <AnimatePresence>
        {narrow && openSide && (
          <motion.div
            key="scrim"
            className="absolute inset-0 z-10 bg-scrim"
            aria-hidden="true"
            onClick={() => setOpenSide(null)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: ENTER }}
            exit={{ opacity: 0, transition: EXIT }}
          />
        )}
      </AnimatePresence>

      {/* Wide: each panel in its own column. Narrow: the open one covers the canvas area edge to edge. */}
      <AnimatePresence initial={false}>
        {showLeft && (
          <PanelSlot key={`${toolId}-left`} side="left" narrow={narrow}>
            <SettingsPanel
              label={`${toolName} presets`}
              title={SIDE_LABEL.left}
              side="left"
              onCollapse={() => hide('left')}
              closeMode={narrow}
              sections={left}
            />
          </PanelSlot>
        )}
        {showRight && (
          <PanelSlot key={`${toolId}-right`} side="right" narrow={narrow}>
            <SettingsPanel
              label={`${toolName} properties`}
              title={SIDE_LABEL.right}
              side="right"
              onCollapse={() => hide('right')}
              closeMode={narrow}
              sections={right}
            />
          </PanelSlot>
        )}
      </AnimatePresence>

      {/* Reopen pills sit under the panels (z-10 < z-20), so a panel growing back covers its pill. */}
      <AnimatePresence initial={false}>
        {!narrow &&
          sides
            .filter((side) => side === 'right' && collapsed[side])
            .map((side) => (
              <motion.div
                key={`${toolId}-${side}-pill`}
                className="absolute top-0 z-10 flex h-11 items-center gap-1 rounded-float border border-line bg-panel py-1 pr-1 pl-4 shadow-panel"
                style={{ [side]: INSET, transformOrigin: `top ${side}` }}
                // Appears as the panel finishes shrinking into it.
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1, transition: { ...ENTER, delay: 0.08 } }}
                exit={{ opacity: 0, transition: { duration: 0 } }}
              >
                <span className="text-[14px] font-semibold">{SIDE_LABEL[side]}</span>
                <IconButton label={`Show ${SIDE_LABEL[side].toLowerCase()} panel`} onClick={() => show(side)}>
                  <SidebarIcon side={side} />
                </IconButton>
              </motion.div>
            ))}
      </AnimatePresence>

      <AnimatePresence initial={false}>
        {!narrow && hasLeft && collapsed.left && (
          <LeftRail
            key={`${toolId}-rail`}
            sections={left}
            label={`${toolName} presets`}
            inset={INSET}
            onExpand={() => show('left')}
          />
        )}
      </AnimatePresence>

      {narrow && sides.length > 0 && panelTabsSlot &&
        createPortal(
          <div role="group" aria-label="Settings panels" className="flex h-13 items-center gap-1 rounded-pill border border-line bg-panel p-2 shadow-panel">
            {sides.map((side) => (
              <motion.button
                whileTap={TAP}
                transition={TAP_TRANSITION}
                key={side}
                type="button"
                aria-pressed={openSide === side}
                onClick={() => setOpenSide((s) => (s === side ? null : side))}
                className={clsx(
                  'group relative h-9 rounded-control px-3 text-[13px] font-medium',
                  openSide !== side && 'hover:bg-sunken',
                )}
              >
                {openSide === side && <ActivePill group="narrow-panels" />}
                <span className={clsx('relative transition-colors duration-200 ease-in-out', openSide === side ? 'text-on-primary' : 'text-mute group-hover:text-ink')}>
                  {SIDE_LABEL[side]}
                </span>
              </motion.button>
            ))}
          </div>,
          panelTabsSlot,
        )}

      {exportSlot && createPortal(<ExportMenu actions={exports} />, exportSlot)}
    </>
  )
}

/**
 * Positions a panel on its side, full height from the top of the canvas to the
 * bottom inset, and animates it in and out.
 *   Wide: grows from / shrinks into its top corner, where the reopen pill sits.
 *   Narrow: full width (12px inset each side) over the scrim, sliding 8px in
 *   from its own edge.
 * Ease-out on the way in, a shorter ease-in on the way out.
 */
function PanelSlot({ side, narrow, children }: { side: Side; narrow: boolean; children: ReactNode }) {
  const hidden = narrow
    ? { opacity: 0, x: side === 'left' ? -8 : 8 }
    : { opacity: 0, scale: 0.96, x: side === 'left' ? -4 : 4, y: -4 }
  return (
    <motion.div
      className="absolute top-0 z-20 flex flex-col"
      style={{
        bottom: INSET,
        ...(narrow
          ? { left: INSET, right: INSET }
          : { [side]: INSET, width: side === 'left' ? LEFT_PANEL_WIDTH : RIGHT_PANEL_WIDTH }),
        transformOrigin: `top ${side}`,
        pointerEvents: 'none',
      }}
      initial={hidden}
      animate={{ opacity: 1, scale: 1, x: 0, y: 0, transition: ENTER }}
      exit={{ ...hidden, transition: EXIT }}
    >
      <div className="pointer-events-auto flex h-full min-h-0 flex-col">{children}</div>
    </motion.div>
  )
}

const COLLAPSED_KEY = 'etch-collapsed-panels'

/** Which wide-layout panels are collapsed. Remembered per browser; works without storage. */
function useCollapsed(): [Record<Side, boolean>, (next: Record<Side, boolean>) => void] {
  const [collapsed, setState] = useState<Record<Side, boolean>>(() => {
    try {
      const v = JSON.parse(localStorage.getItem(COLLAPSED_KEY) ?? '{}')
      return { left: v.left === true, right: v.right === true }
    } catch {
      return { left: false, right: false }
    }
  })
  const set = (next: Record<Side, boolean>) => {
    setState(next)
    try {
      localStorage.setItem(COLLAPSED_KEY, JSON.stringify(next))
    } catch {
      // Blocked storage: collapse still works for this session.
    }
  }
  return [collapsed, set]
}

/**
 * The document name in the title pill: plain text until you click it, then an
 * input that grows with its content. Enter keeps the edit, Escape reverts it.
 * The name becomes the export file name.
 */
function DocNameInput({ value, onChange }: { value: string; onChange: (name: string) => void }) {
  const before = useRef(value)
  return (
    // The hidden span sizes the grid cell, so the input is exactly as wide as its text.
    <span className="inline-grid min-w-0 max-w-[280px]">
      <span aria-hidden="true" className="invisible col-start-1 row-start-1 truncate px-2 whitespace-pre">
        {value || 'Untitled'}
      </span>
      <input
        aria-label={`Document name`}
        // size=1 drops the input's default ~20-character width; the span sizes it.
        size={1}
        value={value}
        placeholder="Untitled"
        maxLength={80}
        spellCheck={false}
        autoComplete="off"
        onFocus={(e) => {
          before.current = value
          e.currentTarget.select()
        }}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
          if (e.key === 'Escape') {
            onChange(before.current)
            e.currentTarget.blur()
          }
        }}
        onBlur={() => value !== value.trim() && onChange(value.trim())}
        className="col-start-1 row-start-1 h-9 w-full min-w-0 rounded-control bg-transparent px-2 text-ink outline-none placeholder:text-ink hover:bg-sunken focus:bg-sunken focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-accent"
      />
    </span>
  )
}
