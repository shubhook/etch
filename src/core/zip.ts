// A minimal .zip writer: stored entries (no compression), which suits PNGs
// that are already compressed. Pure bytes, so it runs in Node too.

export interface ZipEntry {
  /** Path inside the archive, with "/" between folders. */
  name: string
  data: Uint8Array | string
}

const CRC_TABLE = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()

export function crc32(data: Uint8Array): number {
  let c = 0xffffffff
  for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

/** MS-DOS date and time fields. */
function dosTime(d: Date): { time: number; date: number } {
  return {
    time: (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2),
    date: (Math.max(0, d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
  }
}

export function zip(entries: ZipEntry[], modified = new Date()): Uint8Array<ArrayBuffer> {
  const enc = new TextEncoder()
  const { time, date } = dosTime(modified)
  const files = entries.map((e) => {
    const name = enc.encode(e.name)
    const data = typeof e.data === 'string' ? enc.encode(e.data) : e.data
    return { name, data, crc: crc32(data) }
  })
  const localSize = files.reduce((n, f) => n + 30 + f.name.length + f.data.length, 0)
  const centralSize = files.reduce((n, f) => n + 46 + f.name.length, 0)
  const out = new Uint8Array(localSize + centralSize + 22)
  const v = new DataView(out.buffer)
  let at = 0
  const offsets: number[] = []

  for (const f of files) {
    offsets.push(at)
    v.setUint32(at, 0x04034b50, true)
    v.setUint16(at + 4, 20, true) // version needed
    v.setUint16(at + 6, 0x0800, true) // UTF-8 names
    v.setUint16(at + 8, 0, true) // stored
    v.setUint16(at + 10, time, true)
    v.setUint16(at + 12, date, true)
    v.setUint32(at + 14, f.crc, true)
    v.setUint32(at + 18, f.data.length, true)
    v.setUint32(at + 22, f.data.length, true)
    v.setUint16(at + 26, f.name.length, true)
    v.setUint16(at + 28, 0, true)
    out.set(f.name, at + 30)
    out.set(f.data, at + 30 + f.name.length)
    at += 30 + f.name.length + f.data.length
  }

  const central = at
  files.forEach((f, i) => {
    v.setUint32(at, 0x02014b50, true)
    v.setUint16(at + 4, 20, true) // version made by
    v.setUint16(at + 6, 20, true) // version needed
    v.setUint16(at + 8, 0x0800, true)
    v.setUint16(at + 10, 0, true)
    v.setUint16(at + 12, time, true)
    v.setUint16(at + 14, date, true)
    v.setUint32(at + 16, f.crc, true)
    v.setUint32(at + 20, f.data.length, true)
    v.setUint32(at + 24, f.data.length, true)
    v.setUint16(at + 28, f.name.length, true)
    // extra, comment, disk, internal attrs: 0
    v.setUint32(at + 38, 0, true) // external attrs
    v.setUint32(at + 42, offsets[i], true)
    out.set(f.name, at + 46)
    at += 46 + f.name.length
  })

  v.setUint32(at, 0x06054b50, true)
  v.setUint16(at + 8, files.length, true)
  v.setUint16(at + 10, files.length, true)
  v.setUint32(at + 12, at - central, true)
  v.setUint32(at + 16, central, true)
  return out
}
