// A small User-Agent parser for the common browsers, engines, systems and bots.
// UA strings lie on purpose (every browser says "Mozilla/5.0", Chrome says
// "Safari"), so the checks run from the most specific token to the least.

export interface ParsedUA {
  browser: string
  browserVersion: string
  engine: string
  os: string
  osVersion: string
  device: 'Desktop' | 'Mobile' | 'Tablet' | 'Bot' | 'Unknown'
  bot: string | null
}

const BOTS: [RegExp, string][] = [
  [/Googlebot/i, 'Googlebot'],
  [/bingbot/i, 'Bingbot'],
  [/DuckDuckBot/i, 'DuckDuckBot'],
  [/YandexBot/i, 'YandexBot'],
  [/Baiduspider/i, 'Baiduspider'],
  [/facebookexternalhit/i, 'Facebook link preview'],
  [/Twitterbot/i, 'X (Twitter) link preview'],
  [/Slackbot/i, 'Slack link preview'],
  [/Discordbot/i, 'Discord link preview'],
  [/GPTBot/i, 'GPTBot (OpenAI)'],
  [/ClaudeBot|Claude-User|Claude-SearchBot/i, 'ClaudeBot (Anthropic)'],
  [/curl\//i, 'curl'],
  [/Wget\//i, 'Wget'],
  [/python-requests|python-urllib|aiohttp/i, 'Python HTTP client'],
  [/PostmanRuntime/i, 'Postman'],
  [/node-fetch|undici|axios/i, 'Node HTTP client'],
  [/bot|crawler|spider|crawling/i, 'Bot'],
]

const BROWSERS: [RegExp, string][] = [
  [/Edg(?:e|A|iOS)?\/([\d.]+)/, 'Microsoft Edge'],
  [/OPR\/([\d.]+)|Opera\/([\d.]+)/, 'Opera'],
  [/SamsungBrowser\/([\d.]+)/, 'Samsung Internet'],
  [/Vivaldi\/([\d.]+)/, 'Vivaldi'],
  [/YaBrowser\/([\d.]+)/, 'Yandex Browser'],
  [/Firefox\/([\d.]+)|FxiOS\/([\d.]+)/, 'Firefox'],
  [/CriOS\/([\d.]+)/, 'Chrome'],
  [/Chrome\/([\d.]+)/, 'Chrome'],
  [/Version\/([\d.]+).*Safari\//, 'Safari'],
  [/MSIE ([\d.]+)|Trident\/.*rv:([\d.]+)/, 'Internet Explorer'],
]

const WINDOWS: Record<string, string> = { '10.0': '10 or 11', '6.3': '8.1', '6.2': '8', '6.1': '7', '6.0': 'Vista', '5.1': 'XP' }

export function parseUserAgent(ua: string): ParsedUA {
  const out: ParsedUA = { browser: 'Unknown', browserVersion: '', engine: 'Unknown', os: 'Unknown', osVersion: '', device: 'Unknown', bot: null }
  const s = ua.trim()
  if (!s) return out

  for (const [re, name] of BOTS) {
    if (re.test(s)) {
      out.bot = name
      out.device = 'Bot'
      break
    }
  }

  for (const [re, name] of BROWSERS) {
    const m = re.exec(s)
    if (m) {
      out.browser = name
      out.browserVersion = m.slice(1).find(Boolean) ?? ''
      break
    }
  }

  // Every iOS browser is WebKit, whatever its name.
  const ios = /\b(iPhone|iPad|iPod)\b/.exec(s)
  if (ios) out.engine = 'WebKit'
  else if (/Gecko\/\d/.test(s) && /Firefox/.test(s)) out.engine = 'Gecko'
  else if (/Chrome\/|Chromium/.test(s)) out.engine = 'Blink'
  else if (/AppleWebKit/.test(s)) out.engine = 'WebKit'
  else if (/Trident/.test(s)) out.engine = 'Trident'

  let m: RegExpExecArray | null
  if (ios) {
    out.os = ios[1] === 'iPad' ? 'iPadOS' : 'iOS'
    m = /OS (\d+[_\d]*)/.exec(s)
    out.osVersion = m ? m[1].replace(/_/g, '.') : ''
  } else if ((m = /Android ([\d.]+)/.exec(s))) {
    out.os = 'Android'
    out.osVersion = m[1]
  } else if ((m = /Windows NT ([\d.]+)/.exec(s))) {
    out.os = 'Windows'
    out.osVersion = WINDOWS[m[1]] ?? m[1]
  } else if ((m = /Mac OS X ([\d_.]+)/.exec(s))) {
    out.os = 'macOS'
    // Safari and Chrome freeze this at 10.15.7, so it is not the real version.
    out.osVersion = m[1].replace(/_/g, '.')
  } else if (/CrOS/.test(s)) out.os = 'ChromeOS'
  else if (/Linux/.test(s)) out.os = 'Linux'

  if (!out.bot) {
    if (/iPad|Tablet/.test(s) || (/Android/.test(s) && !/Mobile/.test(s))) out.device = 'Tablet'
    else if (/Mobi|iPhone|iPod|Android/.test(s)) out.device = 'Mobile'
    else if (out.os !== 'Unknown') out.device = 'Desktop'
  }
  return out
}

/** Example strings for trying the parser. */
export const SAMPLE_UAS: { name: string; ua: string }[] = [
  { name: 'Chrome on Windows', ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36' },
  { name: 'Safari on iPhone', ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1' },
  { name: 'Firefox on Linux', ua: 'Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0' },
  { name: 'Edge on macOS', ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0' },
  { name: 'Samsung on Android', ua: 'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36' },
  { name: 'Googlebot', ua: 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)' },
  { name: 'curl', ua: 'curl/8.7.1' },
]
