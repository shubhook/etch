import { motion } from 'motion/react'
import { MOVE } from '../motion.ts'
import type { ReactNode, SVGProps } from 'react'

type IconProps = SVGProps<SVGSVGElement> & { size?: number }

function Stroke({ size = 20, children, ...rest }: IconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="square"
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  )
}

export const CodeIcon = (p: IconProps) => (
  <Stroke {...p}>
    <rect x="2.75" y="3.75" width="14.5" height="12.5" />
    <path d="m8 8-2.25 2L8 12M12 8l2.25 2L12 12" />
  </Stroke>
)

export const DiffIcon = (p: IconProps) => (
  <Stroke {...p}>
    <path d="M10 2.75v14.5" />
    <path d="M3.5 7h4M5.5 5v4M12.5 13h4" />
  </Stroke>
)

export const BadgeIcon = (p: IconProps) => (
  <Stroke {...p}>
    <rect x="1.75" y="6.25" width="16.5" height="7.5" />
    <path d="M8.5 6.25v7.5" />
  </Stroke>
)

export const LinkIcon = (p: IconProps) => (
  <Stroke {...p}>
    <path d="M8.5 11.5 11.5 8.5" />
    <path d="M9.5 5.5 11 4a3 3 0 0 1 4.25 4.25L13.75 9.75M10.5 14.5 9 16a3 3 0 0 1-4.25-4.25L6.25 10.25" />
  </Stroke>
)

export const SunIcon = (p: IconProps) => (
  <Stroke {...p}>
    <circle cx="10" cy="10" r="3.25" />
    <path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.3 4.3l1.4 1.4M14.3 14.3l1.4 1.4M4.3 15.7l1.4-1.4M14.3 5.7l1.4-1.4" />
  </Stroke>
)

export const MoonIcon = (p: IconProps) => (
  <Stroke {...p}>
    <path d="M16.5 12.2A7 7 0 0 1 7.8 3.5a7 7 0 1 0 8.7 8.7Z" />
  </Stroke>
)

/** Settings: two slider tracks with their knobs. */
export const SettingsIcon = (p: IconProps) => (
  <Stroke size={18} {...p}>
    <path d="M3 6.5h6.5M14.5 6.5H17M3 13.5h2.5M10.5 13.5H17" />
    <circle cx="12" cy="6.5" r="2.25" />
    <circle cx="8" cy="13.5" r="2.25" />
  </Stroke>
)

export const ChevronIcon = (p: IconProps) => (
  <Stroke size={14} {...p}>
    <path d="m7 5 5 5-5 5" />
  </Stroke>
)

export const PlusIcon = (p: IconProps) => (
  <Stroke size={16} {...p}>
    <path d="M10 4v12M4 10h12" />
  </Stroke>
)

export const MinusIcon = (p: IconProps) => (
  <Stroke size={16} {...p}>
    <path d="M4 10h12" />
  </Stroke>
)

export const FitIcon = (p: IconProps) => (
  <Stroke size={16} {...p}>
    <path d="M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4" />
  </Stroke>
)

export const SwapIcon = (p: IconProps) => (
  <Stroke size={16} {...p}>
    <path d="M3 7h13l-3-3M17 13H4l3 3" />
  </Stroke>
)

export const CheckIcon = (p: IconProps) => (
  <Stroke size={16} {...p}>
    <path d="m4.5 10.5 3.5 3.5 7.5-8" />
  </Stroke>
)

export const SearchIcon = (p: IconProps) => (
  <Stroke size={18} {...p}>
    <circle cx="8.75" cy="8.75" r="5.25" />
    <path d="m12.75 12.75 4 4" />
  </Stroke>
)

export const CloseIcon = (p: IconProps) => (
  <Stroke size={14} {...p}>
    <path d="m5 5 10 10M15 5 5 15" />
  </Stroke>
)

/** A globe: a web page. */
export const GlobeIcon = (p: IconProps) => (
  <Stroke {...p}>
    <circle cx="10" cy="10" r="7.25" />
    <path d="M2.75 10h14.5M10 2.75c2 2.2 3 4.6 3 7.25s-1 5.05-3 7.25c-2-2.2-3-4.6-3-7.25s1-5.05 3-7.25Z" />
  </Stroke>
)

/** Video: a frame with a play triangle. */
export const VideoIcon = (p: IconProps) => (
  <Stroke {...p}>
    <rect x="2.75" y="4.25" width="14.5" height="11.5" rx="2.5" />
    <path d="M8.5 7.75v4.5l3.75-2.25Z" />
  </Stroke>
)

/** More: three dots, for an overflow menu. */
export const MoreIcon = (p: IconProps) => (
  <Stroke size={18} strokeWidth={2} strokeLinecap="round" {...p}>
    <path d="M5 10h.01M10 10h.01M15 10h.01" />
  </Stroke>
)

/** Sidebar toggle: a window with the panel drawn on the given side. */
export const SidebarIcon = ({ side, ...p }: IconProps & { side: 'left' | 'right' }) => (
  <Stroke size={18} {...p}>
    <rect x="2.75" y="3.75" width="14.5" height="12.5" rx="2.5" />
    <path d={side === 'left' ? 'M7.25 3.75v12.5' : 'M12.75 3.75v12.5'} />
  </Stroke>
)

// Section icons.
export const AspectIcon = (p: IconProps) => (
  <Stroke size={18} {...p}>
    <rect x="2.75" y="5.75" width="14.5" height="8.5" rx="1.5" />
    <path d="M5.75 8.75v2.5h2.5M14.25 11.25v-2.5h-2.5" />
  </Stroke>
)

export const ThemeIcon = (p: IconProps) => (
  <Stroke size={18} {...p}>
    <path d="m7.5 6.5-3.75 3.5 3.75 3.5M12.5 6.5l3.75 3.5-3.75 3.5" />
  </Stroke>
)

export const FillIcon = (p: IconProps) => (
  <Stroke size={18} {...p}>
    <rect x="3.25" y="3.25" width="13.5" height="13.5" rx="2.5" />
    <rect x="6.25" y="6.25" width="7.5" height="7.5" rx="1" fill="currentColor" stroke="none" />
  </Stroke>
)

export const GradientIcon = (p: IconProps) => (
  <Stroke size={18} {...p}>
    <rect x="3.25" y="3.25" width="13.5" height="13.5" rx="2.5" />
    <path d="M3.5 13.5 13.5 3.5M7 16.5l9.5-9.5" />
  </Stroke>
)

export const ShapeIcon = (p: IconProps) => (
  <Stroke size={18} {...p}>
    <rect x="1.75" y="6.25" width="16.5" height="7.5" rx="2" />
    <path d="M8.5 6.25v7.5" />
  </Stroke>
)

export const DropIcon = (p: IconProps) => (
  <Stroke size={18} {...p}>
    <path d="M10 2.75s5 5.25 5 8.75a5 5 0 0 1-10 0c0-3.5 5-8.75 5-8.75Z" />
  </Stroke>
)

export const ImageIcon = (p: IconProps) => (
  <Stroke size={18} {...p}>
    <rect x="2.75" y="3.75" width="14.5" height="12.5" rx="2" />
    <circle cx="7.25" cy="8" r="1.25" />
    <path d="m3.5 14.5 4.25-4 3 2.75 2.5-2.25 3.75 3.5" />
  </Stroke>
)

export const WindowIcon = (p: IconProps) => (
  <Stroke size={18} {...p}>
    <rect x="2.75" y="3.75" width="14.5" height="12.5" rx="2" />
    <path d="M2.75 7.75h14.5" />
  </Stroke>
)

export const TiltIcon = (p: IconProps) => (
  <Stroke size={18} {...p}>
    <path d="M5.5 4.25 16 6v8L5.5 15.75Z" />
  </Stroke>
)

/**
 * Trash can whose lid tips open when its motion parent is hovered or focused
 * (variants "rest" / "hover"), so delete buttons hint at what they do.
 */
export function TrashIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" overflow="visible">
      <motion.g
        variants={{ rest: { rotate: 0, y: 0 }, hover: { rotate: -18, y: -1.5 } }}
        transition={MOVE}
        style={{ originX: '3px', originY: '6px' }}
      >
        <path d="M3.5 6h13" />
        <path d="M8 6V4.25h4V6" />
      </motion.g>
      <path d="M5 6.5 5.75 16a1 1 0 0 0 1 .9h6.5a1 1 0 0 0 1-.9L15 6.5" />
      <path d="M8.5 9.5v4.5M11.5 9.5v4.5" />
    </svg>
  )
}

export const ArrowLeftIcon = (p: IconProps) => (
  <Stroke size={18} {...p}>
    <path d="M16 10H4.5M9 5.5 4.5 10 9 14.5" />
  </Stroke>
)


/** Opens something: an arrow pointing up and to the right. */
export const ArrowUpRightIcon = (p: IconProps) => (
  <Stroke size={16} {...p}>
    <path d="M6 14 14 6M7.5 6H14v6.5" />
  </Stroke>
)
