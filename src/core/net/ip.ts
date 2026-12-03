// IPv4 and IPv6 addresses as bigints: parsing, formatting, subnets, ranges.
// Pure functions, no DOM, so they run the same in a CLI or a test.

export type IpVersion = 4 | 6

export interface Address {
  version: IpVersion
  value: bigint
}

export const BITS: Record<IpVersion, number> = { 4: 32, 6: 128 }

const max = (v: IpVersion) => (1n << BigInt(BITS[v])) - 1n

// ---- parsing ----

export function parseIPv4(text: string): bigint {
  const parts = text.trim().split('.')
  if (parts.length !== 4) throw new Error(`"${text.trim()}" is not an IPv4 address (expected four numbers like 192.168.1.10).`)
  let value = 0n
  for (const p of parts) {
    // Leading zeros are rejected: some systems read them as octal.
    if (!/^(0|[1-9]\d{0,2})$/.test(p) || Number(p) > 255) throw new Error(`"${p}" is not a valid IPv4 octet (0–255, no leading zeros).`)
    value = (value << 8n) | BigInt(p)
  }
  return value
}

export function parseIPv6(text: string): bigint {
  let s = text.trim()
  if (s.startsWith('[') && s.endsWith(']')) s = s.slice(1, -1)
  // A zone id ("%eth0") names an interface, not part of the address.
  s = s.replace(/%[\w.-]+$/, '')
  if (!s.includes(':')) throw new Error(`"${text.trim()}" is not an IPv6 address.`)

  // An IPv4 tail ("::ffff:192.168.1.1") stands for the last two groups.
  let tail: number[] = []
  const v4 = /(?:^|:)(\d+\.\d+\.\d+\.\d+)$/.exec(s)
  if (v4) {
    const n = parseIPv4(v4[1])
    tail = [Number(n >> 16n), Number(n & 0xffffn)]
    s = s.slice(0, s.length - v4[1].length)
    if (s.endsWith(':') && !s.endsWith('::')) s = s.slice(0, -1)
  }

  const halves = s.split('::')
  if (halves.length > 2) throw new Error('An IPv6 address can use "::" only once.')
  const groups = (h: string) => (h === '' ? [] : h.split(':'))
  const head = groups(halves[0])
  const rest = halves.length === 2 ? groups(halves[1]) : []
  for (const g of [...head, ...rest]) {
    if (!/^[0-9a-f]{1,4}$/i.test(g)) throw new Error(`"${g}" is not a valid IPv6 group (1–4 hex digits).`)
  }
  const want = 8 - tail.length
  const missing = want - head.length - rest.length
  if (halves.length === 1 ? missing !== 0 : missing < 1) {
    throw new Error(`An IPv6 address has 8 groups; this one has ${head.length + rest.length + tail.length}.`)
  }
  const all = [...head.map((g) => parseInt(g, 16)), ...Array<number>(halves.length === 2 ? missing : 0).fill(0), ...rest.map((g) => parseInt(g, 16)), ...tail]
  return all.reduce((acc, g) => (acc << 16n) | BigInt(g), 0n)
}

/** An IPv4 or IPv6 address in its usual text form. */
export function parseAddress(text: string): Address {
  const s = text.trim()
  if (!s) throw new Error('Enter an IP address.')
  return s.includes(':') ? { version: 6, value: parseIPv6(s) } : { version: 4, value: parseIPv4(s) }
}

/**
 * Also accepts a plain integer ("3232235777"), hex ("0xC0A80101") or a
 * binary string ("0b1100…"). Values that fit in 32 bits are read as IPv4.
 */
export function parseAnyAddress(text: string): Address {
  const s = text.trim().replace(/_/g, '')
  let n: bigint | null = null
  if (/^\d+$/.test(s)) n = BigInt(s)
  else if (/^0x[0-9a-f]+$/i.test(s)) n = BigInt(s)
  else if (/^0b[01]+$/i.test(s)) n = BigInt(s)
  if (n === null) return parseAddress(text)
  if (n <= max(4)) return { version: 4, value: n }
  if (n <= max(6)) return { version: 6, value: n }
  throw new Error('The number is larger than any IPv6 address (2^128 − 1).')
}

// ---- formatting ----

export function formatIPv4(value: bigint): string {
  return [24n, 16n, 8n, 0n].map((s) => String((value >> s) & 0xffn)).join('.')
}

function groups6(value: bigint): number[] {
  return Array.from({ length: 8 }, (_, i) => Number((value >> BigInt(112 - 16 * i)) & 0xffffn))
}

/** RFC 5952: lowercase, no leading zeros, the longest run of 2+ zero groups as "::". */
export function formatIPv6(value: bigint): string {
  const g = groups6(value)
  let best = -1
  let bestLen = 1
  for (let i = 0; i < 8; ) {
    if (g[i] !== 0) {
      i++
      continue
    }
    let j = i
    while (j < 8 && g[j] === 0) j++
    if (j - i > bestLen) {
      best = i
      bestLen = j - i
    }
    i = j
  }
  const hex = g.map((x) => x.toString(16))
  if (best < 0) return hex.join(':')
  return `${hex.slice(0, best).join(':')}::${hex.slice(best + bestLen).join(':')}`
}

/** All eight groups, four digits each. */
export function expandIPv6(value: bigint): string {
  return groups6(value)
    .map((x) => x.toString(16).padStart(4, '0'))
    .join(':')
}

export function formatAddress({ version, value }: Address): string {
  return version === 4 ? formatIPv4(value) : formatIPv6(value)
}

export function toBinary({ version, value }: Address): string {
  const bits = value.toString(2).padStart(BITS[version], '0')
  const size = version === 4 ? 8 : 16
  return bits.match(new RegExp(`.{${size}}`, 'g'))!.join(version === 4 ? '.' : ':')
}

export function toHex({ version, value }: Address): string {
  return `0x${value.toString(16).padStart(BITS[version] / 4, '0')}`
}

/** The PTR name for reverse DNS. */
export function reverseDns({ version, value }: Address): string {
  if (version === 4) return `${formatIPv4(value).split('.').reverse().join('.')}.in-addr.arpa`
  return `${value.toString(16).padStart(32, '0').split('').reverse().join('.')}.ip6.arpa`
}

/** The IPv4 address inside an IPv4-mapped IPv6 address (::ffff:a.b.c.d), if any. */
export function embeddedIPv4({ version, value }: Address): string | null {
  if (version !== 6 || value >> 32n !== 0xffffn) return null
  return formatIPv4(value & 0xffffffffn)
}

// ---- classification ----

interface Block {
  version: IpVersion
  network: string
  prefix: number
  label: string
}

/** Special-purpose blocks (RFC 6890 and friends), most specific first. */
const BLOCKS: Block[] = (
  [
    [4, '0.0.0.0', 8, 'This network'],
    [4, '127.0.0.0', 8, 'Loopback'],
    [4, '10.0.0.0', 8, 'Private (RFC 1918)'],
    [4, '172.16.0.0', 12, 'Private (RFC 1918)'],
    [4, '192.168.0.0', 16, 'Private (RFC 1918)'],
    [4, '100.64.0.0', 10, 'Carrier-grade NAT (RFC 6598)'],
    [4, '169.254.0.0', 16, 'Link-local'],
    [4, '192.0.2.0', 24, 'Documentation (TEST-NET-1)'],
    [4, '198.51.100.0', 24, 'Documentation (TEST-NET-2)'],
    [4, '203.0.113.0', 24, 'Documentation (TEST-NET-3)'],
    [4, '198.18.0.0', 15, 'Benchmarking'],
    [4, '255.255.255.255', 32, 'Broadcast'],
    [4, '224.0.0.0', 4, 'Multicast'],
    [4, '240.0.0.0', 4, 'Reserved'],
    [6, '::', 128, 'Unspecified'],
    [6, '::1', 128, 'Loopback'],
    [6, '::ffff:0:0', 96, 'IPv4-mapped'],
    [6, '64:ff9b::', 96, 'IPv4/IPv6 translation (NAT64)'],
    [6, '2001:db8::', 32, 'Documentation'],
    [6, '2002::', 16, '6to4'],
    [6, 'fc00::', 7, 'Unique local (private)'],
    [6, 'fe80::', 10, 'Link-local'],
    [6, 'ff00::', 8, 'Multicast'],
    [6, '2000::', 3, 'Global unicast'],
  ] as const
).map(([version, network, prefix, label]) => ({ version, network, prefix, label }))

export function classify(addr: Address): string {
  for (const b of BLOCKS) {
    if (b.version !== addr.version) continue
    const net = b.version === 4 ? parseIPv4(b.network) : parseIPv6(b.network)
    if ((addr.value & maskOf(b.version, b.prefix)) === net) return b.label
  }
  return addr.version === 4 ? 'Public' : 'Reserved'
}

/** Historic classful network class, still asked about in exams and old configs. */
export function ipv4Class(value: bigint): 'A' | 'B' | 'C' | 'D' | 'E' {
  const first = Number(value >> 24n)
  return first < 128 ? 'A' : first < 192 ? 'B' : first < 224 ? 'C' : first < 240 ? 'D' : 'E'
}

// ---- subnets ----

export function maskOf(version: IpVersion, prefix: number): bigint {
  const bits = BITS[version]
  return prefix === 0 ? 0n : (max(version) >> BigInt(bits - prefix)) << BigInt(bits - prefix)
}

export interface Cidr {
  version: IpVersion
  /** The address as typed; it may have host bits set. */
  address: bigint
  prefix: number
}

/** "10.1.2.3/24", "10.1.2.3 255.255.255.0", "2001:db8::/48". No prefix means a single address. */
export function parseCidr(text: string): Cidr {
  const s = text.trim()
  if (!s) throw new Error('Enter an address with a prefix, like 192.168.1.0/24.')
  const m = /^(\S+?)\s*(?:\/\s*(\S+)|\s+(\d+\.\d+\.\d+\.\d+))?$/.exec(s)
  if (!m) throw new Error(`Couldn't read "${s}". Try 192.168.1.0/24 or 2001:db8::/48.`)
  const addr = parseAddress(m[1])
  const bits = BITS[addr.version]
  let prefix = bits
  if (m[2] !== undefined) {
    if (/^\d+\.\d+\.\d+\.\d+$/.test(m[2]) && addr.version === 4) prefix = prefixFromMask(parseIPv4(m[2]))
    else if (/^\d{1,3}$/.test(m[2]) && Number(m[2]) <= bits) prefix = Number(m[2])
    else throw new Error(`The prefix must be a number from 0 to ${bits}.`)
  } else if (m[3] !== undefined) {
    if (addr.version !== 4) throw new Error('A dotted netmask only works with IPv4.')
    prefix = prefixFromMask(parseIPv4(m[3]))
  }
  return { version: addr.version, address: addr.value, prefix }
}

/** 255.255.255.0 → 24. Throws for masks with gaps (255.0.255.0). */
export function prefixFromMask(mask: bigint): number {
  for (let p = 0; p <= 32; p++) if (maskOf(4, p) === mask) return p
  throw new Error(`${formatIPv4(mask)} is not a valid netmask (the 1 bits must be contiguous).`)
}

export interface SubnetInfo {
  version: IpVersion
  prefix: number
  network: bigint
  /** The last address in the block (IPv4 broadcast). */
  last: bigint
  mask: bigint
  /** Inverse mask, as used in Cisco ACLs. */
  wildcard: bigint
  total: bigint
  /** Addresses you can give to hosts. */
  usable: bigint
  firstUsable: bigint
  lastUsable: bigint
  hostBitsSet: boolean
}

export function subnetInfo({ version, address, prefix }: Cidr): SubnetInfo {
  const mask = maskOf(version, prefix)
  const network = address & mask
  const wildcard = max(version) ^ mask
  const last = network | wildcard
  const total = wildcard + 1n
  const hostBits = BITS[version] - prefix
  // IPv4 reserves the network and broadcast addresses, except on /31 point-to-point
  // links (RFC 3021) and /32 single hosts. IPv6 has no broadcast address.
  const reserved = version === 4 && hostBits >= 2
  return {
    version,
    prefix,
    network,
    last,
    mask,
    wildcard,
    total,
    usable: reserved ? total - 2n : total,
    firstUsable: reserved ? network + 1n : network,
    lastUsable: reserved ? last - 1n : last,
    hostBitsSet: (address & wildcard) !== 0n,
  }
}

/** The subnets of `cidr` with the longer prefix `newPrefix`, up to `limit` of them. */
export function splitSubnet(cidr: Cidr, newPrefix: number, limit = 256): { subnets: bigint[]; count: bigint } {
  const { version, prefix } = cidr
  if (newPrefix < prefix || newPrefix > BITS[version]) throw new Error(`Pick a prefix from /${prefix} to /${BITS[version]}.`)
  const network = cidr.address & maskOf(version, prefix)
  const count = 1n << BigInt(newPrefix - prefix)
  const step = 1n << BigInt(BITS[version] - newPrefix)
  const shown = count < BigInt(limit) ? Number(count) : limit
  return { subnets: Array.from({ length: shown }, (_, i) => network + BigInt(i) * step), count }
}

/** The smallest list of CIDR blocks that exactly covers start..end (inclusive). */
export function rangeToCidrs(start: Address, end: Address, limit = 1024): Cidr[] {
  if (start.version !== end.version) throw new Error('Both ends of the range must be the same IP version.')
  const { version } = start
  let lo = start.value
  const hi = end.value
  if (lo > hi) throw new Error('The start address is after the end address.')
  const bits = BITS[version]
  const out: Cidr[] = []
  while (lo <= hi) {
    // The largest block that starts at `lo` (aligned) and doesn't pass `hi`.
    let size = bits
    while (size > 0) {
      const next = size - 1
      const blockMask = maskOf(version, next)
      const blockEnd = lo | (max(version) ^ blockMask)
      if ((lo & blockMask) !== lo || blockEnd > hi) break
      size = next
    }
    out.push({ version, address: lo, prefix: size })
    if (out.length > limit) throw new Error(`That range needs more than ${limit} blocks.`)
    lo += 1n << BigInt(bits - size)
  }
  return out
}

/** Parses "a - b", "a – b" or "a b" into two addresses. */
export function parseRange(text: string): [Address, Address] {
  const parts = text.trim().split(/\s*[-–—]\s*|\s+/).filter(Boolean)
  if (parts.length !== 2) throw new Error('Enter a range as two addresses, like 10.0.0.5 - 10.0.0.70.')
  return [parseAddress(parts[0]), parseAddress(parts[1])]
}

export function formatCidr({ version, address, prefix }: Cidr): string {
  return `${formatAddress({ version, value: address })}/${prefix}`
}

/** 4294967296 → "4,294,967,296"; huge IPv6 counts → "2^64". */
export function formatCount(n: bigint): string {
  if (n < 10n ** 15n) return n.toLocaleString('en-US')
  const exp = n.toString(2).length - 1
  return 1n << BigInt(exp) === n ? `2^${exp}` : `≈ ${n.toString().slice(0, 4)}…e${n.toString().length - 1}`
}
