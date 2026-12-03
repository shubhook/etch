// Seeded fake data: the same fields and seed always give the same rows, so a
// link reproduces its output. No dependency; small word lists, plausible values.

export const MOCK_TYPES = [
  'id',
  'uuid',
  'firstName',
  'lastName',
  'fullName',
  'email',
  'username',
  'phone',
  'company',
  'jobTitle',
  'street',
  'city',
  'country',
  'zip',
  'url',
  'ipv4',
  'integer',
  'price',
  'boolean',
  'date',
  'datetime',
  'color',
  'word',
  'sentence',
  'paragraph',
  'oneOf',
  'product',
] as const
export type MockType = (typeof MOCK_TYPES)[number]

export const MOCK_TYPE_NAMES: Record<MockType, string> = {
  id: 'Row number',
  uuid: 'UUID',
  firstName: 'First name',
  lastName: 'Last name',
  fullName: 'Full name',
  email: 'Email',
  username: 'Username',
  phone: 'Phone',
  company: 'Company',
  jobTitle: 'Job title',
  street: 'Street address',
  city: 'City',
  country: 'Country',
  zip: 'Postal code',
  url: 'URL',
  ipv4: 'IPv4 address',
  integer: 'Integer',
  price: 'Price',
  boolean: 'Boolean',
  date: 'Date',
  datetime: 'Date and time',
  color: 'Hex color',
  word: 'Word',
  sentence: 'Sentence',
  paragraph: 'Paragraph',
  oneOf: 'One of a list',
  product: 'Product name',
}

/** Types that read `arg`, and what it means. */
export const MOCK_ARG_HINT: Partial<Record<MockType, string>> = {
  integer: '1-100',
  price: '5-500',
  oneOf: 'active,pending,closed',
}

export interface MockField {
  name: string
  type: MockType
  /** "1-100" for integer and price, "a,b,c" for oneOf. */
  arg?: string
}

export const MOCK_FORMATS = ['json', 'csv', 'sql'] as const
export type MockFormat = (typeof MOCK_FORMATS)[number]

const FIRST = 'Ada Alan Amara Ana Ben Carlos Chen Chloe Dana David Elena Emma Farah Felix Grace Hana Hugo Ines Ivan Jade Jonas Kai Kenji Lara Leo Lina Luca Maya Mia Nadia Noah Omar Priya Quinn Rafael Rosa Sam Sara Theo Uma Victor Wei Yara Yusuf Zoe'.split(' ')
const LAST = 'Abbott Adeyemi Bauer Becker Castro Chen Costa Diaz Dubois Evans Fischer Garcia Gupta Hansen Ito Jensen Kim Kowalski Larsen Lopez Martin Meyer Moreau Nakamura Novak Okafor Patel Perez Rossi Santos Schmidt Silva Singh Smith Tanaka Torres Wagner Walker Wang Weber Wilson Yamamoto Zhang'.split(' ')
const COMPANY_A = 'Acme Blue Bright Cedar Cobalt Delta Echo Granite Harbor Iron Juniper Lumen Maple Nimbus Northwind Orbit Pine Quartz River Summit Vertex'.split(' ')
const COMPANY_B = 'Labs Systems Works Analytics Dynamics Studio Logistics Health Foods Robotics Software Energy Media Partners'.split(' ')
const JOBS = 'Software Engineer|Product Manager|Designer|Data Analyst|Support Specialist|Account Executive|Engineering Manager|QA Engineer|Marketing Lead|DevOps Engineer|Recruiter|Accountant|Technical Writer|Sales Manager|Research Scientist'.split('|')
const STREETS = 'Main St|Oak Ave|Maple Rd|Park Ln|Cedar St|Elm St|Lake Dr|Hill Rd|River Rd|Sunset Blvd|Station Rd|High St|Church Ln|Mill Rd'.split('|')
const CITIES = 'Amsterdam|Austin|Barcelona|Berlin|Bogotá|Cape Town|Chicago|Copenhagen|Dublin|Lagos|Lisbon|London|Melbourne|Mumbai|Nairobi|Osaka|Paris|Seoul|Singapore|Stockholm|Toronto|Vancouver|Warsaw|Zurich'.split('|')
const COUNTRIES = 'Australia|Brazil|Canada|Colombia|Denmark|France|Germany|India|Ireland|Japan|Kenya|Mexico|Netherlands|Nigeria|Poland|Portugal|Singapore|South Africa|South Korea|Spain|Sweden|Switzerland|United Kingdom|United States'.split('|')
const WORDS = 'alpha anchor apple atlas beacon breeze canvas cinder cloud comet copper crystal dawn delta ember falcon fern field flint forest garden harbor hollow island jade lantern linen maple meadow mirror nova ocean olive orbit pebble pepper pixel prism quartz rain river saffron shadow signal spark spruce stone summit thunder timber tulip velvet willow winter zephyr'.split(' ')
const ADJ = 'Classic Compact Deluxe Eco Essential Ergonomic Smart Portable Premium Rugged Sleek Wireless Organic Modular'.split(' ')
const NOUN = 'Backpack Bottle Chair Desk Headphones Keyboard Lamp Mug Notebook Speaker Watch Jacket Sneakers Charger Monitor'.split(' ')
const TLDS = ['com', 'io', 'dev', 'net', 'org', 'co']
const DOMAINS = ['example.com', 'mail.test', 'inbox.dev', 'post.example']

/** mulberry32: small, fast, good enough for fake data. */
export function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type Rand = () => number
const pick = <T>(r: Rand, list: readonly T[]): T => list[Math.floor(r() * list.length)]
const int = (r: Rand, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1))
const slug = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')

function range(arg: string | undefined, fallback: [number, number]): [number, number] {
  const m = /^\s*(-?\d+(?:\.\d+)?)\s*-\s*(-?\d+(?:\.\d+)?)\s*$/.exec(arg ?? '')
  if (!m) return fallback
  const a = Number(m[1])
  const b = Number(m[2])
  return a <= b ? [a, b] : [b, a]
}

function sentence(r: Rand, words = int(r, 5, 12)): string {
  const s = Array.from({ length: words }, () => pick(r, WORDS)).join(' ')
  return `${s[0].toUpperCase()}${s.slice(1)}.`
}

// Dates fall in 2020-01-01 .. 2025-12-31 so they don't depend on today.
const START = Date.UTC(2020, 0, 1)
const SPAN = Date.UTC(2026, 0, 1) - START

type Person = { first: string; last: string }

function value(r: Rand, field: MockField, row: number, person: Person): string | number | boolean {
  switch (field.type) {
    case 'id':
      return row + 1
    case 'uuid': {
      const hex = Array.from({ length: 32 }, () => Math.floor(r() * 16).toString(16))
      hex[12] = '4'
      hex[16] = ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16)
      const h = hex.join('')
      return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
    }
    case 'firstName':
      return person.first
    case 'lastName':
      return person.last
    case 'fullName':
      return `${person.first} ${person.last}`
    case 'email':
      return `${slug(person.first)}.${slug(person.last)}${int(r, 0, 9) > 6 ? int(r, 1, 99) : ''}@${pick(r, DOMAINS)}`
    case 'username':
      return `${slug(person.first)}${pick(r, ['_', '.', ''])}${slug(person.last).slice(0, int(r, 1, 4))}${int(r, 1, 999)}`
    case 'phone':
      return `+1-555-${String(int(r, 100, 999))}-${String(int(r, 0, 9999)).padStart(4, '0')}`
    case 'company':
      return `${pick(r, COMPANY_A)} ${pick(r, COMPANY_B)}`
    case 'jobTitle':
      return pick(r, JOBS)
    case 'street':
      return `${int(r, 1, 9999)} ${pick(r, STREETS)}`
    case 'city':
      return pick(r, CITIES)
    case 'country':
      return pick(r, COUNTRIES)
    case 'zip':
      return String(int(r, 10000, 99999))
    case 'url':
      return `https://${pick(r, WORDS)}${pick(r, WORDS)}.${pick(r, TLDS)}`
    case 'ipv4':
      return `${int(r, 11, 223)}.${int(r, 0, 255)}.${int(r, 0, 255)}.${int(r, 1, 254)}`
    case 'integer': {
      const [lo, hi] = range(field.arg, [1, 100])
      return int(r, Math.ceil(lo), Math.floor(hi))
    }
    case 'price': {
      const [lo, hi] = range(field.arg, [5, 500])
      return Math.round((lo + r() * (hi - lo)) * 100) / 100
    }
    case 'boolean':
      return r() < 0.5
    case 'date':
      return new Date(START + Math.floor(r() * SPAN)).toISOString().slice(0, 10)
    case 'datetime':
      return new Date(START + Math.floor(r() * SPAN)).toISOString().replace(/\.\d{3}Z$/, 'Z')
    case 'color':
      return `#${Math.floor(r() * 0x1000000)
        .toString(16)
        .padStart(6, '0')}`
    case 'word':
      return pick(r, WORDS)
    case 'sentence':
      return sentence(r)
    case 'paragraph':
      return Array.from({ length: int(r, 3, 5) }, () => sentence(r)).join(' ')
    case 'oneOf': {
      const choices = (field.arg || MOCK_ARG_HINT.oneOf!).split(',').map((s) => s.trim()).filter(Boolean)
      return choices.length ? pick(r, choices) : ''
    }
    case 'product':
      return `${pick(r, ADJ)} ${pick(r, NOUN)}`
  }
}

export type MockRow = Record<string, string | number | boolean>

export function mockRows(fields: MockField[], count: number, seed: number): MockRow[] {
  const r = rng(seed)
  return Array.from({ length: count }, (_, row) => {
    // One person per row, so name, email and username agree.
    const person = { first: pick(r, FIRST), last: pick(r, LAST) }
    const out: MockRow = {}
    for (const f of fields) {
      const key = f.name.trim() || f.type
      out[key] = value(r, f, row, person)
    }
    return out
  })
}

function csvCell(v: string | number | boolean): string {
  const s = String(v)
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

function sqlValue(v: string | number | boolean): string {
  if (typeof v === 'number') return String(v)
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE'
  return `'${v.replace(/'/g, "''")}'`
}

function sqlIdent(name: string): string {
  return /^[a-z_][a-z0-9_]*$/i.test(name) ? name : `"${name.replace(/"/g, '""')}"`
}

export function formatMock(rows: MockRow[], format: MockFormat, { table = 'items', indent = 2 } = {}): string {
  if (format === 'json') return JSON.stringify(rows, null, indent)
  const keys = rows.length ? Object.keys(rows[0]) : []
  if (format === 'csv') return [keys.map(csvCell).join(','), ...rows.map((row) => keys.map((k) => csvCell(row[k])).join(','))].join('\n')
  if (!rows.length) return ''
  const cols = keys.map(sqlIdent).join(', ')
  const values = rows.map((row) => `  (${keys.map((k) => sqlValue(row[k])).join(', ')})`).join(',\n')
  return `INSERT INTO ${sqlIdent(table.trim() || 'items')} (${cols}) VALUES\n${values};`
}
