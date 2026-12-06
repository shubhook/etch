// One headless Chromium per process, reused across requests. On Vercel it is
// @sparticuz/chromium (a Chromium build that fits in a function); locally it is
// CHROME_PATH, an installed Chrome, or Playwright's headless shell.

import { existsSync, readdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import puppeteer, { type Browser } from 'puppeteer-core'

let pending: Promise<Browser> | null = null

/**
 * Whether each request can get its own browser context. @sparticuz/chromium
 * runs with --single-process, and there createBrowserContext() + newPage()
 * fails with "Protocol error (Target.createTarget): Target closed", so on
 * Vercel and Lambda requests share the default context and clean up after.
 */
export const serverless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME)

export function getBrowser(): Promise<Browser> {
  if (!pending) {
    pending = launch().then((browser) => {
      // A crashed or closed browser is relaunched on the next request.
      browser.once('disconnected', () => (pending = null))
      return browser
    })
    pending.catch(() => (pending = null))
  }
  return pending
}

async function launch(): Promise<Browser> {
  if (serverless) {
    const { default: chromium } = await import('@sparticuz/chromium')
    // As @sparticuz/chromium's README sets it up: the binary is headless_shell.
    return puppeteer.launch({
      args: await puppeteer.defaultArgs({ args: chromium.args, headless: 'shell' }),
      executablePath: await chromium.executablePath(),
      headless: 'shell',
    })
  }
  return puppeteer.launch({
    executablePath: localChrome(),
    headless: true,
    args: ['--hide-scrollbars', '--font-render-hinting=none'],
  })
}

function localChrome(): string {
  const fromEnv = process.env.CHROME_PATH
  if (fromEnv) return fromEnv
  const candidates = [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    ...playwrightShells(),
  ]
  const found = candidates.find((p) => existsSync(p))
  if (!found) throw new Error('No Chrome found. Set CHROME_PATH to a Chrome or Chromium binary.')
  return found
}

/** Playwright's downloaded headless shells, newest first. */
function playwrightShells(): string[] {
  const root = process.platform === 'darwin' ? join(homedir(), 'Library/Caches/ms-playwright') : join(homedir(), '.cache/ms-playwright')
  if (!existsSync(root)) return []
  return readdirSync(root)
    .filter((d) => d.startsWith('chromium_headless_shell-'))
    .sort()
    .reverse()
    .flatMap((d) => [
      join(root, d, 'chrome-headless-shell-mac-arm64/chrome-headless-shell'),
      join(root, d, 'chrome-headless-shell-mac-x64/chrome-headless-shell'),
      join(root, d, 'chrome-headless-shell-linux64/chrome-headless-shell'),
    ])
}
