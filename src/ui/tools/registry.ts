// The ordered tool list. Adding a tool means adding one entry here; the tools
// page, history and permalinks all read from this array.

import type { ComponentType } from 'react'
import type { ToolId, ToolStateMap } from '../../core/types.ts'
import { BadgeIcon, CodeIcon, DiffIcon, ImageIcon } from '../components/icons.tsx'
import { BadgeGen } from './BadgeGen.tsx'
import { BadgePreview, CodePreview, DiffPreview, ShotPreview } from './previews.tsx'
import { Screenshot } from './Screenshot.tsx'
import { CodeToImage, LANG_NAMES } from './CodeToImage.tsx'
import { DiffJson } from './DiffJson.tsx'
import type { ToolProps } from './types.ts'

export type ToolDef = {
  [K in ToolId]: {
    id: K
    name: string
    /** One line for the tools page card. */
    description: string
    /** Bento card size: lg is 2×2, wide is 2×1, sm is 1×1. */
    size: 'lg' | 'wide' | 'sm'
    Preview: ComponentType<{ state: ToolStateMap[K] }>
    Icon: ComponentType<{ size?: number }>
    View: ComponentType<ToolProps<K>>
    /** One-line summary of a saved state, for the history list. */
    describe: (state: ToolStateMap[K]) => string
  }
}[ToolId]

export const TOOLS: ToolDef[] = [
  {
    id: 'code',
    name: 'Code to image',
    description: 'Turn a snippet into a PNG you can post or paste.',
    size: 'lg',
    Preview: CodePreview,
    Icon: CodeIcon,
    View: CodeToImage,
    describe: (s) => `${LANG_NAMES[s.lang]}, ${s.code.split('\n').length} lines`,
  },
  {
    id: 'diff',
    name: 'Diff',
    description: 'Compare two texts or JSON documents line by line.',
    size: 'wide',
    Preview: DiffPreview,
    Icon: DiffIcon,
    View: DiffJson,
    describe: (s) => `${s.mode}, ${s.left.length + s.right.length} chars`,
  },
  {
    id: 'badge',
    name: 'Badge',
    description: 'Make a shields-style SVG badge.',
    size: 'sm',
    Preview: BadgePreview,
    Icon: BadgeIcon,
    View: BadgeGen,
    describe: (s) => [s.label, s.message].filter(Boolean).join(' · ') || s.style,
  },
  {
    id: 'shot',
    name: 'Screenshot',
    description: 'Frame screenshots for posts.',
    size: 'sm',
    Preview: ShotPreview,
    Icon: ImageIcon,
    View: Screenshot,
    describe: (s) => `${{ none: 'No frame', mac: 'macOS window', browser: 'Browser' }[s.chrome]}, ${s.aspect === 'auto' ? 'fit' : s.aspect}`,
  },
]

export function getTool<T extends ToolId>(id: T): Extract<ToolDef, { id: T }> {
  return TOOLS.find((t) => t.id === id) as Extract<ToolDef, { id: T }>
}
