import clsx from 'clsx'

/**
 * The burin cut: one engraved groove that enters a block from the left edge
 * and tapers to a point, the stroke an engraving tool leaves. Drawn on a
 * 24-unit grid as a single outline, so it needs no mask.
 */
const MARK_PATH =
  'M0 10.5V6a6 6 0 0 1 6-6h12a6 6 0 0 1 6 6v12a6 6 0 0 1-6 6H6a6 6 0 0 1-6-6v-4.5h14l5-1.5-5-1.5Z'

export function Mark({ size = 18, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d={MARK_PATH} />
    </svg>
  )
}

/** Below this size the groove in the wordmark is too thin to survive, so it stays plain. */
const CUT_MIN_SIZE = 48

/**
 * Lowercase "etch" in Geist. At display sizes the mark's groove runs through
 * the letters, just under the crossbar of the e, and tapers off after the h.
 */
export function Wordmark({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <span
      className={clsx('font-mark font-semibold tracking-[-0.02em] text-ink', size >= CUT_MIN_SIZE && 'wordmark-cut', className)}
      style={{ fontSize: size }}
    >
      etch
    </span>
  )
}
