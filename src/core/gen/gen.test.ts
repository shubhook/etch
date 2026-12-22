import { describe, expect, it } from 'vitest'
import { HEADERS, MIME_TYPES, searchReference, STATUS_CODES } from '../ref/http.ts'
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
})
