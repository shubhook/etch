// Per-character breakdown of a string: graphemes (what a reader sees as one
// character) and the code points inside each, with their encodings.

export interface CodePointInfo {
  char: string
  codePoint: number
  /** "U+1F600" */
  label: string
  utf8: string
  utf16: string
  category: string
}

export interface GraphemeInfo {
  grapheme: string
  codePoints: CodePointInfo[]
}

const CATEGORIES: [RegExp, string][] = [
  [/\p{Lu}/u, 'Uppercase letter'],
  [/\p{Ll}/u, 'Lowercase letter'],
  [/\p{L}/u, 'Letter'],
  [/\p{Nd}/u, 'Digit'],
  [/\p{N}/u, 'Number'],
  [/\p{Zs}/u, 'Space'],
  [/[\p{Zl}\p{Zp}\n\r]/u, 'Line break'],
  [/\p{Cc}/u, 'Control'],
  [/\p{Cf}/u, 'Format (invisible)'],
  [/\p{M}/u, 'Combining mark'],
  [/\p{Extended_Pictographic}/u, 'Emoji'],
  [/\p{P}/u, 'Punctuation'],
  [/\p{S}/u, 'Symbol'],
]

export function categoryOf(char: string): string {
  return CATEGORIES.find(([re]) => re.test(char))?.[1] ?? 'Other'
}

const hex = (n: number, pad = 2) => n.toString(16).toUpperCase().padStart(pad, '0')

export function inspectCodePoint(char: string): CodePointInfo {
  const cp = char.codePointAt(0)!
  return {
    char,
    codePoint: cp,
    label: `U+${hex(cp, 4)}`,
    utf8: [...new TextEncoder().encode(char)].map((b) => hex(b)).join(' '),
    utf16: Array.from({ length: char.length }, (_, i) => hex(char.charCodeAt(i), 4)).join(' '),
    category: categoryOf(char),
  }
}

export function inspectUnicode(input: string): GraphemeInfo[] {
  const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  return [...segmenter.segment(input)].map(({ segment }) => ({
    grapheme: segment,
    codePoints: [...segment].map(inspectCodePoint),
  }))
}

export interface UnicodeSummary {
  graphemes: number
  codePoints: number
  utf16Units: number
  utf8Bytes: number
}

export function summarizeUnicode(input: string): UnicodeSummary {
  return {
    graphemes: [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(input)].length,
    codePoints: [...input].length,
    utf16Units: input.length,
    utf8Bytes: new TextEncoder().encode(input).length,
  }
}
