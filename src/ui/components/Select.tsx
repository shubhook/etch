import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ENTER, EXIT, MOVE, TAP, TAP_TRANSITION } from '../motion.ts'
import { CheckIcon, ChevronIcon } from './icons.tsx'

const MENU_GAP = 4
const MENU_MAX_HEIGHT = 320

interface Placement {
  left: number
  width: number
  top?: number
  bottom?: number
  maxHeight: number
}

/**
 * Custom select: a field-styled trigger and a listbox in a floating menu.
 * Replaces the native <select> so the open list matches the app.
 *
 * Keyboard: Enter/Space/ArrowDown open; arrows, Home, End and typing a letter
 * move; Enter picks; Escape or Tab closes. Opening from the keyboard skips the
 * open animation.
 */
export function Select<T extends string>({
  id,
  value,
  options,
  labels,
  label,
  onChange,
}: {
  id?: string
  /** Accessible name when no <label> points at `id`. */
  label?: string
  value: T
  options: readonly T[]
  /** Display names, e.g. { typescript: 'TypeScript' }. Falls back to the value. */
  labels?: Partial<Record<T, string>>
  onChange: (value: T) => void
}) {
  const listId = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const [open, setOpen] = useState(false)
  const [animate, setAnimate] = useState(true)
  const [active, setActive] = useState(0)
  const [place, setPlace] = useState<Placement | null>(null)
  const typed = useRef({ text: '', at: 0 })

  const name = (o: T) => labels?.[o] ?? o
  const selectedIndex = Math.max(0, options.indexOf(value))

  function openMenu(byKeyboard: boolean) {
    setAnimate(!byKeyboard)
    setActive(selectedIndex)
    setOpen(true)
  }

  function close(focusTrigger = true) {
    setOpen(false)
    if (focusTrigger) trigger.current?.focus()
  }

  function pick(i: number) {
    onChange(options[i])
    close()
  }

  // Position under the trigger, or above it when there is no room below.
  useLayoutEffect(() => {
    if (!open || !trigger.current) return
    const update = () => {
      const r = trigger.current!.getBoundingClientRect()
      const below = window.innerHeight - r.bottom - MENU_GAP - 12
      const above = r.top - MENU_GAP - 12
      const flip = below < 200 && above > below
      setPlace({
        left: r.left,
        width: r.width,
        ...(flip ? { bottom: window.innerHeight - r.top + MENU_GAP } : { top: r.bottom + MENU_GAP }),
        maxHeight: Math.min(MENU_MAX_HEIGHT, flip ? above : below),
      })
    }
    update()
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)
    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
    }
  }, [open])

  // Outside click closes without stealing focus from what was clicked.
  useEffect(() => {
    if (!open) return
    const onPointer = (e: PointerEvent) => {
      const t = e.target as Node
      if (!trigger.current?.contains(t) && !list.current?.contains(t)) close(false)
    }
    document.addEventListener('pointerdown', onPointer)
    return () => document.removeEventListener('pointerdown', onPointer)
  }, [open])

  // Keep the active option in view.
  useEffect(() => {
    if (!open) return
    list.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [open, active, place])

  function typeahead(key: string) {
    const now = Date.now()
    typed.current = { text: (now - typed.current.at < 600 ? typed.current.text : '') + key.toLowerCase(), at: now }
    const i = options.findIndex((o) => name(o).toLowerCase().startsWith(typed.current.text))
    if (i >= 0) setActive(i)
  }

  function onTriggerKey(e: React.KeyboardEvent) {
    if (open) return onListKey(e)
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
      e.preventDefault()
      openMenu(true)
    }
  }

  function onListKey(e: React.KeyboardEvent) {
    const last = options.length - 1
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault()
        setActive((i) => Math.min(last, i + 1))
        break
      case 'ArrowUp':
        e.preventDefault()
        setActive((i) => Math.max(0, i - 1))
        break
      case 'Home':
        e.preventDefault()
        setActive(0)
        break
      case 'End':
        e.preventDefault()
        setActive(last)
        break
      case 'Enter':
      case ' ':
        e.preventDefault()
        pick(active)
        break
      case 'Escape':
        e.preventDefault()
        close()
        break
      case 'Tab':
        close(false)
        break
      default:
        if (e.key.length === 1 && /\S/.test(e.key)) typeahead(e.key)
    }
  }

  return (
    <>
      <motion.button
        whileTap={TAP}
        transition={TAP_TRANSITION}
        ref={trigger}
        id={id}
        type="button"
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        onClick={() => (open ? close() : openMenu(false))}
        onKeyDown={onTriggerKey}
        className={clsx(
          'flex h-control w-full items-center gap-1 justify-between rounded-control border bg-field px-2.5 text-left text-[13px] whitespace-nowrap focus-visible:outline-2',
          open ? 'border-mute' : 'border-line hover:border-line-strong',
        )}
      >
        <span className="min-w-0 truncate">{name(value)}</span>
        <motion.span className="flex shrink-0 text-mute" initial={false} animate={{ rotate: open ? 180 : 0 }} transition={MOVE}>
          <ChevronIcon />
        </motion.span>
      </motion.button>

      {createPortal(
        <AnimatePresence>
          {open && place && (
            <motion.ul
              ref={list}
              id={listId}
              role="listbox"
              aria-labelledby={id}
              aria-label={label}
              tabIndex={-1}
              onKeyDown={onListKey}
              // Grows out of the trigger: from its top edge when below, bottom edge when flipped above.
              initial={animate ? { opacity: 0, scale: 0.97 } : false}
              animate={{ opacity: 1, scale: 1, transition: ENTER }}
              exit={{ opacity: 0, scale: 0.97, transition: EXIT }}
              style={{
                position: 'fixed',
                left: place.left,
                minWidth: place.width,
                top: place.top,
                bottom: place.bottom,
                maxHeight: place.maxHeight,
                transformOrigin: place.top !== undefined ? 'top center' : 'bottom center',
              }}
              className="z-50 m-0 list-none overflow-y-auto rounded-float border border-line-strong bg-pop p-1 shadow-pop"
            >
              {options.map((o, i) => (
                <li
                  key={o}
                  id={`${listId}-${i}`}
                  data-index={i}
                  role="option"
                  aria-selected={o === value}
                  onPointerMove={() => setActive(i)}
                  onClick={() => pick(i)}
                  className={clsx(
                    'flex h-inner cursor-default items-center justify-between gap-2 rounded-inner px-2 text-[13px]',
                    i === active && 'bg-hover',
                    o === value ? 'text-ink' : 'text-mute',
                  )}
                >
                  <span className="truncate">{name(o)}</span>
                  {o === value && <CheckIcon className="shrink-0 text-ink" />}
                </li>
              ))}
            </motion.ul>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  )
}
