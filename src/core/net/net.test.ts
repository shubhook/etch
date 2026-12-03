import { describe, expect, it } from 'vitest'
import { chmodCommand, parseMode, toChmodSymbolic, toOctal, toSymbolic } from './chmod.ts'
import {
  classify,
  embeddedIPv4,
  expandIPv6,
  formatCidr,
  formatIPv4,
  formatIPv6,
  parseAnyAddress,
  parseCidr,
  parseIPv6,
  parseRange,
  rangeToCidrs,
  reverseDns,
  splitSubnet,
  subnetInfo,
  toBinary,
} from './ip.ts'

describe('IPv6 text forms', () => {
  it('compresses per RFC 5952', () => {
    expect(formatIPv6(parseIPv6('2001:0db8:0000:0000:0000:ff00:0042:8329'))).toBe('2001:db8::ff00:42:8329')
    expect(formatIPv6(parseIPv6('2001:db8:0:0:1:0:0:1'))).toBe('2001:db8::1:0:0:1') // first of equal runs
    expect(formatIPv6(parseIPv6('2001:db8:0:1:1:1:1:1'))).toBe('2001:db8:0:1:1:1:1:1') // a single zero group stays
    expect(formatIPv6(0n)).toBe('::')
    expect(formatIPv6(1n)).toBe('::1')
  })
  it('reads IPv4 tails, brackets and zones', () => {
    expect(formatIPv6(parseIPv6('::ffff:192.168.1.1'))).toBe('::ffff:c0a8:101')
    expect(embeddedIPv4({ version: 6, value: parseIPv6('::ffff:192.168.1.1') })).toBe('192.168.1.1')
    expect(formatIPv6(parseIPv6('[fe80::1%eth0]'))).toBe('fe80::1')
    expect(expandIPv6(parseIPv6('2001:db8::1'))).toBe('2001:0db8:0000:0000:0000:0000:0000:0001')
  })
  it('rejects bad input', () => {
    expect(() => parseIPv6('1::2::3')).toThrow()
    expect(() => parseIPv6('1:2:3:4:5:6:7')).toThrow()
    expect(() => parseIPv6('12345::')).toThrow()
    expect(() => parseCidr('192.168.01.1/24')).toThrow()
    expect(() => parseCidr('10.0.0.0/33')).toThrow()
    expect(() => parseCidr('10.0.0.0 255.0.255.0')).toThrow()
  })
})

describe('subnets', () => {
  it('computes an IPv4 /24', () => {
    const info = subnetInfo(parseCidr('192.168.1.130/24'))
    expect(formatIPv4(info.network)).toBe('192.168.1.0')
    expect(formatIPv4(info.last)).toBe('192.168.1.255')
    expect(formatIPv4(info.mask)).toBe('255.255.255.0')
    expect(formatIPv4(info.wildcard)).toBe('0.0.0.255')
    expect(info.usable).toBe(254n)
    expect(formatIPv4(info.firstUsable)).toBe('192.168.1.1')
    expect(info.hostBitsSet).toBe(true)
  })
  it('handles /31, /32, /0 and dotted masks', () => {
    expect(subnetInfo(parseCidr('10.0.0.0/31')).usable).toBe(2n)
    expect(subnetInfo(parseCidr('10.0.0.7')).usable).toBe(1n)
    expect(subnetInfo(parseCidr('0.0.0.0/0')).total).toBe(4294967296n)
    expect(parseCidr('10.1.2.3 255.255.240.0').prefix).toBe(20)
    expect(parseCidr('10.1.2.3/255.255.255.192').prefix).toBe(26)
  })
  it('computes IPv6 blocks', () => {
    const info = subnetInfo(parseCidr('2001:db8:abcd:12::1/48'))
    expect(formatIPv6(info.network)).toBe('2001:db8:abcd::')
    expect(formatIPv6(info.last)).toBe('2001:db8:abcd:ffff:ffff:ffff:ffff:ffff')
    expect(info.total).toBe(1n << 80n)
  })
  it('splits', () => {
    const { subnets, count } = splitSubnet(parseCidr('10.0.0.0/24'), 26)
    expect(count).toBe(4n)
    expect(subnets.map(formatIPv4)).toEqual(['10.0.0.0', '10.0.0.64', '10.0.0.128', '10.0.0.192'])
    expect(splitSubnet(parseCidr('10.0.0.0/8'), 30, 10).subnets).toHaveLength(10)
  })
})

describe('range to CIDR', () => {
  it('finds the minimal cover', () => {
    const [a, b] = parseRange('10.0.0.5 - 10.0.0.70')
    expect(rangeToCidrs(a, b).map(formatCidr)).toEqual(['10.0.0.5/32', '10.0.0.6/31', '10.0.0.8/29', '10.0.0.16/28', '10.0.0.32/27', '10.0.0.64/30', '10.0.0.68/31', '10.0.0.70/32'])
    const [c, d] = parseRange('0.0.0.0 255.255.255.255')
    expect(rangeToCidrs(c, d).map(formatCidr)).toEqual(['0.0.0.0/0'])
    const [e, f] = parseRange('2001:db8:: - 2001:db8::ff')
    expect(rangeToCidrs(e, f).map(formatCidr)).toEqual(['2001:db8::/120'])
  })
  it('rejects mixed and reversed ranges', () => {
    expect(() => rangeToCidrs(...parseRange('10.0.0.9 - 10.0.0.1'))).toThrow()
    expect(() => rangeToCidrs(...parseRange('10.0.0.1 - ::1'))).toThrow()
  })
})

describe('address conversion', () => {
  it('reads integers and hex', () => {
    expect(formatIPv4(parseAnyAddress('3232235777').value)).toBe('192.168.1.1')
    expect(formatIPv4(parseAnyAddress('0xC0A80101').value)).toBe('192.168.1.1')
    expect(parseAnyAddress('4294967296').version).toBe(6)
  })
  it('formats binary and reverse DNS', () => {
    const a = parseAnyAddress('192.168.1.1')
    expect(toBinary(a)).toBe('11000000.10101000.00000001.00000001')
    expect(reverseDns(a)).toBe('1.1.168.192.in-addr.arpa')
    expect(reverseDns(parseAnyAddress('2001:db8::567:89ab'))).toBe('b.a.9.8.7.6.5.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.8.b.d.0.1.0.0.2.ip6.arpa')
  })
  it('classifies', () => {
    expect(classify(parseAnyAddress('10.2.3.4'))).toMatch(/Private/)
    expect(classify(parseAnyAddress('100.70.0.1'))).toMatch(/NAT/)
    expect(classify(parseAnyAddress('8.8.8.8'))).toBe('Public')
    expect(classify(parseAnyAddress('fe80::1'))).toBe('Link-local')
    expect(classify(parseAnyAddress('::1'))).toBe('Loopback')
    expect(classify(parseAnyAddress('2606:4700::1111'))).toBe('Global unicast')
  })
})

describe('chmod', () => {
  it('converts both ways', () => {
    expect(toSymbolic(0o755)).toBe('rwxr-xr-x')
    expect(toSymbolic(0o4755)).toBe('rwsr-xr-x')
    expect(toSymbolic(0o1777)).toBe('rwxrwxrwt')
    expect(toSymbolic(0o2644)).toBe('rw-r-Sr--')
    expect(parseMode('rwxr-xr-x')).toBe(0o755)
    expect(parseMode('-rw-r--r--')).toBe(0o644)
    expect(parseMode('drwxrwxrwt')).toBe(0o1777)
    expect(parseMode('0644')).toBe(0o644)
    expect(parseMode('4755')).toBe(0o4755)
    expect(toOctal(0o644)).toBe('644')
    expect(toOctal(0o4755)).toBe('4755')
    expect(() => parseMode('798')).toThrow()
  })
  it('writes commands', () => {
    expect(toChmodSymbolic(0o755)).toBe('u=rwx,go=rx')
    expect(toChmodSymbolic(0o777)).toBe('a=rwx')
    expect(toChmodSymbolic(0o640)).toBe('u=rw,g=r,o=')
    expect(chmodCommand(0o755, 'deploy.sh')).toBe('chmod 755 deploy.sh')
    expect(chmodCommand(0o700, "my file's", { recursive: true })).toBe(`chmod -R 700 'my file'\\''s'`)
  })
})
