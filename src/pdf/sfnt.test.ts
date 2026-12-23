import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { covers, forPdf, readSfnt, type Sfnt, subset } from "./sfnt";

const read = (name: string) => readSfnt(readFileSync(`public/fonts/${name}.ttf`));
const glyphs = (font: Sfnt, text: string) => [...text].map((letter) => font.glyphOf(letter.codePointAt(0) as number));

/** The bytes that draw a glyph, looked up by the tables of the format itself. */
function outline(font: Sfnt, glyph: number): string {
  const table = (name: string) => Buffer.from(font.tables.get(name) ?? []);
  const wide = table("head").readInt16BE(50) === 1;
  const at = (i: number) => (wide ? table("loca").readUInt32BE(i * 4) : table("loca").readUInt16BE(i * 2) * 2);
  return table("glyf").subarray(at(glyph), at(glyph + 1)).toString("hex");
}

describe("fonts for the PDF", () => {
  it("are read with their measures", () => {
    const font = read("inter-400");
    expect(font.glyphOf("A".charCodeAt(0))).toBeGreaterThan(0);
    expect(font.glyphOf(0x4e00)).toBe(0);
    // An "m" is wider than an "i" in every typeface that is not made for typewriters.
    const [m, i] = glyphs(font, "mi").map(font.advance);
    expect(m).toBeGreaterThan(i as number);
    expect(font.ascent).toBeGreaterThan(0);
    expect(font.descent).toBeLessThan(0);
    expect([read("lato-400i").italicAngle < 0, read("lato-400").italicAngle]).toEqual([true, 0]);
  });
  it("are cut down to the letters in use, which stay as they are", () => {
    for (const name of ["inter-400", "eb-garamond-400i", "source-serif-4-600"]) {
      const file = readFileSync(`public/fonts/${name}.ttf`);
      const font = readSfnt(file);
      const used = glyphs(font, "Odile Fenwick é");
      const small = subset(font, used, [...forPdf, "cmap"]);
      expect(small.length, name).toBeLessThan(file.length / 2);
      const again = readSfnt(small);
      // Glyphs keep their numbers, so the text of the PDF still points at them.
      expect(again.glyphs).toBe(font.glyphs);
      for (const glyph of used) {
        expect(outline(again, glyph)).toContain(outline(font, glyph));
        expect(again.advance(glyph)).toBe(font.advance(glyph));
      }
      const [other] = glyphs(font, "Q");
      expect(outline(font, other as number)).not.toBe("");
      expect(outline(again, other as number)).toBe("");
    }
  });
  it("know which letters they have", () => {
    const codes = new Set(covers(read("inter-400")));
    expect([0x41, 0x416, 0x3a9, 0x4e00, 0x1ea0].map((code) => codes.has(code))).toEqual([true, true, true, false, false]);
  });
});
