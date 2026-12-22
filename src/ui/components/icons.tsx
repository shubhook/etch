import type { SVGProps } from 'react'
import { GLYPHS, type GlyphName } from './glyphs.ts'

export type IconProps = Omit<SVGProps<SVGSVGElement>, 'name'> & { size?: number }

/** One icon family for the whole app: Phosphor, regular weight. */
export function Icon({ name, size = 16, ...rest }: IconProps & { name: GlyphName }) {
  return (
    <svg width={size} height={size} viewBox="0 0 256 256" fill="currentColor" aria-hidden="true" {...rest}>
      <path d={GLYPHS[name]} />
    </svg>
  )
}

export const ArrowUpRightIcon = (p: IconProps) => <Icon name="arrow-up-right" {...p} />
export const CheckIcon = (p: IconProps) => <Icon name="check" {...p} />
export const ChevronIcon = (p: IconProps) => <Icon name="caret-down" size={12} {...p} />
export const CloseIcon = (p: IconProps) => <Icon name="x" {...p} />
export const FitIcon = (p: IconProps) => <Icon name="corners-out" {...p} />
export const MinusIcon = (p: IconProps) => <Icon name="minus" {...p} />
export const PlusIcon = (p: IconProps) => <Icon name="plus" {...p} />
export const SearchIcon = (p: IconProps) => <Icon name="magnifying-glass" {...p} />
/** The window with a column on its right: the settings panel. */
export const PanelIcon = (p: IconProps) => <Icon name="sidebar-simple" transform="scale(-1 1)" {...p} />
export const SwapIcon = (p: IconProps) => <Icon name="swap" {...p} />
export const TrashIcon = (p: IconProps) => <Icon name="trash" {...p} />
