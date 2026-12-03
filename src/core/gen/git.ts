// Conventional Commits messages and git branch names.

export const COMMIT_TYPES = ['feat', 'fix', 'docs', 'style', 'refactor', 'perf', 'test', 'build', 'ci', 'chore', 'revert'] as const
export type CommitType = (typeof COMMIT_TYPES)[number]

export const COMMIT_TYPE_INFO: Record<CommitType, string> = {
  feat: 'A new feature',
  fix: 'A bug fix',
  docs: 'Documentation only',
  style: 'Formatting, no code change',
  refactor: 'Neither a fix nor a feature',
  perf: 'Performance',
  test: 'Adding or fixing tests',
  build: 'Build system or dependencies',
  ci: 'CI configuration',
  chore: 'Other maintenance',
  revert: 'Reverts a commit',
}

export interface CommitInput {
  type: CommitType
  scope: string
  description: string
  body: string
  breaking: boolean
  breakingNote: string
  /** "Closes #12", "Refs: ABC-1", one per line. */
  footer: string
}

/** Problems that commitlint's conventional config would flag. */
export function commitWarnings(c: CommitInput): string[] {
  const out: string[] = []
  const header = commitHeader(c)
  if (!c.description.trim()) out.push('Add a short description.')
  if (header.length > 72) out.push(`The first line is ${header.length} characters; keep it to 72 or fewer.`)
  if (/\.\s*$/.test(c.description)) out.push("Don't end the description with a period.")
  if (/^[A-Z][a-z]/.test(c.description.trim())) out.push('Start the description in lowercase (imperative mood: "add", not "Added").')
  if (/\s/.test(c.scope.trim())) out.push('Scopes are usually one word, like api or auth.')
  return out
}

export function commitHeader(c: CommitInput): string {
  const scope = c.scope.trim() ? `(${c.scope.trim()})` : ''
  return `${c.type}${scope}${c.breaking ? '!' : ''}: ${c.description.trim()}`
}

export function commitMessage(c: CommitInput): string {
  const parts = [commitHeader(c)]
  if (c.body.trim()) parts.push(c.body.trim())
  const footers = c.footer
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
  if (c.breaking && c.breakingNote.trim()) footers.unshift(`BREAKING CHANGE: ${c.breakingNote.trim()}`)
  if (footers.length) parts.push(footers.join('\n'))
  return parts.join('\n\n')
}

/** `git commit` with one -m per paragraph, quoted for a POSIX shell. */
export function commitCommand(message: string): string {
  const q = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`
  return `git commit ${message
    .split('\n\n')
    .map((p) => `-m ${q(p)}`)
    .join(' ')}`
}

export const BRANCH_PREFIXES = ['feature', 'fix', 'hotfix', 'chore', 'docs', 'refactor', 'release', 'none'] as const
export type BranchPrefix = (typeof BRANCH_PREFIXES)[number]

/** Words dropped from branch names to keep them short. */
const STOP = new Set(['a', 'an', 'the', 'and', 'or', 'of', 'to', 'in', 'on', 'for', 'with', 'is', 'be', 'at', 'by'])

export interface BranchInput {
  prefix: BranchPrefix
  ticket: string
  title: string
  separator: '-' | '_'
  maxLength: number
  dropStopWords: boolean
}

/**
 * "feature/ABC-123-add-dark-mode". Follows git check-ref-format: no spaces,
 * no "..", no ~^:?*[\ characters, no trailing dot or slash, no "@{".
 */
export function branchName(b: BranchInput): string {
  const sep = b.separator
  // Split on spaces first so hyphenated words ("sign-in") stay whole and
  // never lose a part to the stop-word filter.
  let words = b.title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/\s+/)
    .map((w) => w.replace(/[^a-z0-9]+/g, sep).replace(/^[-_]+|[-_]+$/g, ''))
    .filter(Boolean)
  if (b.dropStopWords) words = words.filter((w) => !STOP.has(w))
  const ticket = b.ticket.trim().replace(/[^A-Za-z0-9-]+/g, '-').replace(/^-+|-+$/g, '')
  const prefix = b.prefix === 'none' ? '' : `${b.prefix}/`
  let slugPart = [ticket, ...words].filter(Boolean).join(sep)
  const room = Math.max(8, b.maxLength - prefix.length)
  if (slugPart.length > room) {
    slugPart = slugPart.slice(0, room)
    // Cut at a word boundary when one is close.
    const cut = slugPart.lastIndexOf(sep)
    if (cut > room * 0.6) slugPart = slugPart.slice(0, cut)
  }
  return (prefix + slugPart).replace(/[-_./]+$/, '')
}
