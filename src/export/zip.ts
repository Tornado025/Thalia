/**
 * Minimal ZIP writer (STORE, no compression) — WAV audio barely compresses, and this keeps
 * the export dependency-free. Names are UTF-8 (general-purpose flag bit 11). No ZIP64, so the
 * archive must stay under 4 GB, which a training queue on a phone does.
 */

export type ZipEntry = { name: string; data: Uint8Array }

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

/** DOS date/time for the archive entries. */
function dosDateTime(d: Date): { time: number; date: number } {
  return {
    time: (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2),
    date: ((Math.max(d.getFullYear(), 1980) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
  }
}

const UTF8_FLAG = 0x0800

export function zip(entries: ZipEntry[], now = new Date()): Uint8Array {
  const enc = new TextEncoder()
  const { time, date } = dosDateTime(now)
  const files = entries.map((e) => ({ name: enc.encode(e.name), data: e.data, crc: crc32(e.data) }))

  const localSize = files.reduce((n, f) => n + 30 + f.name.length + f.data.length, 0)
  const centralSize = files.reduce((n, f) => n + 46 + f.name.length, 0)
  const out = new Uint8Array(localSize + centralSize + 22)
  const v = new DataView(out.buffer)
  let p = 0
  const offsets: number[] = []

  for (const f of files) {
    offsets.push(p)
    v.setUint32(p, 0x04034b50, true)
    v.setUint16(p + 4, 20, true) // version needed
    v.setUint16(p + 6, UTF8_FLAG, true)
    v.setUint16(p + 8, 0, true) // STORE
    v.setUint16(p + 10, time, true)
    v.setUint16(p + 12, date, true)
    v.setUint32(p + 14, f.crc, true)
    v.setUint32(p + 18, f.data.length, true)
    v.setUint32(p + 22, f.data.length, true)
    v.setUint16(p + 26, f.name.length, true)
    v.setUint16(p + 28, 0, true)
    out.set(f.name, p + 30)
    out.set(f.data, p + 30 + f.name.length)
    p += 30 + f.name.length + f.data.length
  }

  const centralStart = p
  files.forEach((f, i) => {
    v.setUint32(p, 0x02014b50, true)
    v.setUint16(p + 4, 20, true) // version made by
    v.setUint16(p + 6, 20, true) // version needed
    v.setUint16(p + 8, UTF8_FLAG, true)
    v.setUint16(p + 10, 0, true)
    v.setUint16(p + 12, time, true)
    v.setUint16(p + 14, date, true)
    v.setUint32(p + 16, f.crc, true)
    v.setUint32(p + 20, f.data.length, true)
    v.setUint32(p + 24, f.data.length, true)
    v.setUint16(p + 28, f.name.length, true)
    // extra len, comment len, disk no., internal attrs, external attrs: all zero
    v.setUint32(p + 42, offsets[i], true)
    out.set(f.name, p + 46)
    p += 46 + f.name.length
  })

  v.setUint32(p, 0x06054b50, true)
  v.setUint16(p + 8, files.length, true)
  v.setUint16(p + 10, files.length, true)
  v.setUint32(p + 12, p - centralStart, true)
  v.setUint32(p + 16, centralStart, true)
  return out
}
