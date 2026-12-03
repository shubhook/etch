// Splitting a shell command into words, and quoting words back. Covers what
// "Copy as cURL" produces in browsers and what people paste from docs: POSIX
// quoting (bash, zsh) and the Windows cmd ^ style.

/** Thrown for input the tokenizer can't read, e.g. an unclosed quote. */
export class ShellSyntaxError extends Error {}

/**
 * Split a command line into words the way a POSIX shell would, without
 * expanding variables or globs. Handles single quotes, double quotes, $'...'
 * (ANSI-C) quotes, backslash escapes and backslash-newline continuations.
 * A cmd.exe command (lines ending in ^) is unescaped first.
 */
export function splitShell(input: string): string[] {
  let src = input.replace(/\r\n?/g, '\n')
  if (/\^\n/.test(src) || /\^"/.test(src)) src = fromCmd(src)

  const words: string[] = []
  let word = ''
  let inWord = false
  let i = 0
  const push = () => {
    if (inWord) words.push(word)
    word = ''
    inWord = false
  }

  while (i < src.length) {
    const c = src[i]
    if (c === ' ' || c === '\t' || c === '\n') {
      push()
      i++
      continue
    }
    // A comment only starts at the beginning of a word.
    if (c === '#' && !inWord) {
      while (i < src.length && src[i] !== '\n') i++
      continue
    }
    inWord = true
    if (c === '\\') {
      if (src[i + 1] === '\n') {
        // Line continuation: not part of the word.
        if (word === '') inWord = false
        i += 2
        continue
      }
      if (i + 1 < src.length) word += src[i + 1]
      i += 2
      continue
    }
    if (c === "'") {
      const end = src.indexOf("'", i + 1)
      if (end < 0) throw new ShellSyntaxError('A single quote is never closed.')
      word += src.slice(i + 1, end)
      i = end + 1
      continue
    }
    if (c === '$' && src[i + 1] === "'") {
      const [text, next] = readAnsiC(src, i + 2)
      word += text
      i = next
      continue
    }
    if (c === '"') {
      i++
      let closed = false
      while (i < src.length) {
        const d = src[i]
        if (d === '"') {
          closed = true
          i++
          break
        }
        if (d === '\\' && i + 1 < src.length) {
          const e = src[i + 1]
          if (e === '\n') i += 2
          else if (e === '"' || e === '\\' || e === '$' || e === '`') {
            word += e
            i += 2
          } else {
            word += d
            i++
          }
          continue
        }
        word += d
        i++
      }
      if (!closed) throw new ShellSyntaxError('A double quote is never closed.')
      continue
    }
    word += c
    i++
  }
  push()
  return words
}

/** $'...' strings: backslash escapes like \n, \t, \x41 and é. Returns the text and the index after the closing quote. */
function readAnsiC(src: string, start: number): [string, number] {
  let out = ''
  let i = start
  const simple: Record<string, string> = { n: '\n', t: '\t', r: '\r', a: '\x07', b: '\b', e: '\x1b', E: '\x1b', f: '\f', v: '\v', '\\': '\\', "'": "'", '"': '"', '?': '?' }
  while (i < src.length) {
    const c = src[i]
    if (c === "'") return [out, i + 1]
    if (c !== '\\') {
      out += c
      i++
      continue
    }
    const e = src[i + 1]
    if (e in simple) {
      out += simple[e]
      i += 2
    } else if (e === 'x') {
      const m = /^[0-9a-fA-F]{1,2}/.exec(src.slice(i + 2))
      if (!m) {
        out += '\\x'
        i += 2
      } else {
        out += String.fromCharCode(parseInt(m[0], 16))
        i += 2 + m[0].length
      }
    } else if (e === 'u' || e === 'U') {
      const m = new RegExp(`^[0-9a-fA-F]{1,${e === 'u' ? 4 : 8}}`).exec(src.slice(i + 2))
      if (!m) {
        out += '\\' + e
        i += 2
      } else {
        out += String.fromCodePoint(parseInt(m[0], 16))
        i += 2 + m[0].length
      }
    } else if (/[0-7]/.test(e ?? '')) {
      const m = /^[0-7]{1,3}/.exec(src.slice(i + 1))!
      out += String.fromCharCode(parseInt(m[0], 8))
      i += 1 + m[0].length
    } else {
      out += '\\' + (e ?? '')
      i += 2
    }
  }
  throw new ShellSyntaxError("A $'...' string is never closed.")
}

/**
 * Chrome's "Copy as cURL (cmd)" escapes every special character with ^ and
 * ends lines with ^. Undo that so the POSIX reader can take over. Inside the
 * resulting double quotes, \" stays an escaped quote.
 */
function fromCmd(src: string): string {
  return src.replace(/\^\n/g, ' ').replace(/\^(.)/g, '$1').replace(/%%/g, '%')
}

/** Characters that never need quoting in a POSIX shell. */
const SAFE = /^[A-Za-z0-9_@%+=:,./-]+$/

/** Quote one word for a POSIX shell, using single quotes when it needs any. */
export function quoteShell(word: string): string {
  if (word !== '' && SAFE.test(word)) return word
  return `'${word.replace(/'/g, `'\\''`)}'`
}
