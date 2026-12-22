// Integers of any size in any base from 2 to 36.

const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyz'
const PREFIX: Record<number, RegExp> = { 2: /^0b/i, 8: /^0o/i, 16: /^(0x|#)/i }

/** Reads an integer. Spaces, commas and underscores between digits are ignored, and so is a matching 0x, 0o or 0b. */
export function parseInteger(input: string, base: number): bigint {
  let text = input.trim().replace(/[\s_,]/g, '').toLowerCase()
  const negative = text.startsWith('-')
  text = text.replace(/^[+-]/, '').replace(PREFIX[base] ?? /^$/, '')
  if (!text) throw new Error('Type a whole number.')
  let value = 0n
  for (const c of text) {
    const digit = DIGITS.indexOf(c)
    if (digit < 0 || digit >= base) throw new Error(`"${c}" is not a base ${base} digit.`)
    value = value * BigInt(base) + BigInt(digit)
  }
  return negative ? -value : value
}

/** Digits in groups from the right: 3 for decimal, 4 for hex and binary. */
export function groupDigits(digits: string, size: number, separator: string): string {
  const [sign, body] = digits.startsWith('-') ? ['-', digits.slice(1)] : ['', digits]
  return sign + body.replace(new RegExp(`\\B(?=(.{${size}})+$)`, 'g'), separator)
}

/** How many bits the number needs, without a sign bit. */
export function bitLength(value: bigint): number {
  const abs = value < 0n ? -value : value
  return abs === 0n ? 1 : abs.toString(2).length
}
