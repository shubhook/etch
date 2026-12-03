// Modular type scales, fixed or fluid (CSS clamp() between two viewport widths).

export const SCALE_RATIOS = [
  { value: 1.067, name: 'Minor second' },
  { value: 1.125, name: 'Major second' },
  { value: 1.2, name: 'Minor third' },
  { value: 1.25, name: 'Major third' },
  { value: 1.333, name: 'Perfect fourth' },
  { value: 1.414, name: 'Augmented fourth' },
  { value: 1.5, name: 'Perfect fifth' },
  { value: 1.618, name: 'Golden ratio' },
] as const

export function ratioName(r: number): string {
  return SCALE_RATIOS.find((x) => Math.abs(x.value - r) < 0.0005)?.name ?? 'Custom'
}

export interface ScaleInput {
  /** Base size in px at step 0. */
  base: number
  ratio: number
  stepsUp: number
  stepsDown: number
  /** px per rem. */
  root: number
  fluid: boolean
  /** Fluid only: the viewport widths (px) where the min and max sizes apply. */
  minViewport: number
  maxViewport: number
  /** Fluid only: base size and ratio at the max viewport. */
  maxBase: number
  maxRatio: number
}

export interface ScaleStep {
  step: number
  /** px at the min viewport (or the only size when not fluid). */
  min: number
  /** px at the max viewport. */
  max: number
  /** The CSS value: rem, or a clamp() when fluid. */
  css: string
}

const round = (n: number, d = 4) => Math.round(n * 10 ** d) / 10 ** d
const rem = (px: number, root: number) => `${round(px / root)}rem`

/**
 * A fluid size: grows linearly with the viewport between the two widths and
 * stays fixed outside them. preferred = intercept + slope × 100vw.
 */
export function fluidClamp(minPx: number, maxPx: number, minVw: number, maxVw: number, root = 16): string {
  if (maxVw <= minVw || Math.abs(minPx - maxPx) < 0.005) return rem(minPx, root)
  const slope = (maxPx - minPx) / (maxVw - minVw)
  const intercept = minPx - slope * minVw
  const vw = `${round(slope * 100)}vw`
  const preferred = intercept >= 0 ? `${rem(intercept, root)} + ${vw}` : `${vw} - ${rem(-intercept, root)}`
  return `clamp(${rem(Math.min(minPx, maxPx), root)}, ${preferred}, ${rem(Math.max(minPx, maxPx), root)})`
}

export function typeScale(s: ScaleInput): ScaleStep[] {
  const out: ScaleStep[] = []
  for (let step = s.stepsUp; step >= -s.stepsDown; step--) {
    const min = s.base * s.ratio ** step
    const max = s.fluid ? s.maxBase * s.maxRatio ** step : min
    out.push({
      step,
      min: round(min, 2),
      max: round(max, 2),
      css: s.fluid ? fluidClamp(min, max, s.minViewport, s.maxViewport, s.root) : rem(min, s.root),
    })
  }
  return out
}

export const SCALE_NAMING = ['step', 'tshirt'] as const
export type ScaleNaming = (typeof SCALE_NAMING)[number]

const TSHIRT_UP = ['lg', 'xl', '2xl', '3xl', '4xl', '5xl', '6xl', '7xl', '8xl', '9xl']
const TSHIRT_DOWN = ['sm', 'xs', '2xs', '3xs', '4xs']

export function stepName(step: number, naming: ScaleNaming): string {
  if (naming === 'step') return `step-${step < 0 ? `-${-step}` : step}`
  if (step === 0) return 'base'
  return step > 0 ? (TSHIRT_UP[step - 1] ?? `${step + 1}xl`) : (TSHIRT_DOWN[-step - 1] ?? `${-step + 1}xs`)
}

export function scaleCss(steps: ScaleStep[], naming: ScaleNaming, prefix = 'font-size'): string {
  const lines = steps.map((s) => `  --${prefix}-${stepName(s.step, naming)}: ${s.css};`)
  return `:root {\n${lines.join('\n')}\n}`
}
