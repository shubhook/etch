import LZString from 'lz-string'
import { expect, it, vi } from 'vitest'
import { listAllHistory } from './history.ts'
import { decodePermalink } from './permalink.ts'

vi.mock('idb', () => ({
  openDB: async () => ({
    getAllFromIndex: async () => [
      { tool: 'yaml', state: { schemaVersion: 1, input: 'a: 1' } },
      { tool: 'xml', state: { schemaVersion: 1 } },
    ],
  }),
}))

it('skips deleted tools in history and rejects their old links', async () => {
  expect(await listAllHistory()).toMatchObject([{ tool: 'yaml', state: { input: 'a: 1' } }])
  const hash = LZString.compressToEncodedURIComponent(JSON.stringify({ tool: 'xml', state: { schemaVersion: 1 } }))
  expect(decodePermalink(hash)).toBeNull()
})
