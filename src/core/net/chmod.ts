// Unix file permissions: octal <-> symbolic <-> the bits, plus chmod commands.
// A mode is the low 12 bits: setuid/setgid/sticky, then owner, group, others.

export const WHO = ['owner', 'group', 'others'] as const
export const PERMS = ['read', 'write', 'execute'] as const
export const SPECIAL = ['setuid', 'setgid', 'sticky'] as const
export type Who = (typeof WHO)[number]
export type Perm = (typeof PERMS)[number]
export type Special = (typeof SPECIAL)[number]

const PERM_BIT: Record<Perm, number> = { read: 4, write: 2, execute: 1 }
const WHO_SHIFT: Record<Who, number> = { owner: 6, group: 3, others: 0 }
const SPECIAL_BIT: Record<Special, number> = { setuid: 0o4000, setgid: 0o2000, sticky: 0o1000 }

export const MAX_MODE = 0o7777

export function hasPerm(mode: number, who: Who, perm: Perm): boolean {
  return (mode & (PERM_BIT[perm] << WHO_SHIFT[who])) !== 0
}

export function setPerm(mode: number, who: Who, perm: Perm, on: boolean): number {
  const bit = PERM_BIT[perm] << WHO_SHIFT[who]
  return on ? mode | bit : mode & ~bit
}

export function hasSpecial(mode: number, s: Special): boolean {
  return (mode & SPECIAL_BIT[s]) !== 0
}

export function setSpecial(mode: number, s: Special, on: boolean): number {
  return on ? mode | SPECIAL_BIT[s] : mode & ~SPECIAL_BIT[s]
}

/** 0o755 → "755"; with special bits, four digits ("4755"). */
export function toOctal(mode: number): string {
  return mode > 0o777 ? mode.toString(8).padStart(4, '0') : mode.toString(8).padStart(3, '0')
}

/** 0o4755 → "rwsr-xr-x", as `ls -l` shows it (without the file type). */
export function toSymbolic(mode: number): string {
  let out = ''
  for (const who of WHO) {
    const r = hasPerm(mode, who, 'read') ? 'r' : '-'
    const w = hasPerm(mode, who, 'write') ? 'w' : '-'
    const x = hasPerm(mode, who, 'execute')
    const special = who === 'owner' ? hasSpecial(mode, 'setuid') : who === 'group' ? hasSpecial(mode, 'setgid') : hasSpecial(mode, 'sticky')
    const mark = who === 'others' ? 't' : 's'
    out += r + w + (special ? (x ? mark : mark.toUpperCase()) : x ? 'x' : '-')
  }
  return out
}

/** "755", "0755", "4755" → the mode. */
export function parseOctal(text: string): number {
  const s = text.trim().replace(/^0o/i, '')
  if (!/^[0-7]{1,4}$/.test(s) && !/^0[0-7]{4}$/.test(s)) throw new Error('An octal mode has 3 or 4 digits from 0 to 7, like 755 or 4755.')
  return parseInt(s, 8) & MAX_MODE
}

/** "rwxr-xr-x", "-rwxr-xr-x" or "drwsr-sr-t" → the mode. */
export function parseSymbolic(text: string): number {
  let s = text.trim()
  if (s.length === 10) s = s.slice(1)
  if (!/^[r-][w-][xsS-][r-][w-][xsS-][r-][w-][xtT-]$/.test(s)) throw new Error('A symbolic mode looks like rwxr-xr-x (9 characters, r, w, x, s, t or -).')
  let mode = 0
  WHO.forEach((who, i) => {
    const [r, w, x] = s.slice(i * 3, i * 3 + 3)
    if (r === 'r') mode = setPerm(mode, who, 'read', true)
    if (w === 'w') mode = setPerm(mode, who, 'write', true)
    if ('xst'.includes(x)) mode = setPerm(mode, who, 'execute', true)
    if (x === 's' || x === 'S') mode = setSpecial(mode, who === 'owner' ? 'setuid' : 'setgid', true)
    if (x === 't' || x === 'T') mode = setSpecial(mode, 'sticky', true)
  })
  return mode
}

/** Reads either form. */
export function parseMode(text: string): number {
  return /^\s*(0o)?\d+\s*$/i.test(text) ? parseOctal(text) : parseSymbolic(text)
}

/** "u=rwx,g=rx,o=rx": the same mode as a symbolic chmod argument. */
export function toChmodSymbolic(mode: number): string {
  const part = (who: Who) => {
    const letter = who === 'owner' ? 'u' : who === 'group' ? 'g' : 'o'
    let p = PERMS.filter((perm) => hasPerm(mode, who, perm))
      .map((perm) => perm[0].replace('e', 'x'))
      .join('')
    if (who === 'owner' && hasSpecial(mode, 'setuid')) p += 's'
    if (who === 'group' && hasSpecial(mode, 'setgid')) p += 's'
    if (who === 'others' && hasSpecial(mode, 'sticky')) p += 't'
    return { letter, p }
  }
  const parts = WHO.map(part)
  // Merge identical classes: u=rwx,go=rx.
  if (parts[1].p === parts[2].p && !/[st]/.test(parts[1].p + parts[2].p)) {
    if (parts[0].p === parts[1].p) return `a=${parts[0].p}`
    return `u=${parts[0].p},go=${parts[1].p}`
  }
  return parts.map(({ letter, p }) => `${letter}=${p}`).join(',')
}

/** Quotes a file name for a POSIX shell when it needs it. */
export function shellQuote(name: string): string {
  if (/^[\w./-]+$/.test(name)) return name
  return `'${name.replace(/'/g, `'\\''`)}'`
}

export function chmodCommand(mode: number, file: string, { recursive = false, symbolic = false } = {}): string {
  const arg = symbolic ? toChmodSymbolic(mode) : toOctal(mode)
  return `chmod ${recursive ? '-R ' : ''}${arg} ${shellQuote(file.trim() || 'file')}`
}

/** One line per class: "Owner: read, write, execute". */
export function describeMode(mode: number): string[] {
  const lines: string[] = WHO.map((who) => {
    const perms = PERMS.filter((p) => hasPerm(mode, who, p))
    return `${who[0].toUpperCase()}${who.slice(1)}: ${perms.length ? perms.join(', ') : 'no access'}`
  })
  if (hasSpecial(mode, 'setuid')) lines.push('Setuid: runs as the file owner')
  if (hasSpecial(mode, 'setgid')) lines.push('Setgid: runs as the group (new files in a directory inherit it)')
  if (hasSpecial(mode, 'sticky')) lines.push('Sticky: in a directory, only owners can delete their files')
  return lines
}
