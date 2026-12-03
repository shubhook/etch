// Lorem ipsum from a fixed word list and a seeded random generator, so the
// same settings always produce the same text.

const WORDS = (
  'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore ' +
  'magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo ' +
  'consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint ' +
  'occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum at vero eos ' +
  'accusamus iusto odio dignissimos ducimus blanditiis praesentium voluptatum deleniti atque corrupti quos dolores ' +
  'quas molestias excepturi occaecati cupiditate provident similique mollitia animi dolorum fuga harum quidem rerum ' +
  'facilis expedita distinctio nam libero tempore cum soluta nobis eligendi optio cumque nihil impedit quo minus ' +
  'maxime placeat facere possimus omnis voluptas assumenda repellendus temporibus autem quibusdam officiis debitis'
).split(' ')

export type LoremUnit = 'paragraphs' | 'sentences' | 'words'

export interface LoremOptions {
  count: number
  unit: LoremUnit
  /** Start with "Lorem ipsum dolor sit amet". */
  classicStart: boolean
  seed: number
}

/** mulberry32: small, fast, deterministic. */
function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function lorem({ count, unit, classicStart, seed }: LoremOptions): string {
  const rand = rng(seed)
  const between = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1))
  const word = () => WORDS[Math.floor(rand() * WORDS.length)]
  let started = false
  const words = (n: number) => {
    const out = Array.from({ length: n }, word)
    if (classicStart && !started) {
      started = true
      const head = ['lorem', 'ipsum', 'dolor', 'sit', 'amet']
      out.splice(0, Math.min(head.length, out.length), ...head.slice(0, n))
    }
    return out
  }
  const sentence = () => {
    const w = words(between(6, 14))
    // An occasional comma for rhythm.
    if (w.length > 8) w[between(3, w.length - 4)] += ','
    const s = w.join(' ')
    return s.charAt(0).toUpperCase() + s.slice(1) + '.'
  }
  const paragraph = () => Array.from({ length: between(3, 6) }, sentence).join(' ')
  const n = Math.max(0, Math.min(count, 1000))
  if (unit === 'words') {
    const s = words(n).join(' ')
    return s.charAt(0).toUpperCase() + s.slice(1)
  }
  if (unit === 'sentences') return Array.from({ length: n }, sentence).join(' ')
  return Array.from({ length: n }, paragraph).join('\n\n')
}
