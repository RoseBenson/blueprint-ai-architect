/** A small zip writer, so Word, PowerPoint and Excel files can be built in the browser with no library. Files are stored, not compressed. */
export interface ZipFile { name: string; data: string | Uint8Array }

const TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();

export function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const enc = new TextEncoder();
const u16 = (n: number) => [n & 0xff, (n >>> 8) & 0xff];
const u32 = (n: number) => [n & 0xff, (n >>> 8) & 0xff, (n >>> 16) & 0xff, (n >>> 24) & 0xff];

function dosTime(d: Date): { time: number; date: number } {
  const y = Math.max(1980, d.getFullYear());
  return { time: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date: ((y - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate() };
}

export function zip(files: ZipFile[], now = new Date()): Uint8Array {
  const { time, date } = dosTime(now);
  const parts: number[][] = [];
  const central: number[][] = [];
  const blobs: Uint8Array[] = [];
  let offset = 0;
  const push = (head: number[], body?: Uint8Array) => { parts.push(head); blobs.push(body ?? new Uint8Array(0)); offset += head.length + (body?.length ?? 0); };
  for (const f of files) {
    const name = enc.encode(f.name);
    const data = typeof f.data === "string" ? enc.encode(f.data) : f.data;
    const crc = crc32(data);
    const flags = 0x0800; // names are UTF-8
    const local = [...u32(0x04034b50), ...u16(20), ...u16(flags), ...u16(0), ...u16(time), ...u16(date), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(name.length), ...u16(0), ...name];
    central.push([...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(flags), ...u16(0), ...u16(time), ...u16(date), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(name.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(offset), ...name]);
    push(local, data);
  }
  const cdStart = offset;
  let cdSize = 0;
  for (const c of central) { push(c); cdSize += c.length; }
  push([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length), ...u32(cdSize), ...u32(cdStart), ...u16(0)]);
  const out = new Uint8Array(offset);
  let p = 0;
  for (let i = 0; i < parts.length; i++) { out.set(parts[i], p); p += parts[i].length; out.set(blobs[i], p); p += blobs[i].length; }
  return out;
}

/** Reads back a zip made by zip(). Used to check files, and it refuses anything compressed or damaged. */
export function unzip(bytes: Uint8Array): ZipFile[] {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const out: ZipFile[] = [];
  let p = 0;
  while (p + 30 <= bytes.length && dv.getUint32(p, true) === 0x04034b50) {
    const method = dv.getUint16(p + 8, true), crc = dv.getUint32(p + 14, true), size = dv.getUint32(p + 18, true), nl = dv.getUint16(p + 26, true), xl = dv.getUint16(p + 28, true);
    if (method !== 0) throw new Error("Only stored entries are supported");
    const name = new TextDecoder().decode(bytes.subarray(p + 30, p + 30 + nl));
    const data = bytes.slice(p + 30 + nl + xl, p + 30 + nl + xl + size);
    if (crc32(data) !== crc) throw new Error("Checksum mismatch in " + name);
    out.push({ name, data });
    p += 30 + nl + xl + size;
  }
  return out;
}
