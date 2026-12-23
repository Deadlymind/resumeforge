// A ZIP file, as small as a Word file needs it: no folders, no dates, no encryption.

export interface Entry {
  name: string;
  data: Uint8Array;
}

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let value = n;
  for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value;
});

export function crc32(data: Uint8Array): number {
  let sum = 0xffffffff;
  for (const byte of data) sum = (TABLE[(sum ^ byte) & 255] as number) ^ (sum >>> 8);
  return (sum ^ 0xffffffff) >>> 0;
}

/** The data made smaller, or null in a browser that cannot do it. A stored file is a good one too. */
async function deflate(data: Uint8Array): Promise<Uint8Array | null> {
  if (typeof CompressionStream !== "function") return null;
  try {
    const stream = new Blob([data as BlobPart]).stream().pipeThrough(new CompressionStream("deflate-raw"));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  } catch {
    return null;
  }
}

/** The same numbers stand in front of each file and once more in the list at the end. */
interface Header {
  entry: Entry;
  name: Uint8Array;
  method: number;
  body: Uint8Array;
  crc: number;
  at: number;
}

/** 1 January 1980, the first day that a ZIP file knows. Nobody has to learn when a resume was saved. */
const DAY = 0x21;

function describe({ name, method, body, entry, crc }: Header, view: DataView, at: number): void {
  // Version 2.0, names in UTF-8.
  view.setUint16(at, 20, true);
  view.setUint16(at + 2, 0x0800, true);
  view.setUint16(at + 4, method, true);
  view.setUint16(at + 8, DAY, true);
  view.setUint32(at + 10, crc, true);
  view.setUint32(at + 14, body.length, true);
  view.setUint32(at + 18, entry.data.length, true);
  view.setUint16(at + 22, name.length, true);
}

export async function zip(entries: readonly Entry[]): Promise<Uint8Array> {
  const files: Header[] = [];
  let size = 0;
  for (const entry of entries) {
    const name = new TextEncoder().encode(entry.name);
    const packed = await deflate(entry.data);
    const smaller = packed !== null && packed.length < entry.data.length;
    const body = smaller ? packed : entry.data;
    files.push({ entry, name, body, method: smaller ? 8 : 0, crc: crc32(entry.data), at: size });
    size += 30 + name.length + body.length;
  }
  const list = files.reduce((sum, { name }) => sum + 46 + name.length, 0);
  const out = new Uint8Array(size + list + 22);
  const view = new DataView(out.buffer);
  let at = size;
  for (const file of files) {
    view.setUint32(file.at, 0x04034b50, true);
    describe(file, view, file.at + 4);
    out.set(file.name, file.at + 30);
    out.set(file.body, file.at + 30 + file.name.length);

    view.setUint32(at, 0x02014b50, true);
    view.setUint16(at + 4, 20, true);
    describe(file, view, at + 6);
    view.setUint32(at + 42, file.at, true);
    out.set(file.name, at + 46);
    at += 46 + file.name.length;
  }
  view.setUint32(at, 0x06054b50, true);
  view.setUint16(at + 8, files.length, true);
  view.setUint16(at + 10, files.length, true);
  view.setUint32(at + 12, list, true);
  view.setUint32(at + 16, size, true);
  return out;
}
