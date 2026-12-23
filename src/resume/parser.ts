// What software gets out of the file: the words in the order in which they lie in it, and the few
// things that such software looks for. The rules are the simple ones that all of them share.
import { locale, t } from "../i18n";
import { languageOf } from "./advert";
import { KIND_META, SECTION_KINDS } from "./defaults";
import { type Block, blocksOf, type Outline, pageNumber, rowsOf } from "./outline";
import { parseDate, spoken } from "./text";
import type { Resume } from "./types";

export interface Row {
  text: string;
  /** Empty for the line at the foot of a page. */
  block: string;
  heading: boolean;
}

/** The lines of the pages, in the order of the file. `pages` holds the keys of the blocks on each page. */
export function fileRows(outline: Outline, resume: Resume, pages?: readonly (readonly string[])[]): Row[][] {
  const blocks = new Map(blocksOf(outline).map((block) => [block.key, block]));
  const side = new Set(outline.side);
  const order = pages ?? [[...blocks.keys()]];
  const numbered = resume.settings.pageNumbers && order.length > 1;
  const foot = (i: number): Row[] => [i ? resume.basics.name.trim() : "", pageNumber(resume, i + 1, order.length)].filter(Boolean).map((text) => ({ text, block: "", heading: false }));
  return order.map((keys, i) => [
    ...keys.flatMap((key) => {
      const block = blocks.get(key);
      // A paragraph that goes on over the page is listed where it begins.
      if (!block || !blocks.delete(key)) return [];
      const rows = rowsOf(block, resume, side.has(block)).map((text): Row => ({ text, block: key, heading: block.role === "heading" }));
      return block.label ? [{ text: block.label, block: key, heading: true }, ...rows] : rows;
    }),
    ...(numbered ? foot(i) : []),
  ]);
}

/** Names of sections that every such program knows. */
const KNOWN =
  /^(summary|profile|about( me)?|objective|personal (statement|profile)|(work |professional |relevant )?(experience|history)|employment( history)?|career( history)?|education( and training)?|training|qualifications|(key |core |technical )?skills|competenc(ies|es)|projects?|languages?|certifications?|certificates|licen[cs]es|awards|honou?rs|publications|volunteering|volunteer (work|experience)|interests|hobbies|references|contact)$/i;

/** The first run of digits that can be a telephone number: seven to fifteen of them, and no dates. */
export function phoneIn(text: string): string | undefined {
  return [...text.matchAll(/[+(]?\d[\d() ./-]{5,}\d/g)]
    .map(([match]) => match)
    .find((match) => {
      const digits = match.replace(/\D/g, "").length;
      return digits >= 7 && digits <= 15 && !/^(?:(?:19|20)\d\d[ ./-]*)+$/.test(match) && !/^\d{1,2}[./-]\d{1,2}[./-]\d{4}$/.test(match);
    });
}

export interface Finding {
  id: "name" | "email" | "phone" | "sections" | "dates";
  label: string;
  /** What was found, as it stands in the file. */
  found: string[];
  /** What it could not make sense of. */
  unclear: string[];
}

export function findings(resume: Resume, outline: Outline): Finding[] {
  const blocks = blocksOf(outline);
  const rows = fileRows(outline, resume).flat();
  const all = rows.map((row) => row.text).join("\n");
  const contacts = new Set(blocks.filter((block) => !block.source.section).map((block) => block.key));
  const phone = phoneIn(rows.filter((row) => contacts.has(row.block)).map((row) => row.text).join("\n")) ?? /(?:\+|\(?0)[\d() ./-]{6,}\d/.exec(all)?.[0];
  const names = blocks.flatMap((block: Block) => (block.role === "heading" ? block.parts.map((part) => part.text) : block.label ? [block.label] : [])).filter((name) => name !== spoken(resume.settings, () => t("Contact")));
  const own = new Set(SECTION_KINDS.filter((kind) => kind !== "custom").map((kind) => t(KIND_META[kind].label).toLocaleLowerCase(locale())));
  // Which headings are usual in a language that the page is not in, nobody here knows, so nothing is said about them.
  const abroad = !["", "en", locale()].includes(languageOf(all));
  const latin = /\p{Script=Latin}/u;
  const foreign = (name: string) => abroad || (latin.test(t("Skills")) && !latin.test(name));
  const known = (name: string) => KNOWN.test(name) || own.has(name.toLocaleLowerCase(locale())) || foreign(name);
  const entries = resume.sections.filter((section) => !section.hidden && (section.kind === "experience" || section.kind === "education")).flatMap((section) => section.items.filter((item) => !item.hidden && (item.title.trim() || item.subtitle.trim())));
  const dated = entries.filter((item) => parseDate(item.start) || parseDate(item.end));
  const one = (match: RegExpMatchArray | null) => (match ? [match[0].trim()] : []);
  return [
    { id: "name", label: t("Name"), found: resume.basics.name.trim() ? [resume.basics.name.trim()] : [], unclear: [] },
    { id: "email", label: t("Email"), found: one(all.match(/[^\s@|]+@[^\s@|]+\.[^\s@|]+/)), unclear: [] },
    { id: "phone", label: t("Phone"), found: phone ? [phone.trim()] : [], unclear: [] },
    { id: "sections", label: t("Sections"), found: names.filter(known), unclear: names.filter((name) => !known(name)) },
    { id: "dates", label: t("Jobs and schools with dates"), found: dated.map((item) => item.title.trim() || item.subtitle.trim()), unclear: entries.filter((item) => !dated.includes(item)).map((item) => item.title.trim() || item.subtitle.trim()) },
  ];
}
