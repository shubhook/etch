// Shared types for every tool. Framework-free so a CLI can import them unchanged.

export const TOOL_IDS = ['code', 'diff', 'badge'] as const
export type ToolId = (typeof TOOL_IDS)[number]

export function isToolId(value: unknown): value is ToolId {
  return typeof value === 'string' && (TOOL_IDS as readonly string[]).includes(value)
}

// ---- code-to-image ----

export const CODE_LANGS = [
  'typescript',
  'javascript',
  'tsx',
  'jsx',
  'python',
  'json',
  'html',
  'css',
  'bash',
  'go',
  'rust',
  'sql',
  'yaml',
  'markdown',
] as const
export type CodeLang = (typeof CODE_LANGS)[number]

export const CODE_THEMES = ['nord', 'dracula', 'github-dark', 'github-light'] as const
export type CodeTheme = (typeof CODE_THEMES)[number]

export interface CodeState {
  schemaVersion: 1
  code: string
  lang: CodeLang
  theme: CodeTheme
  /** Draw the macOS-style title bar with three dots above the code. */
  windowChrome: boolean
  /** Window title shown in the chrome bar. Empty string hides it. */
  title: string
  /** Padding around the code card, in CSS pixels. */
  padding: number
  /** Backdrop color behind the card. */
  background: string
  showLineNumbers: boolean
}

// ---- diff ----

export type DiffMode = 'text' | 'json'

export interface DiffState {
  schemaVersion: 1
  left: string
  right: string
  mode: DiffMode
}

// ---- badge ----

export const BADGE_STYLES = ['flat', 'flat-square', 'plastic'] as const
export type BadgeStyle = (typeof BADGE_STYLES)[number]

export interface BadgeState {
  schemaVersion: 1
  label: string
  message: string
  /** Preset name (e.g. "brightgreen") or any CSS color / bare hex. */
  color: string
  labelColor: string
  style: BadgeStyle
}

// ---- shared ----

export interface ToolStateMap {
  code: CodeState
  diff: DiffState
  badge: BadgeState
}

export type AnyToolState = ToolStateMap[ToolId]

/** What a permalink carries: the active tool and its state. */
export type Permalink = {
  [K in ToolId]: { tool: K; state: ToolStateMap[K] }
}[ToolId]

export interface HistoryItem<T extends ToolId = ToolId> {
  id: string
  tool: T
  label: string
  createdAt: number
  state: ToolStateMap[T]
}
