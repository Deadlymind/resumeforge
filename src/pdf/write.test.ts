import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { type Letter, readFace, type Sheet, type TextOp, writePdf } from "./write";

const faces = new Map(["inter-400", "source-serif-4-600"].map((name) => [name, readFace([readFileSync(`public/fonts/${name}.ttf`)])]));
const about = { title: "Žofie: Resume", author: "Žofie", subject: "Resume", language: "en", made: new Date("2026-05-04T10:00:00Z") };

/** A line set letter by letter, with a little less room before every "o", as kerning does it. */
function line(text: string, x: number, y: number, size: number, face: string, part: number, tag: TextOp["tag"], more: Partial<TextOp> = {}): TextOp {
  const [font] = faces.get(face) ?? [];
  let pen = x;
  const letters = [...text].map((s): Letter => {
    if (s === "o") pen -= 0.21;
    const letter = { s, x: pen };
    if (font) pen += (font.advance(font.glyphOf(s.codePointAt(0) as number)) * size) / font.unitsPerEm;
    return letter;
  });
  return { t: "text", letters, end: pen, y, size, face, color: [30, 28, 29], part, tag, ...more };
}

/** The file read from its table at the end, object by object, and what each page draws. */
function open(bytes: Uint8Array) {
  const text = Buffer.from(bytes).toString("latin1");
  const table = text.slice(Number(/startxref\n(\d+)/.exec(text)?.[1]));
  const places = [...table.matchAll(/^(\d{10}) 00000 n $/gm)].map(([, at]) => Number(at));
  const objects = places.map((at, i) => {
    expect(text.slice(at, at + `${i + 1} 0 obj`.length)).toBe(`${i + 1} 0 obj`);
    return text.slice(at, text.indexOf("\nendobj", at));
  });
  expect(objects.length).toBe(Number(/\/Size (\d+)/.exec(text)?.[1]) - 1);
  const get = (id: string | undefined) => objects[Number(id) - 1] ?? "";
  const stream = (object: string) => {
    const at = object.indexOf("\nstream\n");
    const [head, body] = [object.slice(0, at), object.slice(at + 8)];
    const data = Buffer.from(body.slice(0, Number(/\/Length (\d+)/.exec(head)?.[1])), "latin1");
    return head.includes("FlateDecode") ? inflateSync(data).toString("latin1") : data.toString("latin1");
  };
  const fonts = new Map<string, { words: Map<string, string>; widths: Map<string, number> }>();
  objects.forEach((object, i) => {
    const map = /\/Subtype \/Type0 .*\/DescendantFonts \[(\d+) 0 R\] \/ToUnicode (\d+) 0 R/.exec(object);
    if (!map) return;
    const words = new Map([...stream(get(map[2])).matchAll(/<([0-9a-f]{4})> <([0-9a-f]+)>/g)].map(([, code = "", hex = ""]) => [code, Buffer.from(hex, "hex").swap16().toString("utf16le")]));
    const widths = new Map<string, number>();
    for (const [, first, list = ""] of (/\/W \[(.*?)\](?: \/| >>)/.exec(get(map[1]))?.[1] ?? "").matchAll(/(\d+) \[([^\]]*)\]/g))
      list.split(" ").forEach((width, j) => widths.set((Number(first) + j).toString(16).padStart(4, "0"), Number(width)));
    fonts.set(`F${i + 1}`, { words, widths });
  });
  const drawings = objects.filter((object) => /\/Type \/Page /.test(object)).map((page) => stream(get(/\/Contents (\d+)/.exec(page)?.[1])));
  const pages = drawings.map((content) => {
    return [...content.matchAll(/\/(F\d+) ([\d.]+) Tf\n1 0 0 1 ([-\d.]+) ([-\d.]+) Tm\n\[(.*)\] TJ/g)].map(([, name = "", size, x, y, moves = ""]) => {
      const font = fonts.get(name);
      let pen = Number(x);
      const letters: { s: string; x: number; w: number }[] = [];
      for (const [, codes, move] of moves.matchAll(/<([0-9a-f]+)>|(-?\d+)/g)) {
        if (move) pen -= (Number(move) * Number(size)) / 1000;
        for (const code of codes?.match(/.{4}/g) ?? []) {
          const w = ((font?.widths.get(code) ?? Number.NaN) * Number(size)) / 1000;
          letters.push({ s: font?.words.get(code) ?? "?", x: pen, w });
          pen += w;
        }
      }
      return { text: letters.map((one) => one.s).join(""), letters, y: Number(y) };
    });
  });
  return { text, objects, pages, drawings };
}

const sheet = (ops: Sheet["ops"]): Sheet => ({ width: 595.28, height: 841.89, ops });

describe("the PDF", () => {
  it("has every letter as text, in the given order and within a thousandth of the type size of its place", async () => {
    const ops = [
      line("Žofie Fenwick", 220, 60, 26, "source-serif-4-600", 1, "H1"),
      line("Lost Property Manager", 220, 80, 11, "inter-400", 2, "P"),
      line("• Raised the rate from 18% to 63%", 60, 120, 10, "inter-400", 4, "LI"),
      line("• Больше зонтов", 60, 134, 10, "inter-400", 5, "LI"),
    ];
    const { pages, objects } = open(await writePdf([sheet(ops), sheet(ops.slice(1, 2))], faces, about));
    expect(pages.map((page) => page.map((one) => one.text))).toEqual([ops.map((op) => op.letters.map((one) => one.s).join("")), ["Lost Property Manager"]]);
    pages[0]?.forEach((found, i) => {
      const op = ops[i] as TextOp;
      expect(found.y).toBeCloseTo(841.89 - op.y, 2);
      found.letters.forEach((letter, j) => expect(Math.abs(letter.x - (op.letters[j]?.x ?? 0))).toBeLessThan(op.size / 1000));
    });
    // Headings, paragraphs and one list with two points.
    const tags = objects.flatMap((object) => /\/StructElem \/S \/(\w+)/.exec(object)?.[1] ?? []);
    expect([...tags].sort()).toEqual(["Document", "H1", "L", "LBody", "LBody", "LI", "LI", "P", "P"]);
    expect(objects.some((object) => object.endsWith("null"))).toBe(false);
  });

  it("carries the words behind a picture, letter by letter where they are seen, and once as they are read", async () => {
    // "بحر" with a mark over its first letter, as the eye sees it: the last letter is at the left.
    const letters = [{ s: "ر", x: 100, w: 4 }, { s: "ح", x: 104, w: 6 }, { s: "\u064e", x: 110, w: 0 }, { s: "ب", x: 110, w: 5 }];
    const drawn = { x: 96, y: 146, w: 40, h: 20, width: 4, height: 2, rgba: new Uint8Array(32).fill(120) };
    const op: TextOp = { t: "text", letters, end: 115, y: 160, size: 10, face: "inter-400", color: [0, 0, 0], part: 1, tag: "P", drawn, spoken: "بَحر" };
    const { pages, text, drawings } = open(await writePdf([sheet([op, { ...op, letters: [{ s: "伞", x: 100, w: 10 }], spoken: undefined }])], faces, about));
    const [first, second] = pages[0] ?? [];
    expect(first?.letters.map((one) => [one.s, one.x, one.w])).toEqual([["ر", 100, 4], ["ح", 104, 6], ["\u064e", 110, 0], ["ب", 110, 5]]);
    // No moves between them: a gap would be read as the end of a word.
    expect(second?.letters).toEqual([{ s: "伞", x: 100, w: 10 }]);
    // The word as it is read, with its mark behind the first letter. The second line needs none.
    expect(drawings[0]?.match(/\/ActualText <\w+>/g)).toEqual(["/ActualText <feff0628064e062d0631>"]);
    expect(text).toContain("/Subtype /Image /Width 4 /Height 2");
  });

  it("links what is a link, and nothing that could run as a script", async () => {
    const { text } = open(await writePdf([sheet([line("a (b)", 60, 60, 10, "inter-400", 1, "P", { url: "https://a.example/(b)?x=ü" })])], faces, about));
    expect(text).toContain("/URI (https://a.example/\\(b\\)?x=%C3%BC)");
    expect(text).not.toContain("/JavaScript");
  });
});
