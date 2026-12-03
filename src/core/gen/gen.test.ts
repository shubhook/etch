import { describe, expect, it } from 'vitest'
import { HEADERS, MIME_TYPES, searchReference, STATUS_CODES } from '../ref/http.ts'
import { parseUserAgent, SAMPLE_UAS } from '../ref/useragent.ts'
import { branchName, commitCommand, commitMessage, commitWarnings, type CommitInput } from './git.ts'
import { buildGitignore } from './gitignore.ts'
import { formatMock, mockRows, type MockField } from './mock.ts'

const FIELDS: MockField[] = [
  { name: 'id', type: 'id' },
  { name: 'name', type: 'fullName' },
  { name: 'email', type: 'email' },
  { name: 'age', type: 'integer', arg: '18-30' },
  { name: 'status', type: 'oneOf', arg: 'a, b' },
  { name: "note's", type: 'sentence' },
]

describe('mock data', () => {
  it('is deterministic per seed', () => {
    expect(mockRows(FIELDS, 5, 7)).toEqual(mockRows(FIELDS, 5, 7))
    expect(mockRows(FIELDS, 5, 7)).not.toEqual(mockRows(FIELDS, 5, 8))
  })
  it('respects ranges and choices, and keeps names consistent', () => {
    for (const row of mockRows(FIELDS, 50, 1)) {
      expect(row.age as number).toBeGreaterThanOrEqual(18)
      expect(row.age as number).toBeLessThanOrEqual(30)
      expect(['a', 'b']).toContain(row.status)
      const [first] = String(row.name).toLowerCase().split(' ')
      expect(String(row.email).startsWith(first)).toBe(true)
    }
  })
  it('formats JSON, CSV and SQL', () => {
    const rows = [{ id: 1, name: 'A "B", C', ok: true }]
    expect(JSON.parse(formatMock(rows, 'json'))).toEqual(rows)
    expect(formatMock(rows, 'csv')).toBe('id,name,ok\n1,"A ""B"", C",true')
    expect(formatMock([{ id: 1, "it's": "O'Brien" }], 'sql', { table: 'users' })).toBe(`INSERT INTO users (id, "it's") VALUES\n  (1, 'O''Brien');`)
  })
})

describe('git', () => {
  const c: CommitInput = { type: 'feat', scope: 'api', description: 'add dark mode', body: '', breaking: false, breakingNote: '', footer: 'Closes #12' }
  it('builds conventional commits', () => {
    expect(commitMessage(c)).toBe('feat(api): add dark mode\n\nCloses #12')
    expect(commitMessage({ ...c, breaking: true, breakingNote: 'drops v1', footer: '' })).toBe('feat(api)!: add dark mode\n\nBREAKING CHANGE: drops v1')
    expect(commitCommand("fix: it's\n\nbody")).toBe(`git commit -m 'fix: it'\\''s' -m 'body'`)
    expect(commitWarnings({ ...c, description: 'Added thing.' })).toHaveLength(2)
  })
  it('builds branch names', () => {
    const b = { prefix: 'feature' as const, ticket: 'ABC-123', title: 'Add the Dark Mode toggle to Settings!', separator: '-' as const, maxLength: 60, dropStopWords: true }
    expect(branchName(b)).toBe('feature/ABC-123-add-dark-mode-toggle-settings')
    expect(branchName({ ...b, maxLength: 30 })).toBe('feature/ABC-123-add-dark-mode')
    expect(branchName({ ...b, prefix: 'none', ticket: '', separator: '_', title: 'Café ~ fix..it' })).toBe('cafe_fix_it')
    expect(branchName({ ...b, title: 'Add passkey sign-in' })).toBe('feature/ABC-123-add-passkey-sign-in')
  })
})

describe('gitignore', () => {
  it('merges templates without repeats', () => {
    const out = buildGitignore(['node', 'vite', 'macos'], 'secrets/\ndist/')
    expect(out.match(/^dist\/$/gm)).toHaveLength(1)
    expect(out).toContain('# macOS\n.DS_Store')
    expect(out).toContain('# Project\nsecrets/')
    expect(buildGitignore([])).toBe('')
  })
})

describe('references', () => {
  it('searches', () => {
    expect(searchReference(STATUS_CODES, '429')[0].title).toBe('Too Many Requests')
    expect(searchReference(MIME_TYPES, '.webp')[0].key).toBe('image/webp')
    expect(searchReference(HEADERS, 'cors credentials')[0].key).toBe('Access-Control-Allow-Credentials')
  })
  it('parses user agents', () => {
    const [chrome, iphone, firefox, edge, samsung, google, curl] = SAMPLE_UAS.map((s) => parseUserAgent(s.ua))
    expect([chrome.browser, chrome.os, chrome.device, chrome.engine]).toEqual(['Chrome', 'Windows', 'Desktop', 'Blink'])
    expect([iphone.browser, iphone.os, iphone.osVersion, iphone.device]).toEqual(['Safari', 'iOS', '18.1', 'Mobile'])
    expect([firefox.browser, firefox.engine, firefox.os]).toEqual(['Firefox', 'Gecko', 'Linux'])
    expect(edge.browser).toBe('Microsoft Edge')
    expect([samsung.browser, samsung.device]).toEqual(['Samsung Internet', 'Mobile'])
    expect(google.bot).toBe('Googlebot')
    expect(curl.bot).toBe('curl')
  })
})
