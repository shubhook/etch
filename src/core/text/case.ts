// Case conversion. Words are split from any input style (spaces, punctuation,
// camelCase and PascalCase humps, letter/digit boundaries, acronyms), then
// rejoined. Each line converts on its own so lists keep their shape.

export const CASES = ['camel', 'pascal', 'snake', 'constant', 'kebab', 'dot', 'title', 'sentence', 'lower', 'upper'] as const
export type CaseStyle = (typeof CASES)[number]

export const CASE_NAMES: Record<CaseStyle, string> = {
  camel: 'camelCase',
  pascal: 'PascalCase',
  snake: 'snake_case',
  constant: 'CONSTANT_CASE',
  kebab: 'kebab-case',
  dot: 'dot.case',
  title: 'Title Case',
  sentence: 'Sentence case',
  lower: 'lower case',
  upper: 'UPPER CASE',
}

/** "parseHTTPResponse2xx" -> ["parse", "HTTP", "Response", "2", "xx"] */
export function splitWords(input: string): string[] {
  return (
    input
      // acronym followed by a word: "HTTPResponse" -> "HTTP Response"
      .replace(/(\p{Lu}+)(\p{Lu}\p{Ll})/gu, '$1 $2')
      // lower/digit followed by upper: "parseHttp" -> "parse Http"
      .replace(/([\p{Ll}\d])(\p{Lu})/gu, '$1 $2')
      // letter/digit boundaries: "v2" -> "v 2"
      .replace(/(\p{L})(\d)/gu, '$1 $2')
      .replace(/(\d)(\p{L})/gu, '$1 $2')
      .split(/[^\p{L}\p{N}]+/u)
      .filter(Boolean)
  )
}

const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()

function convertLine(line: string, style: CaseStyle): string {
  const words = splitWords(line)
  if (!words.length) return line
  const lower = words.map((w) => w.toLowerCase())
  switch (style) {
    case 'camel':
      return lower[0] + lower.slice(1).map(cap).join('')
    case 'pascal':
      return lower.map(cap).join('')
    case 'snake':
      return lower.join('_')
    case 'constant':
      return lower.join('_').toUpperCase()
    case 'kebab':
      return lower.join('-')
    case 'dot':
      return lower.join('.')
    case 'title':
      return lower.map(cap).join(' ')
    case 'sentence':
      return cap(lower.join(' '))
    case 'lower':
      return lower.join(' ')
    case 'upper':
      return lower.join(' ').toUpperCase()
  }
}

export function convertCase(input: string, style: CaseStyle): string {
  return input
    .split('\n')
    .map((line) => convertLine(line, style))
    .join('\n')
}
