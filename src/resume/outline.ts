// A resume as a list of blocks: what stands on the paper, in which order, and where it was typed.
// The paper, the PDF, the Word file, the plain text, the notes, the advert check and the first look
// all start from this list, so none of them can tell a different story.
import { locale, t } from "../i18n";
import { KIND_META } from "./defaults";
import { DESIGNS } from "./designs";
import { displayUrl, formatRange, hrefFor, type Inline, joinList, parseInline, parseLines, splitList, spoken, stripInline } from "./text";
import type { Item, Resume, Section } from "./types";

export interface Part {
  /** Unique within its block. */
  id: string;
  text: string;
  /** The same text in pieces, where some of it is bold or italic. */
  runs?: Inline[];
  href?: string;
  /** An address or a number: read from left to right in every language, and it may break at a dot or a slash. */
  address?: boolean;
}

export type Role = "header" | "photo" | "contacts" | "heading" | "entry" | "bullet" | "paragraph" | "skills" | "languages" | "to" | "date" | "subject" | "greeting" | "closing";

/** The smallest piece that moves from one page to the next. */
export interface Block {
  key: string;
  role: Role;
  parts: Part[];
  /** Space above in em. It goes away at the top of a page. */
  gap: number;
  /** Stays together with the next block: a heading never ends a page. */
  keep: boolean;
  /** The section name beside this block, in designs that have a column for it. */
  label?: string;
  /** The field it comes from. `line` counts the lines of the text. */
  source: { section?: string; item?: string; line?: number };
}

export interface Outline {
  /** The coloured header across the first page. */
  band: Block | null;
  main: Block[];
  side: Block[];
}

const part = (id: string, text: string, more: Partial<Part> = {}): Part => ({ id, text, ...more });
const some = (parts: readonly Part[]): Part[] => parts.filter((one) => one.text);

function contactsOf(resume: Resume): Part[] {
  const b = resume.basics;
  return some([
    part("email", b.email.trim(), { href: hrefFor(b.email, "email"), address: true }),
    part("phone", b.phone.trim(), { href: hrefFor(b.phone, "phone"), address: true }),
    part("location", b.location.trim()),
    part("website", displayUrl(b.website), { href: hrefFor(b.website), address: true }),
    ...b.links.map((link) => part(link.id, displayUrl(link.url), { href: hrefFor(link.url), address: true })),
  ]);
}

const rich = (text: string): Partial<Part> => {
  const runs = parseInline(text);
  return runs.some((run) => run.bold || run.italic) ? { runs } : {};
};

export const isBlank = (item: Item): boolean => ![item.title, item.subtitle, item.location, item.start, item.end, item.url, item.text].some((value) => value.trim());

/** The lines of a text field, with their number in the field. */
function linesOf(text: string): { bullet: boolean; text: string; line: number }[] {
  return text.split(/\r?\n/).flatMap((raw, line) => parseLines(raw).map((one) => ({ bullet: one.type === "bullet", text: one.text, line })));
}

function textBlocks(key: string, source: Block["source"], text: string, gap: number, first: number): Block[] {
  return linesOf(text).map(({ bullet, text: line, line: at }, i) => ({
    key: `${key}/${i}`,
    role: bullet ? "bullet" : "paragraph",
    parts: [part("text", stripInline(line), rich(line))],
    gap: i ? gap : first,
    keep: false,
    source: { ...source, line: at },
  }));
}

function sectionBlocks(section: Section, resume: Resume, narrow: boolean): Block[] {
  const { settings } = resume;
  const design = DESIGNS[settings.template];
  const k = settings.spacing;
  const gaps = design.gaps;
  const items = section.items.filter((item) => !item.hidden && !isBlank(item));
  const out: Block[] = [];
  const add = (key: string, role: Role, parts: Part[], gap: number, item?: string, keep = false) => out.push({ key: `${section.id}/${key}`, role, parts, gap, keep, source: { section: section.id, item } });

  if (section.kind === "summary") {
    for (const item of items) out.push(...textBlocks(`${section.id}/${item.id}`, { section: section.id, item: item.id }, item.text, gaps.line * 2.2 * k, out.length ? gaps.line * 2.2 * k : 0));
  } else if (section.kind === "skills") {
    for (const item of items) {
      const list = joinList(splitList(item.text));
      const parts = some([part("title", item.title.trim()), part("list", list)]);
      if (parts.length) add(item.id, "skills", parts, out.length ? (narrow ? gaps.entry * 0.75 : gaps.line * 2) * k : 0, item.id);
    }
  } else if (section.kind === "languages") {
    const spoken = items.filter((item) => item.title.trim() || item.subtitle.trim());
    const partsOf = (item: Item, id: string) => some([part(`title${id}`, item.title.trim()), part(`subtitle${id}`, item.subtitle.trim())]);
    if (narrow) for (const item of spoken) add(item.id, "languages", partsOf(item, ""), out.length ? gaps.line * 2.5 * k : 0, item.id);
    else if (spoken.length) add("all", "languages", spoken.flatMap((item) => partsOf(item, `:${item.id}`)), 0, spoken[0]?.id);
  } else {
    for (const item of items) {
      const lines = textBlocks(`${section.id}/${item.id}`, { section: section.id, item: item.id }, item.text, gaps.line * k, gaps.line * 1.8 * k);
      const parts = some([
        part("title", item.title.trim()),
        part("subtitle", item.subtitle.trim()),
        part("dates", formatRange(item, settings.dateFormat)),
        part("location", item.location.trim()),
        part("url", displayUrl(item.url), { href: hrefFor(item.url), address: true }),
      ]);
      const gap = out.length ? gaps.entry * k : 0;
      if (parts.length) add(item.id, "entry", parts, gap, item.id, lines.length > 0);
      else if (lines[0]) lines[0].gap = gap;
      // The last point of an entry never stands alone at the top of a page.
      const [before, last] = lines.slice(-2);
      if (before && last?.role === "bullet") before.keep = true;
      out.push(...lines);
    }
  }
  const [first] = out;
  if (!first) return [];
  const title = section.title.trim() || t(KIND_META[section.kind].label);
  if (design.labels && !narrow) {
    first.label = title;
    first.gap = gaps.section * k;
    return out;
  }
  first.gap = gaps.title * k;
  return [{ key: `${section.id}/title`, role: "heading", parts: [part("title", title)], gap: gaps.section * k, keep: true, source: { section: section.id } }, ...out];
}

/** The name, the contact details and the photo, each where the design wants it. */
function head(resume: Resume): Outline {
  const { basics, settings } = resume;
  const design = DESIGNS[settings.template];
  const names = some([part("name", basics.name.trim()), part("headline", basics.headline.trim())]);
  const contacts = contactsOf(resume);
  const photo = settings.showPhoto && basics.photo ? [part("photo", basics.photo)] : [];
  const block = (key: string, role: Role, parts: Part[], gap = 0, keep = false): Block => ({ key, role, parts, gap, keep, source: {} });
  if (design.header !== "sidebar") {
    const parts = [...photo, ...names, ...contacts];
    const header = parts.length ? block("header", "header", parts) : null;
    return design.header === "band" ? { band: header, main: [], side: [] } : { band: null, main: header ? [header] : [], side: [] };
  }
  const side: Block[] = [];
  if (photo.length) side.push(block("photo", "photo", photo));
  if (contacts.length) {
    side.push(block("contact", "heading", [part("title", t("Contact"))], design.gaps.section * settings.spacing, true));
    side.push(block("contacts", "contacts", contacts, design.gaps.title * settings.spacing));
  }
  return { band: null, main: names.length ? [block("header", "header", names)] : [], side };
}

export const outlineOf = (resume: Resume): Outline =>
  spoken(resume.settings, () => {
    const out = head(resume);
    const columns = DESIGNS[resume.settings.template].layout !== "single";
    for (const section of resume.sections) {
      if (section.hidden) continue;
      const narrow = columns && section.sidebar;
      out[narrow ? "side" : "main"].push(...sectionBlocks(section, resume, narrow));
    }
    return out;
  });

/** The cover letter, with the same header and the same type. */
export function letterOutline(resume: Resume): Outline {
  const out = spoken(resume.settings, () => head(resume));
  const letter = resume.letter;
  if (!letter) return out;
  const block = (key: string, role: Role, parts: Part[], gap: number, keep = false): Block => ({ key: `letter/${key}`, role, parts: some(parts), gap, keep, source: { section: "letter", item: key } });
  const to = letter.recipient.split(/\r?\n/).map((line, i) => part(`line${i}`, line.trim()));
  const body = textBlocks("letter/text", { section: "letter", item: "text" }, letter.text, 0.8, 0.9);
  // Bullet points in a letter stand closer together than its paragraphs.
  body.forEach((one, i) => {
    if (i && one.role === "bullet" && body[i - 1]?.role === "bullet") one.gap = 0.2;
  });
  const closing = letter.closing.split(/\r?\n/).map((line, i) => part(`line${i}`, line.trim()));
  if (body.length && some(closing).length) (body.at(-1) as Block).keep = true;
  const blocks = [
    block("to", "to", to, 2.2),
    block("date", "date", [part("text", letter.date.trim())], 1.4),
    block("subject", "subject", [part("text", letter.subject.trim())], 1.4, true),
    block("greeting", "greeting", [part("text", letter.greeting.trim())], 1.1, true),
    ...body,
    block("closing", "closing", [...closing, part("name", some(closing).length ? resume.basics.name.trim() : "")], 1.1),
  ];
  out.main.push(...blocks.filter((one) => one.parts.length));
  return out;
}

export const blocksOf = (outline: Outline): Block[] => [...(outline.band ? [outline.band] : []), ...outline.main, ...outline.side];

/** Texts that people read as words: not the photo, and not the marks for bullet points. */
export const textOf = (block: Block): string =>
  block.parts
    .filter((one) => one.id !== "photo")
    .map((one) => one.text)
    .join(" ");

/** The lines of a block the way they come out of the file, for the parser's view and for comparing. `narrow` is the column at the side. */
export function rowsOf(block: Block, resume: Resume, narrow = false): string[] {
  const design = DESIGNS[resume.settings.template];
  const get = (id: string) => block.parts.find((one) => one.id === id)?.text ?? "";
  const row = (...texts: string[]) => texts.filter(Boolean).join("  ");
  const list = (ids: readonly string[]) => spoken(resume.settings, () => joinList(ids.map(get).filter(Boolean)));
  switch (block.role) {
    case "photo":
      return [];
    case "bullet":
      return [`${design.bullet} ${get("text")}`];
    case "skills":
      return narrow ? [get("title"), get("list")].filter(Boolean) : [get("title") && get("list") ? `${get("title")}: ${get("list")}` : textOf(block)];
    case "entry":
      if (narrow) return [get("title"), get("subtitle"), row(get("dates"), get("location")), get("url")].filter(Boolean);
      return (design.entry === "inline" ? [row(list(["title", "subtitle", "location"]), get("dates")), get("url")] : [row(get("title") || get("subtitle"), get("dates")), row(get("title") ? get("subtitle") : "", get("location")), get("url")]).filter(Boolean);
    case "header":
    case "contacts":
    case "to":
    case "closing":
      return block.parts.filter((one) => one.id !== "photo").map((one) => one.text);
    default:
      return [textOf(block)];
  }
}

/** What stands at the foot of a page: "2 of 3". */
export const pageNumber = ({ settings }: Resume, number: number, count: number): string => spoken(settings, () => t("{page} of {total}", { page: number, total: count }));

const segmenters = new Map<string, Intl.Segmenter>();
/** Where the words of a text begin and end. Japanese and Chinese have no spaces between them. */
export function wordsIn(text: string): { from: number; to: number }[] {
  if (/[\u3040-\u30ff\u3400-\u9fff]/.test(text) && typeof Intl.Segmenter === "function") {
    const language = locale();
    const segmenter = segmenters.get(language) ?? new Intl.Segmenter(language, { granularity: "word" });
    segmenters.set(language, segmenter);
    return Array.from(segmenter.segment(text)).flatMap(({ segment, index, isWordLike }) => (isWordLike ? [{ from: index, to: index + segment.length }] : []));
  }
  return Array.from(text.matchAll(/\S+/g), (match) => ({ from: match.index, to: match.index + match[0].length })).filter(({ from, to }) => /[\p{L}\p{N}]/u.test(text.slice(from, to)));
}

export const countWords = (outline: Outline): number => blocksOf(outline).reduce((sum, block) => sum + (block.label ? wordsIn(block.label).length : 0) + block.parts.reduce((all, one) => all + (one.id === "photo" ? 0 : wordsIn(one.text).length), 0), 0);
