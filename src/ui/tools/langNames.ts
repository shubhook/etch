import type { CodeLang } from '../../core/types.ts'

/** Display names for code languages. Its own module so the registry can use it without loading the code tool. */
export const LANG_NAMES: Record<CodeLang, string> = {
  typescript: 'TypeScript',
  javascript: 'JavaScript',
  tsx: 'TSX',
  jsx: 'JSX',
  python: 'Python',
  json: 'JSON',
  html: 'HTML',
  css: 'CSS',
  bash: 'Bash',
  go: 'Go',
  rust: 'Rust',
  sql: 'SQL',
  yaml: 'YAML',
  markdown: 'Markdown',
}
