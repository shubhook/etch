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

export const CloseIcon = (p: IconProps) => (
  <Stroke size={14} {...p}>
    <path d="m5 5 10 10M15 5 5 15" />
  </Stroke>
)

/**
 * Pixel-grid glyph. Reserved for the brand accent: export and history icons,
 * and canvas empty/loading states. Each string is a row; "#" is a filled cell.
 */
export function PixelIcon({ rows, size = 18, className }: { rows: string[]; size?: number; className?: string }) {
  const h = rows.length
  const w = rows[0]?.length ?? 0
  const cells: ReactNode[] = []
  rows.forEach((row, y) =>
    [...row].forEach((c, x) => {
      if (c === '#') cells.push(<rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} />)
    }),
  )
  return (
    <svg
      width={size}
      height={(size * h) / w}
      viewBox={`0 0 ${w} ${h}`}
      fill="currentColor"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={className}
    >
      {cells}
    </svg>
  )
}

export const PIXEL_EXPORT = [
  '....#....',
  '....#....',
  '....#....',
  '..#.#.#..',
  '...###...',
  '....#....',
  '#.......#',
  '#.......#',
  '#########',
]

export const PIXEL_HISTORY = [
  '..#####..',
  '.#.....#.',
  '#...#...#',
  '#...#...#',
  '#...###.#',
  '#.......#',
  '#.......#',
  '.#.....#.',
  '..#####..',
]

export const PIXEL_LOADING = ['#.#.#', '.....', '#.#.#']
