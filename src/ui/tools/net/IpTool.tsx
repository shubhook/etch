import { useMemo } from 'react'
import {
  classify,
  embeddedIPv4,
  expandIPv6,
  formatAddress,
  formatIPv6,
  parseAnyAddress,
  reverseDns,
  toBinary,
  toHex,
  type Address,
} from '../../../core/net/ip.ts'
import { IP_TARGETS, type IpState } from '../../../core/types.ts'
import { TextTool } from '../../components/TextTool.tsx'
import type { ToolProps } from '../types.ts'
import { optionSection } from '../text/kit.tsx'
import { GroupHeading, ValueRows, type ValueRow } from './ValueRows.tsx'

type Target = IpState['target']

const TARGET_INFO: Record<Target, { name: string; glyph: string }> = {
  all: { name: 'All formats', glyph: '*' },
  compressed: { name: 'Standard form', glyph: '::' },
  expanded: { name: 'Expanded IPv6', glyph: '0000' },
  decimal: { name: 'Integer', glyph: '123' },
  hex: { name: 'Hex', glyph: '0x' },
  binary: { name: 'Binary', glyph: '01' },
  mapped: { name: 'IPv4-mapped IPv6', glyph: 'ffff' },
  reverse: { name: 'Reverse DNS (PTR)', glyph: 'PTR' },
}

/** IPv4 as ::ffff:a.b.c.d; IPv6 stays as it is. */
function mapped(a: Address): string {
  return a.version === 4 ? `::ffff:${formatAddress(a)}` : formatIPv6(a.value)
}

function convert(a: Address, target: Exclude<Target, 'all'>): string {
  switch (target) {
    case 'compressed':
      return formatAddress(a)
    case 'expanded':
      return a.version === 6 ? expandIPv6(a.value) : expandIPv6((0xffffn << 32n) | a.value)
    case 'decimal':
      return a.value.toString()
    case 'hex':
      return toHex(a)
    case 'binary':
      return toBinary(a)
    case 'mapped':
      return mapped(a)
    case 'reverse':
      return reverseDns(a)
  }
}

function allRows(a: Address): ValueRow[] {
  const v4 = embeddedIPv4(a)
  return [
    { label: a.version === 4 ? 'Dotted decimal' : 'Compressed', value: formatAddress(a) },
    ...(a.version === 6 ? [{ label: 'Expanded', value: expandIPv6(a.value) }] : []),
    { label: 'Integer', value: a.value.toString() },
    { label: 'Hex', value: toHex(a) },
    { label: 'Binary', value: toBinary(a) },
    ...(a.version === 4 ? [{ label: 'IPv4-mapped IPv6', value: mapped(a) }] : []),
    ...(v4 ? [{ label: 'Embedded IPv4', value: v4 }] : []),
    { label: 'Reverse DNS', value: reverseDns(a) },
  ]
}

type Line = { text: string; addr: Address; error?: undefined } | { text: string; addr?: undefined; error: string }

/**
 * Converts IP addresses between forms: dotted or compressed text, integer,
 * hex, binary, IPv4-mapped IPv6 and reverse DNS names. One address per line;
 * integers and 0x hex are read back as addresses too.
 */
export function IpTool({ state, onChange }: ToolProps<'ip'>) {
  const lines = useMemo<Line[]>(
    () =>
      state.input
        .split('\n')
        .map((t) => t.trim())
        .filter(Boolean)
        .map((text) => {
          try {
            return { text, addr: parseAnyAddress(text) }
          } catch (err) {
            return { text, error: err instanceof Error ? err.message : String(err) }
          }
        }),
    [state.input],
  )
  const valid = lines.filter((l) => l.addr)
  const target = state.target

  const outputText =
    target === 'all'
      ? lines.map((l) => (l.addr ? [`# ${l.text}`, ...allRows(l.addr).map((r) => `${r.label}: ${r.value}`)].join('\n') : `# ${l.text}\n${l.error}`)).join('\n\n')
      : lines.map((l) => (l.addr ? convert(l.addr, target) : `# ${l.error}`)).join('\n')

  return (
    <TextTool
      toolId="ip"
      docName={state.name}
      fallbackName="addresses"
      extension="txt"
      input={state.input}
      onInput={(v) => onChange({ ...state, input: v })}
      inputLabel="Addresses"
      inputPlaceholder={'One per line: 192.168.1.1, 2001:db8::1, 3232235777 or 0xC0A80101'}
      inputMeta={lines.length ? `${lines.length} ${lines.length === 1 ? 'address' : 'addresses'}` : null}
      outputLabel={TARGET_INFO[target].name}
      outputMeta={lines.length > valid.length ? `${lines.length - valid.length} not recognized` : null}
      outputText={outputText}
      output={
        target === 'all' ? (
          <div className="flex flex-col">
            {lines.map((l, i) => (
              <section key={i} aria-label={l.text}>
                <GroupHeading>
                  <span className="min-w-0 truncate font-mono">{l.text}</span>
                  {l.addr && (
                    <span className="ml-2 shrink-0 font-normal text-mute">
                      IPv{l.addr.version} · {classify(l.addr)}
                    </span>
                  )}
                </GroupHeading>
                {l.addr ? <ValueRows rows={allRows(l.addr)} /> : <p className="m-0 px-4 py-3 text-[13px] text-del-ink">{l.error}</p>}
              </section>
            ))}
          </div>
        ) : (
          <ol className="m-0 list-none p-0 font-mono text-[13px] leading-relaxed">
            {lines.map((l, i) => (
              <li key={i} className="flex gap-4 border-b border-line px-4 py-1.5 last:border-b-0">
                <span className="min-w-0 flex-1 break-all select-all">
                  {l.addr ? convert(l.addr, target) : <span className="font-sans text-del-ink">{l.text}: {l.error}</span>}
                </span>
              </li>
            ))}
          </ol>
        )
      }
      left={[
        optionSection({
          id: 'target',
          title: 'Convert to',
          value: target,
          options: IP_TARGETS.map((t) => ({ value: t, ...TARGET_INFO[t] })),
          onChange: (v) => onChange({ ...state, target: v }),
        }),
      ]}
    />
  )
}
