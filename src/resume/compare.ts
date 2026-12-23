// The difference between two versions of a resume, word by word.
import { locale, t } from "../i18n";
import { ACCENTS, KIND_META, TEMPLATES } from "./defaults";
import { getFontPair } from "./fonts";
import { blocksOf, letterOutline, type Outline, outlineOf, rowsOf } from "./outline";
import { presentResume } from "./presentation";
import type { Resume, Settings } from "./types";

export interface Piece {
  text: string;
  /** In both, only in the first, or only in the second. */
  in: "both" | "old" | "new";
}

/** The longest list of things that both have, in order. */
function common<T>(a: readonly T[], b: readonly T[], same: (x: T, y: T) => boolean): [number, number][] {
  const table = Array.from({ length: a.length + 1 }, () => new Uint32Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) (table[i] as Uint32Array)[j] = same(a[i] as T, b[j] as T) ? ((table[i + 1] as Uint32Array)[j + 1] as number) + 1 : Math.max((table[i + 1] as Uint32Array)[j] as number, (table[i] as Uint32Array)[j + 1] as number);
  const pairs: [number, number][] = [];
  for (let i = 0, j = 0; i < a.length && j < b.length; ) {
    if (same(a[i] as T, b[j] as T)) pairs.push([i++, j++]);
    else if (((table[i + 1] as Uint32Array)[j] as number) >= ((table[i] as Uint32Array)[j + 1] as number)) i++;
    else j++;
  }
  return pairs;
}

const wordsOf = (text: string): string[] => text.match(/\s+|[^\s]+/g) ?? [];

/** Two lines as one, with the words that went and the words that came. */
export function wordDiff(before: string, after: string): Piece[] {
  const [a, b] = [wordsOf(before), wordsOf(after)];
  const out: Piece[] = [];
  const add = (text: string, where: Piece["in"]) => {
    const last = out.at(-1);
    if (last?.in === where) last.text += text;
    else if (text) out.push({ text, in: where });
  };
  let [i, j] = [0, 0];
  for (const [x, y] of [...common(a, b, (one, two) => one === two), [a.length, b.length] as [number, number]]) {
    add(a.slice(i, x).join(""), "old");
    add(b.slice(j, y).join(""), "new");
    if (x < a.length) add(a[x] as string, "both");
    [i, j] = [x + 1, y + 1];
  }
  return out;
}

export interface SectionDiff {
  title: string;
  lines: { pieces: Piece[]; changed: boolean }[];
}
export interface Comparison {
  sections: SectionDiff[];
  /** Settings that differ: their name, and the two values. */
  design: { name: string; before: string; after: string }[];
  same: boolean;
}

/** Lines that share at least this part of their words are two versions of one line. */
const ALIKE = 0.45;
function likeness(a: string, b: string): number {
  if (a === b) return 1;
  const [x, y] = [a.toLowerCase().split(/\s+/), b.toLowerCase().split(/\s+/)];
  const left = [...y];
  const shared = x.filter((word) => {
    const at = left.indexOf(word);
    if (at >= 0) left.splice(at, 1);
    return at >= 0;
  }).length;
  return (2 * shared) / (x.length + y.length);
}

function lineDiff(before: readonly string[], after: readonly string[]): SectionDiff["lines"] {
  const out: SectionDiff["lines"] = [];
  let [i, j] = [0, 0];
  for (const [x, y] of [...common(before, after, (a, b) => likeness(a, b) >= ALIKE), [before.length, after.length] as [number, number]]) {
    for (; i < x; i++) out.push({ pieces: [{ text: before[i] as string, in: "old" }], changed: true });
    for (; j < y; j++) out.push({ pieces: [{ text: after[j] as string, in: "new" }], changed: true });
    if (x < before.length && y < after.length) {
      const pieces = wordDiff(before[x] as string, after[y] as string);
      out.push({ pieces, changed: pieces.some((piece) => piece.in !== "both") });
    }
    [i, j] = [x + 1, y + 1];
  }
  return out;
}

const linesOf = (resume: Resume, outline: Outline, section?: string): string[] =>
  blocksOf(outline)
    .filter((block) => block.source.section === section && block.role !== "heading")
    .flatMap((block) => rowsOf(block, resume));

const number = (value: number): string => new Intl.NumberFormat(locale(), { maximumFractionDigits: 2 }).format(value);

const SETTINGS: { key: keyof Settings; name: string; show: (settings: Settings) => string }[] = [
  { key: "template", name: "Template", show: (s) => t(TEMPLATES.find((one) => one.id === s.template)?.name ?? s.template) },
  { key: "accent", name: "Colour", show: (s) => t(ACCENTS.find((one) => one.value === s.accent)?.name ?? s.accent) },
  { key: "fontPair", name: "Font pairing", show: (s) => getFontPair(s.fontPair).label },
  { key: "fontSize", name: "Font size", show: (s) => t("{size} pt", { size: number(s.fontSize) }) },
  { key: "lineHeight", name: "Line spacing", show: (s) => number(s.lineHeight) },
  { key: "margin", name: "Page margins", show: (s) => t("{size} mm", { size: number(s.margin) }) },
  { key: "spacing", name: "Section spacing", show: (s) => number(s.spacing) },
  { key: "pageSize", name: "Paper size", show: (s) => (s.pageSize === "a4" ? "A4" : t("US Letter")) },
  { key: "english", name: "Dates and headings in English", show: (s) => (locale() === "en" || s.english ? t("Yes") : t("No")) },
];

/** Settings that differ, with their names and values in words. */
export const settingsDiff = (first: Settings, second: Settings): Comparison["design"] => SETTINGS.map(({ name, show }) => ({ name: t(name), before: show(first), after: show(second) })).filter(({ name, before, after }) => before !== after && name !== t("Template"));

export function compare(first: Resume, second: Resume): Comparison {
  const [before, after] = [presentResume(first), presentResume(second)];
  // The same design for both: only the words are compared here.
  const plain = (resume: Resume): Resume => ({ ...resume, settings: { ...resume.settings, template: "classic", dateFormat: before.settings.dateFormat, english: before.settings.english } });
  const [a, b] = [plain(before), plain(after)];
  const [x, y] = [outlineOf(a), outlineOf(b)];
  const sections: SectionDiff[] = [{ title: t("Personal details"), lines: lineDiff(linesOf(a, x), linesOf(b, y)) }];
  const titleOf = (resume: Resume, id: string) => {
    const section = resume.sections.find((one) => one.id === id);
    return section ? section.title.trim() || t(KIND_META[section.kind].label) : "";
  };
  // A copy keeps the ids of its sections. Two resumes that were never one are matched by the names.
  const left = b.sections.filter((section) => !section.hidden).map((section) => section.id);
  for (const section of a.sections) {
    if (section.hidden) continue;
    const name = titleOf(a, section.id);
    const at = left.includes(section.id) ? left.indexOf(section.id) : left.findIndex((id) => titleOf(b, id) === name);
    const other = at < 0 ? undefined : left.splice(at, 1)[0];
    const lines = lineDiff(linesOf(a, x, section.id), other ? linesOf(b, y, other) : []);
    const title = other ? titleOf(b, other) : name;
    if (title !== name) lines.unshift({ pieces: wordDiff(name, title), changed: true });
    sections.push({ title: name, lines });
  }
  for (const id of left) sections.push({ title: titleOf(b, id), lines: lineDiff([], linesOf(b, y, id)) });
  if (a.letter || b.letter) sections.push({ title: t("Cover letter"), lines: lineDiff(a.letter ? linesOf(a, letterOutline(a), "letter") : [], b.letter ? linesOf(b, letterOutline(b), "letter") : []) });
  const design = settingsDiff(before.settings, after.settings);
  const changed = sections.filter((section) => section.lines.some((line) => line.changed));
  return { sections: changed, design, same: !changed.length && !design.length };
}
