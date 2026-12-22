// What somebody has read of a page after seven seconds. A set of plain rules about how people skim,
// the same for everybody. It measures nobody's eyes.
import { DESIGNS } from "./designs";
import { type Block, countWords, type Outline, type Part, wordsIn } from "./outline";
import type { TemplateId } from "./types";

export const SECONDS = 7;
/** 240 words a minute, an ordinary speed for reading. */
export const WORDS_PER_SECOND = 4;
export const LIMIT = SECONDS * WORDS_PER_SECOND;

/** One word that was read, and where it stands. */
export interface Seen {
  block: string;
  part: string;
  from: number;
  to: number;
}

/** Words that are read in one go, such as a name or the beginning of a line. */
export interface Stop {
  block: string;
  text: string;
  /** Number of its first word, and of the one after its last. */
  from: number;
  to: number;
}

export interface Look {
  words: Seen[];
  stops: Stop[];
  /** All words of the resume. */
  total: number;
}

/** A figure, with a sign for money or a percentage if there is one. Years and numbers in names such as "B2B" are none. */
const FIGURE = /(?<![\p{L}\p{N}])[$€£¥~+]?\d[\d.,’' ]*\d*(?:\s?%|[kKmM]\b|\+)?(?![\p{L}\p{N}])/gu;

/** Where figures stand that say something, so not the ones that are only a year. */
export function figuresIn(text: string): { from: number; to: number }[] {
  return Array.from(text.matchAll(FIGURE), (match) => {
    const whole = match[0].replace(/[ .,’']+$/, "");
    return { from: match.index, to: match.index + whole.length };
  }).filter(({ from, to }) => !/^(19|20)\d\d$/.test(text.slice(from, to)));
}

export function lookAt(outline: Outline, template: TemplateId, limit = LIMIT): Look {
  const design = DESIGNS[template];
  const words: Seen[] = [];
  const stops: Stop[] = [];

  /** Reads some words of a part. `picks` are the numbers of the words in it. */
  const read = (block: Block, part: Part | undefined, picks: readonly number[]) => {
    if (!part || words.length >= limit) return;
    const all = wordsIn(part.text);
    const from = words.length;
    let text = "";
    let last = -1;
    for (const pick of picks) {
      const word = all[pick];
      if (!word || words.length >= limit) break;
      const before = all[last];
      text += before ? (pick === last + 1 ? part.text.slice(before.to, word.to) : ` … ${part.text.slice(word.from, word.to)}`) : part.text.slice(word.from, word.to);
      words.push({ block: block.key, part: part.id, ...word });
      last = pick;
    }
    if (words.length > from) stops.push({ block: block.key, text: text.replace(/[,;:.]$/, ""), from, to: words.length });
  };
  const get = (block: Block, id: string) => block.parts.find((one) => one.id === id || one.id.startsWith(`${id}:`));
  const first = (count: number) => Array.from({ length: count }, (_, i) => i);

  /** The first words of a line, then what is bold, then its first figure with the word after it. */
  const skim = (block: Block, count: number, figure: boolean) => {
    const part = get(block, "text");
    if (!part) return;
    const all = wordsIn(part.text);
    const picks = new Set(first(count));
    let at = 0;
    for (const run of part.runs ?? []) {
      const end = at + run.text.length;
      if (run.bold) all.flatMap((word, i) => (word.from >= at && word.to <= end ? [i] : [])).slice(0, 3).forEach((i) => picks.add(i));
      at = end;
    }
    const figures = figure ? figuresIn(part.text) : [];
    const [one] = figures;
    if (one) {
      const start = all.findIndex((word) => word.to > one.from);
      picks.add(start);
      picks.add(start + 1);
      // "18% to 63%" is one figure to the eye.
      if (figures.some((other) => all[start + 2] && other.from >= (all[start + 2] as { from: number }).from && other.from < (all[start + 2] as { to: number }).to)) picks.add(start + 2);
    }
    read(block, part, [...picks].filter((i) => i >= 0 && i < all.length).sort((a, b) => a - b));
  };

  const list = (block: Block, isFirst: boolean) => {
    read(block, get(block, "title"), first(isFirst ? 3 : 2));
    if (isFirst) read(block, get(block, "list"), first(4));
  };

  const header = outline.band ?? outline.main.find((block) => block.role === "header");
  if (header) {
    read(header, get(header, "name"), first(5));
    read(header, get(header, "headline"), first(6));
  }

  let glanced = !outline.side.length;
  /** One look to the side: the first thing there that is neither a heading nor an address. */
  const glance = () => {
    if (glanced) return;
    glanced = true;
    const block = outline.side.find((one) => !["heading", "photo", "contacts"].includes(one.role));
    if (!block) return;
    if (block.role === "skills") list(block, true);
    else if (block.role === "entry" || block.role === "languages") read(block, get(block, "title"), first(4));
    else skim(block, 4, false);
  };

  /** The entry whose lines are read: only the first one of its section. */
  const opened = new Set<string>();
  let open = "";
  for (const block of outline.main) {
    if (words.length >= limit) break;
    const section = block.source.section ?? "";
    const isFirst = !opened.has(section);
    if (block.role === "paragraph" && !block.source.item?.length) continue;
    if (block.role === "entry") {
      opened.add(section);
      open = isFirst ? `${section}/${block.source.item}` : "";
      read(block, get(block, "title") ?? get(block, "subtitle"), first(6));
      if (isFirst) read(block, get(block, "title") ? get(block, "subtitle") : undefined, first(4));
      glance();
    } else if (block.role === "bullet") {
      // The lines of the first entry, and lines that belong to no entry at all.
      if (open === `${section}/${block.source.item}` || !opened.has(section)) skim(block, 3, true);
    } else if (block.role === "paragraph") {
      if (open === `${section}/${block.source.item}` || !opened.has(section)) skim(block, design.paragraph, false);
    } else if (block.role === "skills") {
      opened.add(section);
      list(block, isFirst);
    } else if (block.role === "languages") read(block, get(block, "title"), first(3));
  }
  glance();
  return { words, stops, total: countWords(outline) };
}
