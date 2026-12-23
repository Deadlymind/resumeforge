import type { Resume } from "./types";

export interface FontFamily {
  id: string;
  label: string;
  /** The name in CSS. It has a prefix, so that a font installed on the device is never used in its place. */
  css: string;
  fallback: "sans-serif" | "serif";
  /** The files of each face, by weight, with an "i" for italics. A face may come in several files, one for each group of letters. */
  faces: Readonly<Record<string, readonly string[]>>;
  /** Letters beyond a to z that every face has, as ranges of code points in hexadecimal. */
  letters: string;
  /** The family that takes over when a resume needs letters this one does not have. */
  standIn?: string;
}

const files = (id: string, faces: readonly string[], groups: readonly string[] = [""]) =>
  Object.fromEntries(faces.map((face) => [face, groups.map((group) => `/fonts/${id}${group && `-${group}`}-${face}.ttf`)]));
const FULL = ["400", "400i", "600", "700"];
/** Every font here has the letters of Western Europe. */
const WEST = "aa ba c0-d6 d8-f6 f8-ff";

export const FONT_FAMILIES: Readonly<Record<string, FontFamily>> = {
  "source-sans": {
    id: "source-sans",
    label: "Source Sans 3",
    css: "RF Source Sans",
    fallback: "sans-serif",
    faces: files("source-sans-3", FULL, ["latin", "latin-ext", "vietnamese", "greek", "cyrillic"]),
    letters: `${WEST} 100-17f 1a0-1a1 1af-1b0 218-21b 386 388-38a 38c 38e-3a1 3a3-3ce 400-45f 490-491 1ea0-1ef9`,
  },
  "source-serif-viet": {
    id: "source-serif-viet",
    label: "Source Serif 4",
    css: "RF Source Serif V",
    fallback: "serif",
    faces: files("source-serif-4v", FULL, ["latin", "latin-ext", "vietnamese"]),
    letters: `${WEST} 100-12b 12e-131 134-165 168-17f 1a0-1a1 1af-1b0 218-21b 1ea0-1ef9`,
    standIn: "source-sans",
  },
  inter: {
    id: "inter",
    label: "Inter",
    css: "RF Inter",
    fallback: "sans-serif",
    faces: files("inter", FULL),
    letters: `${WEST} 100-148 14a-1c3 1c5-24f 386 388-38a 38c 38e-3a1 3a3-3d7 400-45f 490-491`,
    standIn: "source-sans",
  },
  "dm-sans": {
    id: "dm-sans",
    label: "DM Sans",
    css: "RF DM Sans",
    fallback: "sans-serif",
    faces: files("dm-sans", FULL),
    letters: `${WEST} 100-107 10a-11b 11e-123 126-133 136-137 139-148 14a-15b 15e-165 168-17e 218-21b`,
    standIn: "source-sans",
  },
  lato: {
    id: "lato",
    label: "Lato",
    css: "RF Lato",
    fallback: "sans-serif",
    faces: files("lato", ["400", "400i", "700"]),
    letters: `${WEST} 104-107 118-119 131 141-144 152-153 15a-15b 160-161 178-17e`,
    standIn: "source-sans",
  },
  "source-serif-4": {
    id: "source-serif-4",
    label: "Source Serif 4",
    css: "RF Source Serif",
    fallback: "serif",
    faces: files("source-serif-4", FULL),
    letters: `${WEST} 100-12b 12e-131 134-165 168-17f 1a0-1a1 1af-1b0 218-21b 386 388-38a 38c 38e-3a1 3a3-3ce 400-45f 490-491`,
    standIn: "source-serif-viet",
  },
  "eb-garamond": {
    id: "eb-garamond",
    label: "EB Garamond",
    css: "RF EB Garamond",
    fallback: "serif",
    faces: files("eb-garamond", FULL),
    letters: `${WEST} 100-24f 386 388-38a 38c 38e-3a1 3a3-3cf 400-45f 490-491`,
    standIn: "source-serif-viet",
  },
  "playfair-display": {
    id: "playfair-display",
    label: "Playfair Display",
    css: "RF Playfair",
    fallback: "serif",
    faces: files("playfair-display", ["600", "700"]),
    letters: `${WEST} 100-17f 1a0-1a1 1af-1b0 218-21b 400-45f 490-493 1ea0-1ef9`,
    standIn: "source-serif-4",
  },
};

export interface FontPair {
  id: string;
  label: string;
  note: string;
  heading: string;
  body: string;
  /** Some faces look smaller at the same size, so they get a small boost. */
  scale: number;
}

export const FONT_PAIRS: readonly FontPair[] = [
  { id: "source", label: "Source Serif + Source Sans", note: "Bookish headings, clear text", heading: "source-serif-4", body: "source-sans", scale: 1.06 },
  { id: "editorial", label: "Source Serif + Inter", note: "Serif headings, sans text", heading: "source-serif-4", body: "inter", scale: 1 },
  { id: "source-serif", label: "Source Serif", note: "Bookish serif", heading: "source-serif-4", body: "source-serif-4", scale: 1.02 },
  { id: "garamond", label: "EB Garamond", note: "Traditional serif", heading: "eb-garamond", body: "eb-garamond", scale: 1.12 },
  { id: "elegant", label: "Playfair + Lato", note: "High-contrast headings", heading: "playfair-display", body: "lato", scale: 1.02 },
  { id: "inter", label: "Inter", note: "Clean sans serif", heading: "inter", body: "inter", scale: 1 },
  { id: "dm-sans", label: "DM Sans", note: "Friendly geometric", heading: "dm-sans", body: "dm-sans", scale: 1 },
  { id: "lato", label: "Lato", note: "Warm humanist sans", heading: "lato", body: "lato", scale: 1.02 },
];

export const getFontPair = (id: string): FontPair => FONT_PAIRS.find((pair) => pair.id === id) ?? (FONT_PAIRS.find((pair) => pair.id === "inter") as FontPair);

const ranges = new Map<string, [number, number][]>();
function has(family: FontFamily, code: number): boolean {
  let list = ranges.get(family.id);
  if (!list) {
    list = family.letters.split(" ").map((range) => {
      const [from, to] = range.split("-").map((end) => Number.parseInt(end, 16));
      return [from as number, (to ?? from) as number];
    });
    ranges.set(family.id, list);
  }
  return list.some(([from, to]) => code >= from && code <= to);
}

/** Letters of alphabets that the shipped fonts can draw. Everything else is drawn with a font of the device. */
const drawable = /[\u00aa-\u024f\u0370-\u052f\u1e00-\u1eff]/g;

/** The family itself, or the one that stands in for it because `text` has letters it cannot draw. A word is never set in two typefaces. */
export function familyFor(id: string, text: string): FontFamily {
  const first = FONT_FAMILIES[id] as FontFamily;
  const special = new Set((text.normalize("NFC").match(drawable) ?? []).filter((letter) => /\p{L}/u.test(letter)).map((letter) => letter.codePointAt(0) as number));
  if (!special.size) return first;
  const missing = (family: FontFamily) => [...special].filter((code) => !has(family, code)).length;
  let best = first;
  let least = missing(first);
  for (let next = first.standIn; next && least; next = (FONT_FAMILIES[next] as FontFamily).standIn) {
    const family = FONT_FAMILIES[next] as FontFamily;
    if (missing(family) < least) [best, least] = [family, missing(family)];
  }
  return best;
}

/** Everything a resume prints, for finding out which letters it needs. */
export const allText = (resume: Resume): string =>
  [
    ...Object.values(resume.basics).filter((value) => typeof value === "string" && !value.startsWith("data:")),
    ...resume.basics.links.map((link) => link.url),
    ...resume.sections.flatMap((section) => (section.hidden ? [] : [section.title, ...section.items.flatMap((item) => (item.hidden ? [] : [item.title, item.subtitle, item.location, item.start, item.end, item.url, item.text]))])),
    ...(resume.letter ? Object.values(resume.letter).filter((value) => typeof value === "string") : []),
  ].join("\n");

export interface Faces {
  heading: FontFamily;
  body: FontFamily;
  scale: number;
  /** The chosen typefaces that had to be replaced. */
  replaced: FontFamily[];
}

export function facesFor(resume: Resume): Faces {
  const pair = getFontPair(resume.settings.fontPair);
  const text = allText(resume);
  const [heading, body] = [familyFor(pair.heading, text), familyFor(pair.body, text)];
  const replaced = [pair.heading, pair.body].filter((id, i, all) => all.indexOf(id) === i && ![heading.id, body.id].includes(id)).map((id) => FONT_FAMILIES[id] as FontFamily);
  return { heading, body, scale: pair.scale, replaced };
}
