import clsx from 'clsx'
import { useMemo } from 'react'
import {
  BITS,
  classify,
  expandIPv6,
  formatAddress,
  formatCidr,
  formatCount,
  ipv4Class,
  parseCidr,
  parseRange,
  rangeToCidrs,
  splitSubnet,
  subnetInfo,
  type Cidr,
} from '../../../core/net/ip.ts'
import { SUBNET_MODES, type SubnetState } from '../../../core/types.ts'
import { Slider, SwatchList, Toggle } from '../../components/controls.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import type { ToolProps } from '../types.ts'
import { Glyph, optionSection, Stat } from '../text/kit.tsx'
import { GroupHeading, rowsText, ValueRows, type ValueRow } from './ValueRows.tsx'

const MODE_INFO = {
  cidr: { name: 'Subnet', glyph: '/24', hint: 'CIDR block' },
  range: { name: 'Range to CIDR', glyph: 'a–b' },
} as const

const BLOCKS = [
  { value: '10.0.0.0/8', name: 'Private, 10/8' },
  { value: '172.16.0.0/12', name: 'Private, 172.16/12' },
  { value: '192.168.0.0/16', name: 'Private, 192.168/16' },
  { value: '100.64.0.0/10', name: 'Carrier-grade NAT' },
  { value: '169.254.0.0/16', name: 'Link-local' },
  { value: 'fd00::/8', name: 'IPv6 unique local' },
  { value: '2001:db8::/32', name: 'IPv6 documentation' },
  { value: 'fe80::/10', name: 'IPv6 link-local' },
]

/** Split listings stop here; the count still shows the full number. */
const SPLIT_LIMIT = 256

type Result =
  | { kind: 'cidr'; cidr: Cidr; rows: ValueRow[]; split: { rows: string[]; count: bigint } | null }
  | { kind: 'range'; blocks: Cidr[]; total: bigint }

function compute(s: SubnetState): Result {
  if (s.mode === 'range') {
    const blocks = rangeToCidrs(...parseRange(s.range))
    const total = blocks.reduce((n, b) => n + (1n << BigInt(BITS[b.version] - b.prefix)), 0n)
    return { kind: 'range', blocks, total }
  }
  const cidr = parseCidr(s.cidr)
  const info = subnetInfo(cidr)
  const { version } = cidr
  const fmt = (value: bigint) => formatAddress({ version, value })
  const net = { version, address: info.network, prefix: info.prefix }
  const rows: ValueRow[] =
    version === 4
      ? [
          { label: 'Network', value: formatCidr(net) },
          { label: 'Netmask', value: fmt(info.mask) },
          { label: 'Wildcard', value: fmt(info.wildcard), hint: 'ACL mask' },
          { label: 'First host', value: fmt(info.firstUsable) },
          { label: 'Last host', value: fmt(info.lastUsable) },
          { label: 'Broadcast', value: info.prefix >= 31 ? 'none' : fmt(info.last), noCopy: info.prefix >= 31 },
          { label: 'Addresses', value: formatCount(info.total), noCopy: true },
          { label: 'Usable hosts', value: formatCount(info.usable), noCopy: true, hint: info.prefix === 31 ? 'point-to-point (RFC 3021)' : undefined },
          { label: 'Type', value: classify({ version, value: info.network }), noCopy: true },
          { label: 'Class', value: ipv4Class(info.network), noCopy: true, hint: 'classful, historic' },
        ]
      : [
          { label: 'Network', value: formatCidr(net) },
          { label: 'Expanded', value: expandIPv6(info.network) },
          { label: 'First address', value: fmt(info.network) },
          { label: 'Last address', value: fmt(info.last) },
          { label: 'Addresses', value: formatCount(info.total), noCopy: true },
          ...(info.prefix <= 64 ? [{ label: '/64 networks', value: formatCount(1n << BigInt(64 - info.prefix)), noCopy: true }] : []),
          { label: 'Type', value: classify({ version, value: info.network }), noCopy: true },
        ]

  let split = null
  if (s.split) {
    const prefix = Math.min(Math.max(s.splitPrefix, cidr.prefix), BITS[version])
    const { subnets, count } = splitSubnet(cidr, prefix, SPLIT_LIMIT)
    split = {
      count,
      rows: subnets.map((n) => {
        const sub = subnetInfo({ version, address: n, prefix })
        return `${formatCidr({ version, address: n, prefix })}  ${fmt(sub.firstUsable)} – ${fmt(sub.lastUsable)}`
      }),
    }
  }
  return { kind: 'cidr', cidr, rows, split }
}

/**
 * IPv4 and IPv6 subnets: what a CIDR block covers, splitting it into smaller
 * blocks, and the fewest blocks that cover an address range.
 */
export function SubnetTool({ state, onChange }: ToolProps<'subnet'>) {
  const set = <K extends keyof SubnetState>(k: K, v: SubnetState[K]) => onChange({ ...state, [k]: v })
  const result = useMemo(() => {
    try {
      return { value: compute(state), error: null }
    } catch (err) {
      return { value: null, error: { message: err instanceof Error ? err.message : String(err) } }
    }
  }, [state])
  const r = result.value
  const isCidr = state.mode === 'cidr'
  const cidr = r?.kind === 'cidr' ? r.cidr : null

  const outputText = !r
    ? ''
    : r.kind === 'range'
      ? r.blocks.map(formatCidr).join('\n')
      : [rowsText(r.rows), ...(r.split ? ['', `Split into ${r.split.rows.length < Number(r.split.count) ? `${r.split.rows.length} of ` : ''}${formatCount(r.split.count)} subnets:`, ...r.split.rows] : [])].join('\n')

  const input = (
    <div className="flex min-h-64 flex-1 flex-col gap-4 bg-sunken p-4">
      <input
        aria-label={isCidr ? 'CIDR block' : 'Address range'}
        value={isCidr ? state.cidr : state.range}
        onChange={(e) => set(isCidr ? 'cidr' : 'range', e.target.value)}
        placeholder={isCidr ? '192.168.1.0/24' : '10.0.0.5 - 10.0.0.70'}
        spellCheck={false}
        autoComplete="off"
        className="h-12 w-full rounded-float border border-line bg-panel px-4 font-mono text-[15px] outline-none focus:border-mute/50"
      />
      <p className="m-0 text-[12px] leading-relaxed text-mute">
        {isCidr
          ? 'An address with a prefix (10.1.2.3/20), a dotted netmask (10.1.2.3 255.255.240.0) or an IPv6 block (2001:db8::/48).'
          : 'Two addresses separated by a dash or a space, both IPv4 or both IPv6.'}
      </p>
      {cidr?.version === 4 && <BitBar cidr={cidr} />}
      {r?.kind === 'cidr' && subnetInfo(r.cidr).hostBitsSet && (
        <p className="m-0 text-[12px] text-mute">
          {formatAddress({ version: r.cidr.version, value: r.cidr.address })} has host bits set; the block starts at {r.rows[0].value}.
        </p>
      )}
    </div>
  )

  return (
    <TextTool
      toolId="subnet"
      docName={state.name}
      fallbackName={isCidr ? 'subnet' : 'cidrs'}
      extension="txt"
      inputView={input}
      inputLabel={isCidr ? 'Block' : 'Range'}
      inputMeta={cidr ? `IPv${cidr.version} · /${cidr.prefix}` : null}
      outputLabel={isCidr ? 'Subnet' : 'CIDR blocks'}
      outputMeta={r?.kind === 'range' ? `${r.blocks.length} ${r.blocks.length === 1 ? 'block' : 'blocks'} · ${formatCount(r.total)} addresses` : null}
      outputText={outputText}
      error={result.error}
      output={
        r?.kind === 'cidr' ? (
          <>
            <ValueRows rows={r.rows} />
            {r.split && (
              <>
                <GroupHeading>
                  {formatCount(r.split.count)} × /{Math.max(state.splitPrefix, r.cidr.prefix)}
                  {r.split.rows.length < Number(r.split.count) && <span className="ml-2 font-normal text-mute">first {r.split.rows.length} shown</span>}
                </GroupHeading>
                <NumberedList items={r.split.rows} />
              </>
            )}
          </>
        ) : r?.kind === 'range' ? (
          <NumberedList items={r.blocks.map(formatCidr)} />
        ) : null
      }
      left={[
        optionSection({
          id: 'mode',
          title: 'Mode',
          value: state.mode,
          options: SUBNET_MODES.map((m) => ({ value: m, ...MODE_INFO[m] })),
          onChange: (v) => set('mode', v),
        }),
        ...(isCidr
          ? [
              {
                id: 'blocks',
                title: 'Common blocks',
                controls: 1,
                content: (
                  <SwatchList
                    label="Common blocks"
                    value={state.cidr.trim()}
                    onChange={(v) => set('cidr', v)}
                    options={BLOCKS.map((b) => ({ value: b.value, name: b.name, swatch: <Glyph text={b.value.includes(':') ? 'v6' : 'v4'} /> }))}
                  />
                ),
              },
            ]
          : []),
      ]}
      right={
        isCidr
          ? [
              {
                id: 'split',
                title: 'Split',
                controls: 2,
                content: (
                  <>
                    <Toggle label="Split into smaller subnets" checked={state.split} onChange={(v) => set('split', v)} />
                    {state.split && cidr && cidr.prefix < BITS[cidr.version] && (
                      <Slider
                        id="subnet-split"
                        label="New prefix length"
                        value={Math.min(Math.max(state.splitPrefix, cidr.prefix), BITS[cidr.version])}
                        min={cidr.prefix}
                        max={Math.min(BITS[cidr.version], cidr.prefix + 16)}
                        step={1}
                        onChange={(v) => set('splitPrefix', v)}
                      />
                    )}
                  </>
                ),
              },
            ]
          : r?.kind === 'range'
            ? [
                {
                  id: 'summary',
                  title: 'Summary',
                  controls: 0,
                  content: (
                    <>
                      <Stat label="Blocks" value={r.blocks.length} />
                      <Stat label="Addresses" value={formatCount(r.total)} />
                    </>
                  ),
                },
              ]
            : []
      }
    />
  )
}

/** 32 cells, network bits filled and host bits hollow, with each octet's value under its group. */
function BitBar({ cidr }: { cidr: Cidr }) {
  const octets = [24n, 16n, 8n, 0n].map((s) => Number((cidr.address >> s) & 0xffn))
  return (
    <div className="flex flex-col gap-2" aria-label={`${cidr.prefix} network bits, ${32 - cidr.prefix} host bits`} role="img">
      <div className="flex gap-2">
        {octets.map((value, octet) => (
          <div key={octet} className="flex min-w-0 flex-1 flex-col items-center gap-1">
            <div className="flex w-full gap-px">
              {Array.from({ length: 8 }, (_, i) => {
                const n = octet * 8 + i
                return <span key={n} className={clsx('h-4 min-w-0 flex-1 rounded-[3px]', n < cidr.prefix ? 'bg-primary' : 'border border-line bg-panel')} />
              })}
            </div>
            <span className="font-mono text-[12px] tabular-nums">{value}</span>
          </div>
        ))}
      </div>
      <div className="flex justify-between text-[12px] text-mute">
        <span>{cidr.prefix} network bits</span>
        <span>{32 - cidr.prefix} host bits</span>
      </div>
    </div>
  )
}

function NumberedList({ items }: { items: string[] }) {
  return (
    <ol className="m-0 list-none p-0 font-mono text-[13px] leading-relaxed">
      {items.map((item, i) => (
        <li key={i} className="flex gap-4 border-b border-line px-4 py-1.5 last:border-b-0">
          <span className="w-8 shrink-0 text-right text-mute tabular-nums select-none">{i + 1}</span>
          <span className="min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere] select-all">{item}</span>
        </li>
      ))}
    </ol>
  )
}
