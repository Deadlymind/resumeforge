import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { covers, readSfnt } from "../pdf/sfnt";
import { newItem, newSection } from "./defaults";
import { FONT_FAMILIES, FONT_PAIRS, facesFor, familyFor } from "./fonts";
import { demoResume } from "./sample";
import { voiceOf } from "./voice";
import type { Resume } from "./types";

const codesOf = (letters: string) => letters.split(" ").flatMap((range) => {
  const [from, to] = range.split("-").map((end) => Number.parseInt(end, 16));
  return Array.from({ length: (to ?? (from as number)) - (from as number) + 1 }, (_, i) => (from as number) + i);
});
const saying = (name: string, text: string): Resume => ({ ...demoResume(), letter: null, basics: { ...demoResume().basics, name, headline: "", location: "" }, sections: [newSection("summary", { title: "", items: [newItem({ text })] })] });

describe("the typefaces", () => {
  it("have every letter they claim, in every weight", () => {
    for (const family of Object.values(FONT_FAMILIES)) {
      const claimed = codesOf(family.letters);
      for (const [face, files] of Object.entries(family.faces)) {
        const there = new Set(files.flatMap((file) => covers(readSfnt(readFileSync(`public${file}`)))));
        expect(claimed.filter((code) => !there.has(code)).map((code) => code.toString(16)), `${family.id} ${face}`).toEqual([]);
        for (const letter of "abcXYZ0123456789–—•“”‘’…€£@&%") expect(there.has(letter.codePointAt(0) as number), `${letter} in ${family.id} ${face}`).toBe(true);
      }
    }
  });
  it("are replaced as a whole when a name needs other letters", () => {
    expect(familyFor("lato", "Odile Fenwick").id).toBe("lato");
    expect(familyFor("lato", "Žofie Háčková").id).toBe("source-sans");
    expect(familyFor("playfair-display", "Ωμέγα").id).toBe("source-serif-4");
    // Vietnamese needs a serif of its own.
    expect(familyFor("eb-garamond", "Nguyễn").id).toBe("source-serif-viet");
    expect(facesFor(saying("Ёлкин", "x")).replaced.map((family) => family.id)).toEqual([]);
  });
  it("set every name with Latin, Greek or Cyrillic letters without gaps", () => {
    for (const pair of FONT_PAIRS)
      for (const name of ["Zoë Łódźka", "Ёлкин Їжак", "Οδύσσεια", "Nguyễn Ệ", "Ștefan Ğül"]) {
        const family = familyFor(pair.heading, name);
        const letters = new Set(codesOf(family.letters));
        const missing = [...name].filter((letter) => (letter.codePointAt(0) as number) > 127 && !letters.has(letter.codePointAt(0) as number));
        expect(missing, `${name} in ${pair.id}`).toEqual([]);
      }
  });
});

describe("the language of a resume", () => {
  it("comes from its words, not from the page around it", () => {
    expect(voiceOf(saying("ليلى مظلة", "أعادت آلاف المظلات إلى أصحابها"))).toEqual({ language: "ar", dir: "rtl" });
    expect(voiceOf(saying("پروانه چترساز", "هزاران چتر را به صاحبان آنها بازگرداند"))).toEqual({ language: "fa", dir: "rtl" });
    expect(voiceOf(saying("אודיל המדומיינת", "החזירה אלפי מטריות לבעליהן"))).toEqual({ language: "he", dir: "rtl" });
    expect(voiceOf(saying("伞小虚", "一个冬天把九千三百只手套还给了失主"))).toEqual({ language: "zh", dir: "ltr" });
    expect(voiceOf(saying("傘野 かり子", "ひと冬で9300個の手袋を持ち主に返しました"))).toEqual({ language: "ja", dir: "ltr" });
    expect(voiceOf(demoResume())).toEqual({ language: "en", dir: "ltr" });
  });
});
