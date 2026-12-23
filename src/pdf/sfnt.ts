// Reads TrueType files, and cuts them down to the letters a document uses.
// No browser and no library: the build script and the tests use it as well.

export interface Sfnt {
  tables: Map<string, Uint8Array>;
  unitsPerEm: number;
  ascent: number;
  descent: number;
  capHeight: number;
  italicAngle: number;
  bbox: [number, number, number, number];
  glyphs: number;
  /** The glyph for a character, 0 when the font has none. */
  glyphOf: (code: number) => number;
  /** Width in units of the em square. */
  advance: (glyph: number) => number;
}

const view = (bytes: Uint8Array) => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
const tagAt = (bytes: DataView, at: number) => String.fromCharCode(bytes.getUint8(at), bytes.getUint8(at + 1), bytes.getUint8(at + 2), bytes.getUint8(at + 3));

function charmap(table: Uint8Array): Map<number, number> {
  const data = view(table);
  const found = new Map<number, number>();
  let best = -1;
  let rank = -1;
  for (let i = 0; i < data.getUint16(2); i++) {
    const platform = data.getUint16(4 + i * 8);
    const encoding = data.getUint16(6 + i * 8);
    const at = data.getUint32(8 + i * 8);
    const format = data.getUint16(at);
    if (format !== 4 && format !== 12) continue;
    const unicode = platform === 0 || (platform === 3 && (encoding === 1 || encoding === 10));
    if (!unicode) continue;
    const score = format === 12 ? 2 : 1;
    if (score > rank) [best, rank] = [at, score];
  }
  if (best < 0) return found;
  if (data.getUint16(best) === 12) {
    const groups = data.getUint32(best + 12);
    for (let i = 0; i < groups; i++) {
      const at = best + 16 + i * 12;
      const from = data.getUint32(at);
      const to = data.getUint32(at + 4);
      const glyph = data.getUint32(at + 8);
      for (let code = from; code <= to; code++) found.set(code, glyph + code - from);
    }
    return found;
  }
  const segments = data.getUint16(best + 6) / 2;
  const ends = best + 14;
  const starts = ends + segments * 2 + 2;
  const deltas = starts + segments * 2;
  const offsets = deltas + segments * 2;
  for (let i = 0; i < segments; i++) {
    const end = data.getUint16(ends + i * 2);
    const start = data.getUint16(starts + i * 2);
    const delta = data.getUint16(deltas + i * 2);
    const offset = data.getUint16(offsets + i * 2);
    for (let code = start; code <= end && code !== 0xffff; code++) {
      let glyph = code;
      if (offset) {
        const at = offsets + i * 2 + offset + (code - start) * 2;
        if (at + 1 >= table.length) continue;
        glyph = data.getUint16(at);
        if (!glyph) continue;
      }
      glyph = (glyph + delta) & 0xffff;
      if (glyph) found.set(code, glyph);
    }
  }
  return found;
}

export function readSfnt(file: ArrayBuffer | Uint8Array): Sfnt {
  const bytes = file instanceof Uint8Array ? file : new Uint8Array(file);
  const data = view(bytes);
  if (data.getUint32(0) !== 0x00010000 && tagAt(data, 0) !== "true") throw new Error("Not a TrueType font");
  const tables = new Map<string, Uint8Array>();
  for (let i = 0; i < data.getUint16(4); i++) {
    const at = 12 + i * 16;
    tables.set(tagAt(data, at), bytes.subarray(data.getUint32(at + 8), data.getUint32(at + 8) + data.getUint32(at + 12)));
  }
  const need = (name: string): Uint8Array => {
    const table = tables.get(name);
    if (!table) throw new Error(`The font has no ${name} table`);
    return table;
  };
  const head = view(need("head"));
  const hhea = view(need("hhea"));
  const hmtx = view(need("hmtx"));
  const glyphs = view(need("maxp")).getUint16(4);
  const long = hhea.getUint16(34);
  const map = charmap(need("cmap"));
  const os2 = tables.get("OS/2");
  const post = tables.get("post");
  const ascent = hhea.getInt16(4);
  return {
    tables,
    unitsPerEm: head.getUint16(18),
    ascent,
    descent: hhea.getInt16(6),
    capHeight: os2 && os2.length >= 90 ? view(os2).getInt16(88) : Math.round(ascent * 0.7),
    italicAngle: post ? view(post).getInt32(4) / 65536 : 0,
    bbox: [head.getInt16(36), head.getInt16(38), head.getInt16(40), head.getInt16(42)],
    glyphs,
    glyphOf: (code) => map.get(code) ?? 0,
    advance: (glyph) => hmtx.getUint16(Math.min(glyph, long - 1) * 4),
  };
}

/** Characters a font can draw. */
export function covers(font: Sfnt): number[] {
  return [...charmap(font.tables.get("cmap") as Uint8Array).keys()].sort((a, b) => a - b);
}

const sumOf = (bytes: Uint8Array): number => {
  let sum = 0;
  const data = view(bytes);
  for (let i = 0; i < bytes.length; i += 4) {
    if (i + 4 <= bytes.length) sum = (sum + data.getUint32(i)) >>> 0;
    else {
      let word = 0;
      for (let j = 0; j < 4; j++) word = (word << 8) | (bytes[i + j] ?? 0);
      sum = (sum + (word >>> 0)) >>> 0;
    }
  }
  return sum;
};

/** Puts tables together to a font file, in the order the format asks for. */
export function writeSfnt(tables: ReadonlyMap<string, Uint8Array>): Uint8Array {
  const names = [...tables.keys()].sort();
  const count = names.length;
  const power = 2 ** Math.floor(Math.log2(count));
  let size = 12 + count * 16;
  const places = names.map((name) => {
    const at = size;
    size += ((tables.get(name) as Uint8Array).length + 3) & ~3;
    return at;
  });
  const out = new Uint8Array(size);
  const data = view(out);
  data.setUint32(0, 0x00010000);
  data.setUint16(4, count);
  data.setUint16(6, power * 16);
  data.setUint16(8, Math.log2(power));
  data.setUint16(10, count * 16 - power * 16);
  let headAt = -1;
  names.forEach((name, i) => {
    const table = tables.get(name) as Uint8Array;
    const at = 12 + i * 16;
    for (let j = 0; j < 4; j++) out[at + j] = name.charCodeAt(j);
    out.set(table, places[i]);
    if (name === "head") {
      headAt = places[i] as number;
      data.setUint32(headAt + 8, 0);
    }
    data.setUint32(at + 4, sumOf(out.subarray(places[i], (places[i] as number) + ((table.length + 3) & ~3))));
    data.setUint32(at + 8, places[i] as number);
    data.setUint32(at + 12, table.length);
  });
  if (headAt >= 0) data.setUint32(headAt + 8, (0xb1b0afba - sumOf(out)) >>> 0);
  return out;
}

/** A glyph can be made of others, such as é from e and an accent. */
function partsOf(glyf: Uint8Array, at: number): number[] {
  const data = view(glyf);
  if (data.getInt16(at) >= 0) return [];
  const parts: number[] = [];
  let next = at + 10;
  for (;;) {
    const flags = data.getUint16(next);
    parts.push(data.getUint16(next + 2));
    next += 4 + (flags & 1 ? 4 : 2) + (flags & 8 ? 2 : flags & 0x40 ? 4 : flags & 0x80 ? 8 : 0);
    if (!(flags & 0x20)) return parts;
  }
}

/**
 * The same font with the outlines of `used` only. Every glyph keeps its number, so tables that speak
 * of glyph numbers stay true. `keep` names the tables that go along.
 */
export function subset(font: Sfnt, used: Iterable<number>, keep: readonly string[]): Uint8Array {
  const glyf = font.tables.get("glyf");
  const loca = font.tables.get("loca");
  const head = font.tables.get("head");
  if (!glyf || !loca || !head) throw new Error("The font has no outlines");
  const wide = view(head).getInt16(50) === 1;
  const old = view(loca);
  const start = (glyph: number) => (wide ? old.getUint32(glyph * 4) : old.getUint16(glyph * 2) * 2);
  const wanted = new Set<number>([0]);
  const queue = [...used];
  while (queue.length) {
    const glyph = queue.pop() as number;
    if (wanted.has(glyph) || glyph >= font.glyphs) continue;
    wanted.add(glyph);
    if (start(glyph + 1) > start(glyph)) queue.push(...partsOf(glyf, start(glyph)));
  }
  const pieces: Uint8Array[] = [];
  const places = new Uint8Array((font.glyphs + 1) * 4);
  const next = view(places);
  let size = 0;
  for (let glyph = 0; glyph < font.glyphs; glyph++) {
    next.setUint32(glyph * 4, size);
    const length = start(glyph + 1) - start(glyph);
    if (!length || !wanted.has(glyph)) continue;
    pieces.push(glyf.subarray(start(glyph), start(glyph) + length));
    size += (length + 3) & ~3;
  }
  next.setUint32(font.glyphs * 4, size);
  const outlines = new Uint8Array(size);
  let at = 0;
  for (const piece of pieces) {
    outlines.set(piece, at);
    at += (piece.length + 3) & ~3;
  }
  const newHead = new Uint8Array(head);
  view(newHead).setInt16(50, 1);
  const tables = new Map<string, Uint8Array>();
  for (const name of keep) {
    const table = font.tables.get(name);
    if (table) tables.set(name, table);
  }
  tables.set("head", newHead);
  tables.set("loca", places);
  tables.set("glyf", outlines);
  return writeSfnt(tables);
}

/** What a PDF needs to draw outlines. */
export const forPdf = ["hhea", "hmtx", "maxp", "cvt ", "fpgm", "prep"] as const;
