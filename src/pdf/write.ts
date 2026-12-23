// Writes a PDF from pages of placed letters, boxes and pictures. No library and no browser:
// what goes in comes from collect.ts, and the tests feed it by hand.
//
// Every letter stands exactly where the browser put it, so the kerning on the paper is the
// kerning on the screen. The text is tagged (headings, paragraphs, lists, links), and it stays
// in the order of the document, which is the order in which software reads it.
import { forPdf, readSfnt, type Sfnt, subset, writeSfnt } from "./sfnt";

export type Rgb = readonly [red: number, green: number, blue: number];
/** What a line is, for screen readers and other software. */
/** "Artifact" is text that belongs to the page and not to the document, such as a page number. */
export type Tag = "H1" | "H2" | "H3" | "P" | "LI" | "Figure" | "Artifact";

/** One or more characters that belong together, and the place of their left edge. */
export interface Letter {
  s: string;
  x: number;
  /** How wide it is, for letters that no typeface here can draw. */
  w?: number;
}

/** A line, or a part of one, in a single style. Points from the top left corner of the page. */
export interface TextOp {
  t: "text";
  letters: Letter[];
  /** Where the last letter ends. */
  end: number;
  /** The line the letters stand on. */
  y: number;
  size: number;
  face: string;
  color: Rgb;
  /** Lines with the same number belong to one paragraph. */
  part: number;
  tag: Tag;
  url?: string;
  /** For a script without an embedded font: a picture of the words. The letters lie over it unseen, so they can still be selected and searched. */
  drawn?: { x: number; y: number; w: number; h: number; width: number; height: number; rgba: Uint8Array | Uint8ClampedArray };
  /** The words in the order in which they are read, where that differs from left to right. */
  spoken?: string;
}
export interface BoxOp {
  t: "box";
  x: number;
  y: number;
  w: number;
  h: number;
  /** Corner radius. */
  r: number;
  color: Rgb;
}
export interface PictureOp {
  t: "picture";
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
  jpeg: Uint8Array;
  width: number;
  height: number;
  alt: string;
  part: number;
}
export type Op = TextOp | BoxOp | PictureOp;

export interface Sheet {
  width: number;
  height: number;
  ops: Op[];
}

export interface About {
  title: string;
  author: string;
  subject: string;
  /** Such as "en" or "de". */
  language: string;
  made: Date;
}

/** A typeface may come in several files, one for each group of letters. */
export type Faces = ReadonlyMap<string, readonly Sfnt[]>;

export const readFace = (files: readonly (ArrayBuffer | Uint8Array)[]): Sfnt[] => files.map((file) => readSfnt(file));

/** The file of a typeface that can draw all of `text`, or -1. */
export function fileFor(face: readonly Sfnt[], text: string): number {
  const codes = Array.from(text, (letter) => letter.codePointAt(0) as number);
  return face.findIndex((file) => codes.every((code) => file.glyphOf(code) !== 0));
}

// ── Small tools ────────────────────────────────────────────────────────────

const encoder = new TextEncoder();
const n = (value: number): string => {
  const text = value.toFixed(3).replace(/\.?0+$/, "");
  return text === "-0" ? "0" : text;
};
const hex4 = (value: number): string => value.toString(16).padStart(4, "0");
const utf16 = (text: string): string => {
  let out = "";
  for (let i = 0; i < text.length; i++) out += hex4(text.charCodeAt(i));
  return out;
};
/** A text for titles and descriptions: UTF-16 with its mark, so every alphabet works. */
const literal = (text: string): string => `<feff${utf16(text)}>`;
const colour = ([r, g, b]: Rgb): string => `${n(r / 255)} ${n(g / 255)} ${n(b / 255)}`;
const xml = (text: string): string => text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);

async function pack(bytes: Uint8Array): Promise<Uint8Array | null> {
  if (typeof CompressionStream !== "function") return null;
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new CompressionStream("deflate"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

const join = (parts: readonly Uint8Array[]): Uint8Array => {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
};

/** The objects of the file. A number is given out first and filled later, because they point at each other. */
class Book {
  private readonly bodies: (Uint8Array | null)[] = [];
  reserve(): number {
    return this.bodies.push(null);
  }
  put(id: number, body: string): void {
    this.bodies[id - 1] = encoder.encode(body);
  }
  add(body: string): number {
    const id = this.reserve();
    this.put(id, body);
    return id;
  }
  async stream(head: string, data: Uint8Array, small = true): Promise<number> {
    const packed = small ? await pack(data) : null;
    const id = this.reserve();
    const body = packed ?? data;
    this.bodies[id - 1] = join([encoder.encode(`<< ${head} /Length ${body.length}${packed ? " /Filter /FlateDecode" : ""} >>\nstream\n`), body, encoder.encode("\nendstream")]);
    return id;
  }
  print(root: number, info: number, mark: string): Uint8Array {
    const parts: Uint8Array[] = [encoder.encode("%PDF-1.7\n%"), new Uint8Array([0xe2, 0xe3, 0xcf, 0xd3, 0x0a])];
    let at = parts.reduce((sum, part) => sum + part.length, 0);
    const places = this.bodies.map((body, i) => {
      const whole = join([encoder.encode(`${i + 1} 0 obj\n`), body ?? encoder.encode("null"), encoder.encode("\nendobj\n")]);
      const place = at;
      parts.push(whole);
      at += whole.length;
      return place;
    });
    const table = `xref\n0 ${places.length + 1}\n0000000000 65535 f \n${places.map((place) => `${String(place).padStart(10, "0")} 00000 n \n`).join("")}`;
    parts.push(encoder.encode(`${table}trailer\n<< /Size ${places.length + 1} /Root ${root} 0 R /Info ${info} 0 R /ID [<${mark}> <${mark}>] >>\nstartxref\n${at}\n%%EOF\n`));
    return join(parts);
  }
}

// ── Fonts ──────────────────────────────────────────────────────────────────

/** Collects which letters of one font file a document uses. */
class Ink {
  /** Glyph number to the text it stands for. */
  readonly used = new Map<number, string>();
  readonly id: number;
  readonly name: string;
  constructor(id: number, name: string) {
    this.id = id;
    this.name = name;
  }
}

const unicodeMap = (used: ReadonlyMap<number, string>): Uint8Array => {
  const rows = [...used].filter(([, text]) => !/[\p{L}\p{M}]/u.test(text) || text < "\u0100").sort((a, b) => a[0] - b[0]).map(([glyph, text]) => `<${hex4(glyph)}> <${utf16(text)}>`);
  const blocks: string[] = [];
  for (let i = 0; i < rows.length; i += 100) blocks.push(`${Math.min(100, rows.length - i)} beginbfchar\n${rows.slice(i, i + 100).join("\n")}\nendbfchar`);
  return encoder.encode(
    `/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <ffff>\nendcodespacerange\n${blocks.join("\n")}\nendcmap\nCMapName currentdict /CMap defineresource pop\nend\nend\n`,
  );
};

/** Six letters that mark a font as cut down, the same for the same letters. */
const markOf = (used: Iterable<number>): string => {
  let hash = 7;
  for (const glyph of used) hash = (hash * 31 + glyph) % 308_915_776;
  let mark = "";
  for (let i = 0; i < 6; i++) {
    mark += String.fromCharCode(65 + (hash % 26));
    hash = Math.floor(hash / 26);
  }
  return mark;
};

async function putFont(book: Book, ink: Ink, font: Sfnt): Promise<void> {
  const scale = 1000 / font.unitsPerEm;
  const glyphs = [...ink.used.keys()].sort((a, b) => a - b);
  const name = `${markOf(glyphs)}+${ink.name}`;
  const file = subset(font, glyphs, forPdf);
  const data = await book.stream(`/Length1 ${file.length}`, file);
  const bbox = font.bbox.map((value) => Math.round(value * scale)).join(" ");
  const slanted = Math.abs(font.italicAngle) > 0.5;
  const descriptor = book.add(
    `<< /Type /FontDescriptor /FontName /${name} /Flags ${slanted ? 68 : 4} /FontBBox [${bbox}] /ItalicAngle ${n(font.italicAngle)} /Ascent ${Math.round(font.ascent * scale)} /Descent ${Math.round(font.descent * scale)} /CapHeight ${Math.round(font.capHeight * scale)} /StemV ${/700|600/.test(ink.name) ? 120 : 80} /FontFile2 ${data} 0 R >>`,
  );
  const widths = glyphs.map((glyph) => `${glyph} [${n(font.advance(glyph) * scale)}]`).join(" ");
  const letters = book.add(
    `<< /Type /Font /Subtype /CIDFontType2 /BaseFont /${name} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${descriptor} 0 R /DW 1000 /W [${widths}] /CIDToGlyphMap /Identity >>`,
  );
  const map = await book.stream("", unicodeMap(ink.used));
  book.put(ink.id, `<< /Type /Font /Subtype /Type0 /BaseFont /${name} /Encoding /Identity-H /DescendantFonts [${letters} 0 R] /ToUnicode ${map} 0 R >>`);
}

/** For unseen letters that nobody has measured: half an em. */
const unseenWidth = 500;

/**
 * A font without any outline. It carries the text of a line that is drawn as a picture. Every letter has the width it has
 * on the picture, or readers would see gaps and overlaps, and cut the words where there are none.
 */
async function putUnseen(book: Book, ink: Ink, widths: readonly number[]): Promise<void> {
  // The smallest font that readers accept: two empty glyphs, 1000 units to the em.
  const table = (size: number, fill: (data: DataView) => void): Uint8Array => {
    const bytes = new Uint8Array(size);
    fill(new DataView(bytes.buffer));
    return bytes;
  };
  const file = writeSfnt(
    new Map([
      ["head", table(54, (d) => { d.setUint32(0, 0x00010000); d.setUint32(4, 0x00010000); d.setUint32(12, 0x5f0f3cf5); d.setUint16(16, 11); d.setUint16(18, 1000); d.setInt16(50, 1); })],
      ["hhea", table(36, (d) => { d.setUint32(0, 0x00010000); d.setInt16(4, 800); d.setInt16(6, -200); d.setUint16(10, unseenWidth); d.setInt16(18, 1); d.setUint16(34, 1); })],
      ["hmtx", table(6, (d) => { d.setUint16(0, unseenWidth); })],
      ["maxp", table(32, (d) => { d.setUint32(0, 0x00010000); d.setUint16(4, 2); d.setUint16(14, 1); })],
      ["loca", new Uint8Array(12)],
      ["glyf", new Uint8Array(4)],
    ]),
  );
  const data = await book.stream(`/Length1 ${file.length}`, file);
  const name = "UnseenLetters";
  const descriptor = book.add(`<< /Type /FontDescriptor /FontName /${name} /Flags 4 /FontBBox [0 -200 ${unseenWidth} 800] /ItalicAngle 0 /Ascent 800 /Descent -200 /CapHeight 700 /StemV 80 /FontFile2 ${data} 0 R >>`);
  const count = Math.max(...ink.used.keys()) + 1;
  const glyphs = new Uint8Array(count * 2);
  for (let i = 0; i < count; i++) glyphs[i * 2 + 1] = 1;
  const same = await book.stream("", glyphs);
  const letters = book.add(
    `<< /Type /Font /Subtype /CIDFontType2 /BaseFont /${name} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${descriptor} 0 R /DW ${unseenWidth} /W [1 [${widths.map(n).join(" ")}]] /CIDToGlyphMap ${same} 0 R >>`,
  );
  const map = await book.stream("", unicodeMap(ink.used));
  book.put(ink.id, `<< /Type /Font /Subtype /Type0 /BaseFont /${name} /Encoding /Identity-H /DescendantFonts [${letters} 0 R] /ToUnicode ${map} 0 R >>`);
}

// ── Pages ──────────────────────────────────────────────────────────────────

const outline = (x: number, y: number, w: number, h: number, r: number): string => {
  if (r < 0.1) return `${n(x)} ${n(y)} ${n(w)} ${n(h)} re`;
  const c = r * 0.5523;
  const [right, top] = [x + w, y + h];
  return [
    `${n(x + r)} ${n(y)} m`,
    `${n(right - r)} ${n(y)} l ${n(right - r + c)} ${n(y)} ${n(right)} ${n(y + r - c)} ${n(right)} ${n(y + r)} c`,
    `${n(right)} ${n(top - r)} l ${n(right)} ${n(top - r + c)} ${n(right - r + c)} ${n(top)} ${n(right - r)} ${n(top)} c`,
    `${n(x + r)} ${n(top)} l ${n(x + r - c)} ${n(top)} ${n(x)} ${n(top - r + c)} ${n(x)} ${n(top - r)} c`,
    `${n(x)} ${n(y + r)} l ${n(x)} ${n(y + r - c)} ${n(x + r - c)} ${n(y)} ${n(x + r)} ${n(y)} c h`,
  ].join("\n");
};

/** One node of the outline that software reads: a paragraph or heading, and the marked pieces that belong to it. */
interface Node {
  id: number;
  tag: Tag;
  part: number;
  kids: string[];
  page: number;
  alt?: string;
}

/**
 * Letters and the moves between them. The pen goes where the font says; the numbers correct it to
 * where the browser put the letter.
 */
function line(letters: readonly { code: number; width: number; x: number }[], size: number): string {
  const out: string[] = [];
  let codes = "";
  let pen = letters[0]?.x ?? 0;
  for (const { code, width, x } of letters) {
    const off = Math.round(((pen - x) * 1000) / size);
    if (off) {
      if (codes) out.push(`<${codes}>`);
      codes = "";
      out.push(String(off));
      pen -= (off * size) / 1000;
    }
    codes += hex4(code);
    pen += (width * size) / 1000;
  }
  if (codes) out.push(`<${codes}>`);
  return `[${out.join(" ")}] TJ`;
}

export async function writePdf(sheets: readonly Sheet[], faces: Faces, about: About): Promise<Uint8Array> {
  const book = new Book();
  const root = book.reserve();
  const pages = book.reserve();
  const tree = book.reserve();
  const parents = book.reserve();
  const document = book.reserve();

  const inks = new Map<string, { ink: Ink; font?: Sfnt }>();
  const inkFor = (key: string, name: string, font?: Sfnt): Ink => {
    let entry = inks.get(key);
    if (!entry) {
      entry = { ink: new Ink(book.reserve(), name), font };
      inks.set(key, entry);
    }
    return entry.ink;
  };
  /** Letters without an outline get numbers of their own, one for each width they have. */
  const unseen = new Map<string, number>();
  const unseenWidths: number[] = [];

  const nodes: Node[] = [];
  /** What each page's marks, and each link, belong to. */
  const owners: string[] = [];
  const pageIds: number[] = [];

  for (const sheet of sheets) {
    const pageId = book.reserve();
    pageIds.push(pageId);
    const flip = (y: number) => sheet.height - y;
    const content: string[] = [];
    const marks: number[] = [];
    const fontsHere = new Set<string>();
    const picturesHere: number[] = [];
    const links: number[] = [];
    const structure = owners.push("") - 1;

    const nodeFor = (tag: Tag, part: number): Node => {
      const last = nodes.at(-1);
      if (last && last.part === part && last.tag === tag) return last;
      const node: Node = { id: book.reserve(), tag, part, kids: [], page: pageId };
      nodes.push(node);
      return node;
    };

    for (const op of sheet.ops) {
      if (op.t === "box") {
        content.push(`/Artifact BMC\n${colour(op.color)} rg\n${outline(op.x, flip(op.y + op.h), op.w, op.h, op.r)}\nf\nEMC`);
        continue;
      }
      if (op.t === "picture") {
        const id = await book.stream(`/Type /XObject /Subtype /Image /Width ${op.width} /Height ${op.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`, op.jpeg, false);
        picturesHere.push(id);
        const node = nodeFor("Figure", op.part);
        node.alt = op.alt;
        const mark = marks.push(node.id) - 1;
        node.kids.push(`<< /Type /MCR /Pg ${pageId} 0 R /MCID ${mark} >>`);
        content.push(`/Figure << /MCID ${mark} >> BDC\nq\n${outline(op.x, flip(op.y + op.h), op.w, op.h, op.r)}\nW n\n${n(op.w)} 0 0 ${n(op.h)} ${n(op.x)} ${n(flip(op.y + op.h))} cm\n/I${id} Do\nQ\nEMC`);
        continue;
      }
      if (!op.letters.length) continue;

      const node = op.tag === "Artifact" ? null : nodeFor(op.tag, op.part);
      if (node && op.url) {
        // A link is a node of its own, with its words and the area that can be clicked.
        const own = book.reserve();
        const place = owners.push(`${own} 0 R`) - 1;
        const [left, right] = [Math.min(...op.letters.map(({ x }) => x)), op.end];
        const note = book.add(
          `<< /Type /Annot /Subtype /Link /Rect [${n(left)} ${n(flip(op.y + op.size * 0.28))} ${n(right)} ${n(flip(op.y - op.size * 0.92))}] /Border [0 0 0] /F 4 /Contents ${literal(op.url)} /StructParent ${place} /A << /S /URI /URI (${op.url.replace(/[\\()]/g, "\\$&").replace(/[^\x20-\x7e]/g, encodeURIComponent)}) >> >>`,
        );
        links.push(note);
        const mark = marks.push(own) - 1;
        book.put(own, `<< /Type /StructElem /S /Link /P ${node.id} 0 R /Pg ${pageId} 0 R /K [<< /Type /MCR /Pg ${pageId} 0 R /MCID ${mark} >> << /Type /OBJR /Obj ${note} 0 R /Pg ${pageId} 0 R >>] >>`);
        node.kids.push(`${own} 0 R`);
      } else if (node) {
        const mark = marks.push(node.id) - 1;
        node.kids.push(`<< /Type /MCR /Pg ${pageId} 0 R /MCID ${mark} >>`);
      }
      const mark = marks.length - 1;
      const spoken = op.spoken ? ` /ActualText ${literal(op.spoken)}` : "";
      const out: string[] = [node ? `/${op.url ? "Link" : op.tag === "LI" ? "LBody" : op.tag} << /MCID ${mark}${spoken} >> BDC` : "/Artifact << /Type /Pagination >> BDC"];

      if (op.drawn) {
        const { width, height, rgba, x, y, w, h } = op.drawn;
        const rgb = new Uint8Array(width * height * 3);
        const alpha = new Uint8Array(width * height);
        for (let i = 0; i < width * height; i++) {
          rgb.set(rgba.subarray(i * 4, i * 4 + 3), i * 3);
          alpha[i] = rgba[i * 4 + 3] as number;
        }
        const mask = await book.stream(`/Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceGray /BitsPerComponent 8`, alpha);
        const id = await book.stream(`/Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /SMask ${mask} 0 R`, rgb);
        picturesHere.push(id);
        out.push(`q\n${n(w)} 0 0 ${n(h)} ${n(x)} ${n(flip(y + h))} cm\n/I${id} Do\nQ`);
        const ink = inkFor("unseen", "UnseenLetters");
        fontsHere.add("unseen");
        const letters = op.letters.map(({ s, x: at, w: wide }) => {
          const width = wide === undefined ? unseenWidth : Math.round((wide * 1000) / op.size);
          const key = `${s} ${width}`;
          let code = unseen.get(key);
          if (code === undefined) {
            code = unseenWidths.push(width);
            unseen.set(key, code);
            ink.used.set(code, s);
          }
          return { code, width, x: at };
        });
        out.push(`BT\n3 Tr\n/F${ink.id} ${n(op.size)} Tf\n1 0 0 1 ${n(letters[0]?.x ?? 0)} ${n(flip(op.y))} Tm\n${line(letters, op.size)}\n0 Tr\nET`);
      } else {
        const face = faces.get(op.face);
        if (!face) throw new Error(`The font ${op.face} is missing`);
        // Letters from another file of the same typeface start a new piece.
        const pieces: { key: string; ink: Ink; letters: { code: number; width: number; x: number }[] }[] = [];
        for (const { s, x } of op.letters) {
          const at = Math.max(0, fileFor(face, s));
          const font = face[at] as Sfnt;
          const key = `${op.face}/${at}`;
          const ink = inkFor(key, `${op.face.replace(/[^a-z0-9]/gi, "")}${at ? `-${at}` : ""}`, font);
          let piece = pieces.at(-1);
          if (piece?.key !== key) {
            piece = { key, ink, letters: [] };
            pieces.push(piece);
          }
          let pen = x;
          for (const letter of s) {
            const code = font.glyphOf(letter.codePointAt(0) as number);
            const width = (font.advance(code) * 1000) / font.unitsPerEm;
            if (!ink.used.has(code)) ink.used.set(code, letter);
            piece.letters.push({ code, width, x: pen });
            pen += (width * op.size) / 1000;
          }
        }
        out.push("BT", `${colour(op.color)} rg`);
        for (const { key, ink, letters } of pieces) {
          fontsHere.add(key);
          out.push(`/F${ink.id} ${n(op.size)} Tf\n1 0 0 1 ${n(letters[0]?.x ?? 0)} ${n(flip(op.y))} Tm\n${line(letters, op.size)}`);
        }
        out.push("ET");
      }
      out.push("EMC");
      content.push(out.join("\n"));
    }

    owners[structure] = `[${marks.map((id) => `${id} 0 R`).join(" ")}]`;
    const body = await book.stream("", encoder.encode(content.join("\n")));
    const fonts = [...fontsHere].map((key) => inks.get(key)?.ink.id).map((id) => `/F${id} ${id} 0 R`).join(" ");
    const pictures = picturesHere.map((id) => `/I${id} ${id} 0 R`).join(" ");
    book.put(
      pageId,
      `<< /Type /Page /Parent ${pages} 0 R /MediaBox [0 0 ${n(sheet.width)} ${n(sheet.height)}] /Resources << /Font << ${fonts} >> /XObject << ${pictures} >> >> /Contents ${body} 0 R /StructParents ${structure} /Tabs /S${links.length ? ` /Annots [${links.map((id) => `${id} 0 R`).join(" ")}]` : ""} >>`,
    );
  }

  for (const { ink, font } of inks.values()) await (font ? putFont(book, ink, font) : putUnseen(book, ink, unseenWidths));

  // Bullet points in a row are one list.
  const top: string[] = [];
  for (let i = 0; i < nodes.length; ) {
    const node = nodes[i] as Node;
    const kids = `/K [${node.kids.join(" ")}]`;
    if (node.tag !== "LI") {
      book.put(node.id, `<< /Type /StructElem /S /${node.tag} /P ${document} 0 R /Pg ${node.page} 0 R${node.alt !== undefined ? ` /Alt ${literal(node.alt)}` : ""} ${kids} >>`);
      top.push(`${node.id} 0 R`);
      i++;
      continue;
    }
    const list = book.reserve();
    const items: string[] = [];
    for (; i < nodes.length && (nodes[i] as Node).tag === "LI"; i++) {
      const one = nodes[i] as Node;
      const item = book.add(`<< /Type /StructElem /S /LI /P ${list} 0 R /Pg ${one.page} 0 R /K [${one.id} 0 R] >>`);
      book.put(one.id, `<< /Type /StructElem /S /LBody /P ${item} 0 R /Pg ${one.page} 0 R /K [${one.kids.join(" ")}] >>`);
      items.push(`${item} 0 R`);
    }
    book.put(list, `<< /Type /StructElem /S /L /P ${document} 0 R /K [${items.join(" ")}] >>`);
    top.push(`${list} 0 R`);
  }
  book.put(document, `<< /Type /StructElem /S /Document /P ${tree} 0 R /K [${top.join(" ")}] >>`);
  book.put(parents, `<< /Nums [${owners.map((owner, i) => `${i} ${owner}`).join(" ")}] >>`);
  book.put(tree, `<< /Type /StructTreeRoot /K [${document} 0 R] /ParentTree ${parents} 0 R /ParentTreeNextKey ${owners.length} >>`);

  const stamp = about.made.toISOString().slice(0, 19);
  const date = `(D:${stamp.replace(/\D/g, "")}Z)`;
  const metadata = await book.stream(
    "/Type /Metadata /Subtype /XML",
    encoder.encode(
      `<?xpacket begin="\ufeff" id="W5M0MpCehiHzreSzNTczkc9d"?><x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:xmp="http://ns.adobe.com/xap/1.0/"><dc:format>application/pdf</dc:format><dc:title><rdf:Alt><rdf:li xml:lang="x-default">${xml(about.title)}</rdf:li></rdf:Alt></dc:title><dc:creator><rdf:Seq><rdf:li>${xml(about.author)}</rdf:li></rdf:Seq></dc:creator><dc:language><rdf:Bag><rdf:li>${xml(about.language)}</rdf:li></rdf:Bag></dc:language><xmp:CreatorTool>ResumeForge</xmp:CreatorTool><xmp:CreateDate>${stamp}Z</xmp:CreateDate></rdf:Description></rdf:RDF></x:xmpmeta><?xpacket end="r"?>`,
    ),
    false,
  );
  const info = book.add(`<< /Title ${literal(about.title)} /Author ${literal(about.author)} /Subject ${literal(about.subject)} /Creator (ResumeForge) /Producer (ResumeForge) /CreationDate ${date} /ModDate ${date} >>`);
  book.put(pages, `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`);
  book.put(root, `<< /Type /Catalog /Pages ${pages} 0 R /Lang ${literal(about.language)} /MarkInfo << /Marked true >> /StructTreeRoot ${tree} 0 R /Metadata ${metadata} 0 R /ViewerPreferences << /DisplayDocTitle true >> >>`);
  let mark = "";
  let hash = 2166136261;
  for (const letter of `${about.title}|${stamp}|${nodes.length}`) hash = Math.imul(hash ^ (letter.codePointAt(0) as number), 16777619) >>> 0;
  for (let i = 0; i < 4; i++) {
    hash = Math.imul(hash ^ (hash >>> 13), 1274126177) >>> 0;
    mark += hash.toString(16).padStart(8, "0");
  }
  return book.print(root, info, mark);
}
