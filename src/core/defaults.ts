import type { BadgeState, CodeState, DiffState, ShotState, ToolId, ToolStateMap } from './types.ts'

export const DEFAULT_CODE: CodeState = {
  schemaVersion: 1,
  name: '',
  code: `export function debounce<T extends (...args: never[]) => void>(fn: T, ms = 200) {
  let timer: ReturnType<typeof setTimeout> | undefined
  return (...args: Parameters<T>) => {
    clearTimeout(timer)
    timer = setTimeout(() => fn(...args), ms)
  }
}`,
  lang: 'typescript',
  theme: 'nord',
  windowChrome: true,
  title: 'debounce.ts',
  padding: 48,
  background: '#d8dee9',
  showLineNumbers: false,
  aspect: 'auto',
  shadowBlur: 48,
  shadowOpacity: 45,
  shadowOffset: 20,
  cardRadius: 12,
  cardPadding: 20,
  fontSize: 14,
  lineHeight: 1.6,
  scale: 2,
}

export const DEFAULT_DIFF: DiffState = {
  schemaVersion: 1,
  name: '',
  left: `{
  "name": "etch",
  "version": "0.1.0",
  "private": true,
  "tools": ["code", "diff"]
}`,
  right: `{
  "name": "etch",
  "version": "0.2.0",
  "private": true,
  "tools": ["code", "diff", "badge"],
  "license": "MIT"
}`,
  mode: 'json',
}

export const DEFAULT_BADGE: BadgeState = {
  schemaVersion: 1,
  name: '',
  label: 'build',
  message: 'passing',
  color: 'brightgreen',
  labelColor: '#555',
  style: 'flat',
  fontSize: 11,
  padding: 5,
}

export const DEFAULT_SHOT: ShotState = {
  schemaVersion: 1,
  name: '',
  aspect: 'auto',
  background: 'gradient:dusk',
  padding: 64,
  chrome: 'browser',
  url: 'etch.app',
  cardRadius: 12,
  inset: 0,
  zoom: 100,
  tilt: 'flat',
  border: 'light',
  shadowBlur: 48,
  shadowOpacity: 35,
  shadowOffset: 20,
  scale: 2,
}

export const DEFAULTS: ToolStateMap = {
  code: DEFAULT_CODE,
  diff: DEFAULT_DIFF,
  badge: DEFAULT_BADGE,
  shot: DEFAULT_SHOT,
}

export function defaultState<T extends ToolId>(tool: T): ToolStateMap[T] {
  return structuredClone(DEFAULTS[tool])
}
