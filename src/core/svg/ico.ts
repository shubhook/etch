// .ico files that hold PNG images (supported by every browser since IE 11 and
// by Windows since Vista). Pure bytes in, bytes out.

/** Pack square PNGs into one .ico. Each entry is the PNG's pixel size and its bytes. */
export function encodeIco(images: { size: number; png: Uint8Array }[]): Uint8Array<ArrayBuffer> {
  const header = 6
  const entry = 16
  let offset = header + entry * images.length
  const total = offset + images.reduce((n, img) => n + img.png.length, 0)
  const out = new Uint8Array(total)
  const view = new DataView(out.buffer)
  view.setUint16(0, 0, true) // reserved
  view.setUint16(2, 1, true) // type 1 = icon
  view.setUint16(4, images.length, true)
  images.forEach((img, i) => {
    const at = header + entry * i
    // 0 means 256 in the one-byte width and height fields.
    view.setUint8(at, img.size >= 256 ? 0 : img.size)
    view.setUint8(at + 1, img.size >= 256 ? 0 : img.size)
    view.setUint8(at + 2, 0) // palette size
    view.setUint8(at + 3, 0) // reserved
    view.setUint16(at + 4, 1, true) // color planes
    view.setUint16(at + 6, 32, true) // bits per pixel
    view.setUint32(at + 8, img.png.length, true)
    view.setUint32(at + 12, offset, true)
    out.set(img.png, offset)
    offset += img.png.length
  })
  return out
}
