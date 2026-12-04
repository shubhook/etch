// SVG optimization with svgo. The caller passes svgo in, so the browser can
// load it on demand (svgo/browser is about 165 KB gzipped) and Node can use
// either build.

import type { Config, optimize as svgoOptimize } from 'svgo/browser'
import type { SvgoState } from '../types.ts'

export type SvgoOptions = Pick<SvgoState, 'precision' | 'multipass' | 'pretty' | 'removeDimensions' | 'keepIds'>

export interface OptimizeResult {
  text: string
  error: { message: string; line?: number; column?: number } | null
}

/** svgo's default preset, with the switches the tool exposes. */
export function svgoConfig(o: SvgoOptions): Config {
  return {
    multipass: o.multipass,
    floatPrecision: o.precision,
    js2svg: { pretty: o.pretty, indent: 2 },
    plugins: [
      { name: 'preset-default', params: { overrides: { cleanupIds: o.keepIds ? false : {} } } },
      ...(o.removeDimensions ? (['removeDimensions'] as const) : []),
    ],
  }
}

export function optimizeSvg(svgo: { optimize: typeof svgoOptimize }, input: string, o: SvgoOptions): OptimizeResult {
  try {
    return { text: svgo.optimize(input, svgoConfig(o)).data, error: null }
  } catch (err) {
    // svgo's parse errors carry the line and column of the problem.
    const e = err as { reason?: string; line?: number; column?: number; message?: string }
    return { text: '', error: { message: e.reason ?? e.message ?? String(err), line: e.line, column: e.column } }
  }
}
