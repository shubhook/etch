// The files a favicon set and an app icon set contain. Each PNG entry says how
// to draw it with iconSvg (size, shape, safe-zone scale); the UI draws and
// rasterizes them and zips the result. Text files are written here.

import type { IconShape } from './icon.ts'

export type IconFile =
  | { path: string; type: 'png'; size: number; shape: IconShape; contentScale?: number }
  | { path: string; type: 'ico'; sizes: number[]; shape: IconShape }
  | { path: string; type: 'svg'; shape: IconShape }
  | { path: string; type: 'text'; text: string }

/**
 * Maskable icons may be cropped to a circle 80% of the icon wide
 * (w3c.github.io/manifest/#icon-masks), so their content shrinks to fit.
 */
export const MASKABLE_SCALE = 0.8
/**
 * Android adaptive icons: a 108dp layer of which the launcher shows the middle
 * 72dp, so the foreground content shrinks by 72/108.
 */
export const ADAPTIVE_SCALE = 72 / 108

// ---- favicons ----

export interface FaviconOptions {
  shape: IconShape
  /** False for raster sources: there's no vector to put in icon.svg. */
  vector: boolean
  appName: string
  bg: string
}

/**
 * The modern minimal set (evilmartians.com/chronicles/how-to-favicon-in-2021):
 * an .ico for old browsers and feed readers, an SVG for the rest, an Apple
 * touch icon, and two manifest PNGs plus a maskable one for Android.
 */
export function faviconFiles(o: FaviconOptions): IconFile[] {
  return [
    { path: 'favicon.ico', type: 'ico', sizes: [16, 32, 48], shape: o.shape },
    ...(o.vector ? [{ path: 'icon.svg', type: 'svg' as const, shape: o.shape }] : []),
    // iOS fills transparent pixels with black and rounds the corners itself.
    { path: 'apple-touch-icon.png', type: 'png', size: 180, shape: 'square' },
    { path: 'icon-192.png', type: 'png', size: 192, shape: o.shape },
    { path: 'icon-512.png', type: 'png', size: 512, shape: o.shape },
    { path: 'icon-mask.png', type: 'png', size: 512, shape: 'square', contentScale: MASKABLE_SCALE },
    { path: 'manifest.webmanifest', type: 'text', text: faviconManifest(o) },
  ]
}

export function faviconManifest(o: Pick<FaviconOptions, 'appName' | 'bg'>): string {
  const manifest = {
    name: o.appName.trim() || 'My app',
    icons: [
      { src: '/icon-192.png', type: 'image/png', sizes: '192x192' },
      { src: '/icon-512.png', type: 'image/png', sizes: '512x512' },
      { src: '/icon-mask.png', type: 'image/png', sizes: '512x512', purpose: 'maskable' },
    ],
    background_color: o.bg,
  }
  return JSON.stringify(manifest, null, 2) + '\n'
}

export function faviconHtml(o: Pick<FaviconOptions, 'vector'>): string {
  return [
    '<link rel="icon" href="/favicon.ico" sizes="32x32">',
    ...(o.vector ? ['<link rel="icon" href="/icon.svg" type="image/svg+xml">'] : []),
    '<link rel="apple-touch-icon" href="/apple-touch-icon.png">',
    '<link rel="manifest" href="/manifest.webmanifest">',
  ].join('\n')
}

// ---- app icons ----

export interface AppIconOptions {
  ios: boolean
  android: boolean
  pwa: boolean
  bg: string
}

const DENSITIES = [
  ['mdpi', 1],
  ['hdpi', 1.5],
  ['xhdpi', 2],
  ['xxhdpi', 3],
  ['xxxhdpi', 4],
] as const

export function appIconFiles(o: AppIconOptions): IconFile[] {
  const files: IconFile[] = []
  if (o.ios) {
    // Xcode 14+ takes one 1024px icon and makes every other size from it. It must be opaque.
    files.push(
      { path: 'ios/AppIcon.appiconset/AppIcon-1024.png', type: 'png', size: 1024, shape: 'square' },
      { path: 'ios/AppIcon.appiconset/Contents.json', type: 'text', text: iosContents() },
    )
  }
  if (o.android) {
    for (const [name, k] of DENSITIES) {
      const dir = `android/res/mipmap-${name}`
      files.push(
        { path: `${dir}/ic_launcher.png`, type: 'png', size: 48 * k, shape: 'rounded' },
        { path: `${dir}/ic_launcher_round.png`, type: 'png', size: 48 * k, shape: 'circle' },
        { path: `${dir}/ic_launcher_foreground.png`, type: 'png', size: 108 * k, shape: 'none', contentScale: ADAPTIVE_SCALE },
      )
    }
    files.push(
      { path: 'android/res/mipmap-anydpi-v26/ic_launcher.xml', type: 'text', text: adaptiveIconXml() },
      { path: 'android/res/mipmap-anydpi-v26/ic_launcher_round.xml', type: 'text', text: adaptiveIconXml() },
      { path: 'android/res/values/ic_launcher_background.xml', type: 'text', text: androidBackgroundXml(o.bg) },
      // Google Play applies its own mask to a full-bleed square.
      { path: 'android/play-store-512.png', type: 'png', size: 512, shape: 'square' },
    )
  }
  if (o.pwa) {
    files.push(
      { path: 'web/icon-192.png', type: 'png', size: 192, shape: 'rounded' },
      { path: 'web/icon-512.png', type: 'png', size: 512, shape: 'rounded' },
      { path: 'web/icon-maskable-512.png', type: 'png', size: 512, shape: 'square', contentScale: MASKABLE_SCALE },
      { path: 'web/manifest-icons.json', type: 'text', text: pwaIcons() },
    )
  }
  return files
}

function iosContents(): string {
  const contents = {
    images: [{ filename: 'AppIcon-1024.png', idiom: 'universal', platform: 'ios', size: '1024x1024' }],
    info: { author: 'xcode', version: 1 },
  }
  return JSON.stringify(contents, null, 2) + '\n'
}

function adaptiveIconXml(): string {
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">',
    '    <background android:drawable="@color/ic_launcher_background"/>',
    '    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>',
    '</adaptive-icon>',
    '',
  ].join('\n')
}

function androidBackgroundXml(bg: string): string {
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<resources>',
    `    <color name="ic_launcher_background">${androidColor(bg)}</color>`,
    '</resources>',
    '',
  ].join('\n')
}

/** Android color resources take #RRGGBB or #AARRGGBB. */
export function androidColor(hex: string): string {
  const m = /^#?([0-9a-f]{3,8})$/i.exec(hex.trim())
  if (!m) return '#FFFFFF'
  let h = m[1]
  if (h.length === 3 || h.length === 4) h = [...h].map((c) => c + c).join('')
  if (h.length === 8) h = h.slice(6) + h.slice(0, 6)
  return `#${h.toUpperCase()}`
}

function pwaIcons(): string {
  const icons = [
    { src: '/icon-192.png', type: 'image/png', sizes: '192x192' },
    { src: '/icon-512.png', type: 'image/png', sizes: '512x512' },
    { src: '/icon-maskable-512.png', type: 'image/png', sizes: '512x512', purpose: 'maskable' },
  ]
  return JSON.stringify({ icons }, null, 2) + '\n'
}
