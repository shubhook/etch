// The capture browser loads whatever URL it is given, so it must not be
// pointed at the machine it runs on or at a private network. Public http(s)
// pages only.

import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'

export class InputError extends Error {}

export async function checkPublicUrl(raw: string): Promise<URL> {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw new InputError(`Not a URL: ${raw}`)
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new InputError('Only http and https URLs can be captured.')
  if (url.username || url.password) throw new InputError('URLs with credentials are not allowed.')
  const host = url.hostname.replace(/^\[|\]$/g, '')
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new InputError(`${host} is not a public host.`)
  }
  const addresses = isIP(host) ? [host] : (await lookup(host, { all: true }).catch(() => [])).map((a) => a.address)
  if (!addresses.length) throw new InputError(`Could not resolve ${host}.`)
  const bad = addresses.find(isPrivateAddress)
  if (bad) throw new InputError(`${host} resolves to a private address (${bad}).`)
  return url
}

export function isPrivateAddress(ip: string): boolean {
  if (ip.includes(':')) {
    const v = ip.toLowerCase()
    if (v === '::' || v === '::1') return true
    const mapped = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/)
    if (mapped) return isPrivateAddress(mapped[1])
    return /^(fc|fd|fe8|fe9|fea|feb)/.test(v)
  }
  const [a, b] = ip.split('.').map(Number)
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  )
}
