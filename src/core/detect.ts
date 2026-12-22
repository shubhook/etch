// Guesses what a pasted text is, so the home page can offer the tools that take it.

import type { ToolId, ToolStateMap } from './types.ts'

export interface Suggestion {
  tool: ToolId
  /** The state that opens the tool with the text in it. */
  preset: Partial<ToolStateMap[ToolId]>
}

const to = <T extends ToolId>(tool: T, preset: Partial<ToolStateMap[T]>): Suggestion => ({ tool, preset })

/** Tools for text of a known kind, best first. Empty when it could be anything. */
export function detect(text: string): Suggestion[] {
  const t = text.trim()
  if (!t) return []
  const code = to('code', { code: text })
  if (/^curl\s+\S/i.test(t)) return [to('curlconv', { input: t })]
  if (/^(bearer\s+)?eyJ[\w-]+\.[\w-]+\.[\w-]*$/i.test(t)) return [to('jwt', { token: t.replace(/^bearer\s+/i, '') })]
  if (/^(<\?xml[^>]*>\s*)?(<!--[^]*?-->\s*)?<svg[\s>]/i.test(t)) return [to('svgo', { input: t }), to('svgpng', { input: t }), code]
  if (/^<(!doctype|!--|[a-z][\w-]*[\s/>])/i.test(t)) return [to('html', { input: t }), code]
  if (/^(\{\s*("|\})|\[\s*(["{[\]\d-]|true|false|null))/.test(t)) {
    return [to('json', { input: t }), to('jsonts', { input: t }), to('jsonschema', { input: t }), to('diff', { left: t, mode: 'json' }), code]
  }
  if (/^#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(t) || /^(rgba?|hsla?|hwb|oklch|oklab)\([^)]+\)$/i.test(t)) {
    return [to('color', { value: t }), to('palette', { base: t }), to('contrast', { fg: t })]
  }
  if (/^\d{10}(\d{3}){0,3}$/.test(t) || /^\d{4}-\d\d-\d\d([T ]\d\d:\d\d\S*)?$/.test(t)) return [to('timestamp', { input: t })]
  if (/^https?:\/\/[^\s]+$/i.test(t)) return [to('webshot', { page: t, select: 'auto' }), to('video', { page: t, select: 'auto' }), to('url', { input: t }), to('qr', { text: t }), to('httpclient', { url: t })]
  if (/^([\d*/,-]+\s+){2}([\d*/,?LW-]+\s+)([\d*/,-]+|[a-z]{3}(-[a-z]{3})?)\s+([\d*/,?L#-]+|[a-z]{3}([,-][a-z]{3})*)$/i.test(t)) return [to('cron', { expression: t })]
  if (/^(select\s[^]+\sfrom|insert\s+into|update\s+\S+\s+set|delete\s+from|create\s+(table|index|view)|with\s+\S+\s+as)\s/i.test(t)) return [to('sql', { input: t }), code]
  if (/^[^{}\n]+\{\s*(--)?[a-z-]+\s*:[^{}]+\}/i.test(t)) return [to('css', { input: t }), code]
  return []
}

/** Tools that take any text, for a paste of an unknown kind. */
export function anyText(text: string): Suggestion[] {
  return [
    to('code', { code: text }),
    to('markdown', { input: text }),
    to('diff', { left: text, mode: 'text' }),
    to('encode', { input: text }),
    to('hash', { input: text, source: 'text' }),
  ]
}
