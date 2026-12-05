// The capture request, shared by the HTTP endpoint and the MCP tools.

import { z } from 'zod'
import { DEFAULT_SHOT } from '../../src/core/defaults.ts'
import { FILL_RANGE, HOVER_RANGE, VIDEO_ASPECTS } from '../../src/core/video.ts'
import { CODE_ASPECTS, SHOT_BORDERS, SHOT_CHROMES, SHOT_TILTS, type ShotState } from '../../src/core/types.ts'

/** Frame settings: the Screenshot tool's options that make sense for a capture. */
export type FrameStyle = Pick<
  ShotState,
  'aspect' | 'background' | 'padding' | 'chrome' | 'url' | 'cardRadius' | 'tilt' | 'border' | 'shadowBlur' | 'shadowOpacity' | 'shadowOffset'
>

const BASE: FrameStyle = {
  aspect: DEFAULT_SHOT.aspect,
  background: DEFAULT_SHOT.background,
  padding: DEFAULT_SHOT.padding,
  chrome: DEFAULT_SHOT.chrome,
  url: '',
  cardRadius: DEFAULT_SHOT.cardRadius,
  tilt: DEFAULT_SHOT.tilt,
  border: DEFAULT_SHOT.border,
  shadowBlur: DEFAULT_SHOT.shadowBlur,
  shadowOpacity: DEFAULT_SHOT.shadowOpacity,
  shadowOffset: DEFAULT_SHOT.shadowOffset,
}

/** Named styles. "none" returns the plain capture with no frame. */
export const STYLE_PRESETS = {
  'x-post': { ...BASE, aspect: '16:9', chrome: 'browser' },
  window: { ...BASE, chrome: 'mac' },
  clean: { ...BASE, background: '#f4f4f3', chrome: 'none', padding: 48, border: 'dark', shadowBlur: 32, shadowOpacity: 16, shadowOffset: 12 },
  dark: { ...BASE, background: '#18181a', chrome: 'mac', border: 'light', shadowOpacity: 60 },
} satisfies Record<string, FrameStyle>
export type StylePreset = keyof typeof STYLE_PRESETS | 'none'
const PRESET_NAMES = ['x-post', 'window', 'clean', 'dark', 'none'] as const satisfies readonly StylePreset[]

const styleObject = z
  .object({
    preset: z.enum(PRESET_NAMES).optional().describe('Start from this preset, then apply the other fields'),
    aspect: z.enum(CODE_ASPECTS).optional(),
    background: z.string().optional().describe('"#rrggbb", "transparent" or "gradient:<dusk|lagoon|peach|meadow|orchid|steel|haze|night>"'),
    padding: z.number().min(0).max(256).optional().describe('Space around the card, px'),
    chrome: z.enum(SHOT_CHROMES).optional().describe('Window frame: none, mac (traffic lights) or browser (with a URL bar)'),
    url: z.string().max(200).optional().describe('Text in the browser URL bar; defaults to the page address'),
    cardRadius: z.number().min(0).max(48).optional(),
    tilt: z.enum(SHOT_TILTS).optional(),
    border: z.enum(SHOT_BORDERS).optional(),
    shadowBlur: z.number().min(0).max(96).optional(),
    shadowOpacity: z.number().min(0).max(100).optional(),
    shadowOffset: z.number().min(0).max(48).optional(),
  })
  .strict()

export const CAPTURE_FIELDS = {
  url: z.string().describe('Public http(s) page to capture'),
  select: z
    .string()
    .default('auto')
    .describe(
      'What to capture. "auto" (URL #anchor, else GitHub issue body, else the main article, else the biggest block on the first screen), ' +
        '"page", "viewport", "box:x,y,width,height" (any area, CSS px), "#id", ' +
        '"github:issue-body", "github:title", "github:comment:N" (1 = issue body), "text:words in the block", ' +
        '"block:N" (from list_webpage_blocks), or a CSS selector ("css:..." or plain). Matches are widened to the bordered box around them.',
    ),
  width: z.number().int().min(320).max(2560).default(1280).describe('Browser viewport width in CSS px'),
  theme: z.enum(['light', 'dark']).default('light').describe('prefers-color-scheme for the page'),
  margin: z.number().int().min(0).max(160).default(12).describe('Page background kept around the selected block, px'),
  hideSticky: z.boolean().default(true).describe('Hide fixed and sticky headers and bars'),
  hideBanners: z.boolean().default(true).describe('Hide cookie and consent banners'),
  style: z
    .union([z.enum(PRESET_NAMES), styleObject])
    .default('x-post')
    .describe('Frame style: a preset name ("x-post", "window", "clean", "dark", "none") or an object of frame fields'),
  scale: z.number().int().min(1).max(3).default(2).describe('Pixel density of the PNG'),
}

export const CaptureRequest = z.object(CAPTURE_FIELDS).strict()
export type CaptureRequest = z.infer<typeof CaptureRequest>

export const BLOCK_FIELDS = {
  url: CAPTURE_FIELDS.url,
  width: CAPTURE_FIELDS.width,
  theme: CAPTURE_FIELDS.theme,
  hideSticky: CAPTURE_FIELDS.hideSticky,
  hideBanners: CAPTURE_FIELDS.hideBanners,
}
export const BlocksRequest = z.object(BLOCK_FIELDS).strict()
export type BlocksRequest = z.infer<typeof BlocksRequest>

/**
 * The HTTP blocks endpoint can also return a picture of the whole page, for
 * the Webpage shot picker. Not offered to MCP: agents pick by rule, and a
 * page image would flood their context.
 */
export const PickRequest = BlocksRequest.extend({
  image: z.boolean().default(false).describe('Also return a JPEG of the page (up to 8000px tall) as a data URL'),
}).strict()
export type PickRequest = z.infer<typeof PickRequest>

/** A hover clip of one block (Video studio): the page fields, then the clip's own. */
export const VIDEO_FIELDS = {
  ...BLOCK_FIELDS,
  select: CAPTURE_FIELDS.select,
  isolate: z.boolean().default(true).describe('Hide everything on the page except the block and the backgrounds behind it'),
  aspect: z.enum(VIDEO_ASPECTS).default('4:3').describe('Video aspect ratio; the size is up to 1080p'),
  fill: z.number().min(FILL_RANGE[0]).max(FILL_RANGE[1]).default(0.6).describe('Share of the frame the block takes'),
  hover: z.number().min(HOVER_RANGE[0]).max(HOVER_RANGE[1]).default(2.5).describe('Seconds the cursor rests on the block'),
  fps: z.union([z.literal(30), z.literal(60)]).default(60),
}
export const VideoRequest = z.object(VIDEO_FIELDS).strict()
export type VideoRequest = z.infer<typeof VideoRequest>

/** The frame to draw, or null for a plain capture. */
export function resolveStyle(style: CaptureRequest['style'], pageUrl: URL): FrameStyle | null {
  const preset = typeof style === 'string' ? style : (style.preset ?? 'x-post')
  if (preset === 'none' && typeof style === 'string') return null
  const base = preset === 'none' ? { ...BASE, chrome: 'none' as const } : STYLE_PRESETS[preset]
  const own = typeof style === 'string' ? {} : Object.fromEntries(Object.entries(style).filter(([k, v]) => k !== 'preset' && v !== undefined))
  const merged = { ...base, ...own } as FrameStyle
  if (!merged.url) merged.url = `${pageUrl.host}${pageUrl.pathname === '/' ? '' : pageUrl.pathname}`
  return merged
}
