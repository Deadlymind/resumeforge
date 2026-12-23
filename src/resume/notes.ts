// Calm remarks about a resume: what is missing, what is too long, what stands too far down.
// They are rules of thumb, so each one says what it saw and none of them stops anybody.
import { locale, plural, t } from "../i18n";
import { languageOf, type Place, tokens } from "./advert";
import { figuresIn } from "./look";
import { ops } from "./ops";
import { type Block, blocksOf, type Outline, textOf, wordsIn } from "./outline";
import { hrefFor, isNow, LONG_BULLET, parseDate, parseLines } from "./text";
import type { Item, Resume, Section } from "./types";

export interface Note {
  id: string;
  /** The block it stands beside. */
  block: string;
  source: Block["source"];
  /** The field in the personal details, for notes about those. */
  field?: "name" | "email" | "phone";
  text: string;
  /** The words it is about. */
  mark?: Place;
  /** What the button does that comes with it: a change, or a design tight enough for so many pages. */
  action?: { label: string; recipe: (resume: Resume) => Resume } | { label: string; fit: 1 | 2 };
}

/** Words that a point can start with and that are no verbs. */
const NO_VERB = new Set(
  "responsible responsibility responsibilities duties duty tasks task role roles in on at for with as from during while the a an my i we our various several many multiple daily weekly monthly general main key successful successfully excellent strong good great extensive experience experienced knowledge participation member part assistance daily overall also all accountable tasked".split(" "),
);
const NOUN = /(tion|sion|ment|ness|ance|ence|ity|ship|management)$/;
/** Words with such an ending that are verbs as well. */
const VERB = new Set("question position function transition auction commission document implement complement supplement experiment comment augment balance finance advance enhance influence reference evidence envision mention station caution ration petition condition partition provision".split(" "));

/** The first word of a point when it is surely not a verb, or null. Only for English. */
export function weakStart(text: string): { word: string; from: number; to: number } | null {
  const [first] = tokens(text);
  if (!first) return null;
  const word = first.text.toLowerCase();
  if (/^\d/.test(word) || VERB.has(word)) return null;
  return NO_VERB.has(word) || NOUN.test(word) ? { word: first.text, from: first.from, to: first.to } : null;
}

const DATED = new Set(["experience", "education"]);
const POINTS = 6;

function entryNotes(section: Section, item: Item, blocks: readonly Block[], english: boolean): Note[] {
  const out: Note[] = [];
  const lines = blocks.filter((block) => block.source.section === section.id && block.source.item === item.id);
  const head = lines.find((block) => block.role === "entry");
  const bullets = lines.filter((block) => block.role === "bullet");
  const near = head ?? lines[0];
  if (!near) return out;
  const source = { section: section.id, item: item.id };

  if (DATED.has(section.kind) && !item.start.trim() && !item.end.trim()) out.push({ id: `dates/${item.id}`, block: near.key, source, text: t("No dates here. Readers look for them.") });
  for (const date of [item.start, item.current ? "" : item.end]) {
    if (date.trim() && !parseDate(date) && !isNow(date)) out.push({ id: `date/${item.id}/${date}`, block: near.key, source, text: t("“{date}” is printed as you typed it. A month and a year can be formatted, such as 03/2021.", { date: date.trim() }) });
  }
  for (const bullet of bullets) {
    const text = textOf(bullet);
    const weak = english ? weakStart(text) : null;
    if (weak) out.push({ id: `verb/${bullet.key}`, block: bullet.key, source: bullet.source, text: t("Starts with “{word}”. A verb says what you did: led, built, cut.", { word: weak.word }), mark: { block: bullet.key, part: "text", from: weak.from, to: weak.to } });
    if (text.length > LONG_BULLET) out.push({ id: `long/${bullet.key}`, block: bullet.key, source: bullet.source, text: t("{count} characters. A point of up to {limit} is read to its end.", { count: text.length, limit: LONG_BULLET }) });
  }
  if (section.kind !== "experience" && section.kind !== "projects") return out;
  if (bullets.length > POINTS) out.push({ id: `many/${item.id}`, block: near.key, source, text: plural(bullets.length, "{count} point. Four to six are read, so keep the strongest.", "{count} points. Four to six are read, so keep the strongest.") });
  if (bullets.length > 1) {
    const at = bullets.findIndex((bullet) => figuresIn(textOf(bullet)).length > 0);
    const proof = bullets[at];
    if (at < 0) out.push({ id: `figure/${item.id}`, block: near.key, source, text: t("No figure in any of these points. How many, how much, how often?") });
    else if (at > 1 && proof) {
      const line = proof.source.line ?? 0;
      out.push({
        id: `order/${proof.key}`,
        block: proof.key,
        source: proof.source,
        text: t("Your first point with a figure stands in place {place}. Few readers get there in seven seconds.", { place: at + 1 }),
        action: { label: t("Move it to the top"), recipe: ops.patchItem(section.id, item.id, { text: lineToTop(item.text, line) }) },
      });
    }
  }
  return out;
}

/** Moves one line of a text in front of the first bullet point. */
export function lineToTop(text: string, line: number): string {
  const lines = text.split(/\r?\n/);
  const [moved] = lines.splice(line, 1);
  if (moved === undefined) return text;
  const first = lines.findIndex((one) => parseLines(one)[0]?.type === "bullet");
  lines.splice(Math.max(0, first), 0, moved);
  return lines.join("\n");
}

export function notesOf(resume: Resume, outline: Outline): Note[] {
  const blocks = blocksOf(outline);
  const out: Note[] = [];
  const header = (blocks.find((block) => block.role === "header" || block.role === "contacts") ?? blocks[0])?.key ?? "";
  const contacts = blocks.find((block) => block.role === "contacts")?.key ?? header;
  const { name, email, phone } = resume.basics;
  // Somebody who has just begun knows that the rest is still missing.
  const begun = blocks.some((block) => block.source.section);
  if (!name.trim() && begun) out.push({ id: "name", block: header, source: {}, field: "name", text: t("Your name is missing.") });
  if (!email.trim() && begun) out.push({ id: "email", block: contacts, source: {}, field: "email", text: t("No email address yet, so nobody can answer you.") });
  else if (email.trim() && !hrefFor(email, "email")) out.push({ id: "email", block: contacts, source: {}, field: "email", text: t("This email address looks incomplete.") });
  if (!phone.trim() && begun) out.push({ id: "phone", block: contacts, source: {}, field: "phone", text: t("No phone number. Many recruiters call first.") });

  const all = blocks.map(textOf).join("\n");
  const english = (languageOf(all) || locale()) === "en";
  // Months and headings follow the page. Somebody who applies abroad writes in English on a page in another language.
  if (english && locale() !== "en" && !resume.settings.english) {
    const renamed = new Set(resume.sections.filter((section) => section.title.trim() && !section.builtIn?.includes("title")).map((section) => section.id));
    const near = blocks.find((block) => (block.role === "heading" || block.label ? !renamed.has(block.source.section ?? "") : block.parts.some((part) => part.id === "dates" && /\p{L}/u.test(part.text))));
    if (near) out.push({ id: "english", block: near.key, source: near.source, text: t("Your text is in English, the dates and headings are not."), action: { label: t("Put them in English"), recipe: ops.settings({ english: true }) } });
  }
  for (const section of resume.sections) {
    if (section.hidden) continue;
    const mine = blocks.filter((block) => block.source.section === section.id);
    if (section.kind === "summary") {
      const words = mine.filter((block) => block.role !== "heading").reduce((sum, block) => sum + wordsIn(textOf(block)).length, 0);
      const first = mine.find((block) => block.role !== "heading");
      if (words > 75 && first) out.push({ id: `summary/${section.id}`, block: first.key, source: first.source, text: plural(words, "{count} word. Two to four sentences are enough here.", "{count} words. Two to four sentences are enough here.") });
      continue;
    }
    for (const item of section.items) if (!item.hidden) out.push(...entryNotes(section, item, mine, english));
  }
  return out;
}

/** A few lines alone on the last page, or more pages than people read. `share` says how much of the last page is used. */
export function lengthNote(pages: number, share: number, first: Block | undefined): Note | null {
  if (pages < 2 || !first) return null;
  const few = share < 0.2;
  if (!few && pages === 2) return null;
  const goal = pages === 2 ? 1 : 2;
  return {
    id: `length/${pages}${few ? "/few" : ""}`,
    block: first.key,
    source: first.source,
    text: few ? t("Only a few lines stand on this page.") : t("Most resumes read best at one or two pages."),
    // From four pages to two is more than a tighter design can do.
    action: pages > 3 ? undefined : { label: goal === 1 ? t("Fit to one page") : t("Fit to two pages"), fit: goal },
  };
}

/** Sections that are switched on and hold nothing. They are not printed, and nothing on the paper says so. */
export const emptySections = (resume: Resume, outline: Outline): Section[] => {
  const printed = new Set(blocksOf(outline).map((block) => block.source.section));
  return resume.sections.filter((section) => !section.hidden && !printed.has(section.id));
};
