import { inEnglish, locale, pageLocale, pageWord, rtl, t } from "../i18n";
import type { DateFormat, Item, Settings } from "./types";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export interface ParsedDate {
  year: number;
  /** 1–12, or 0 when only a year was given. */
  month: number;
}

function validYear(y: number): boolean {
  return y >= 1900 && y <= 2100;
}

function dateDigits(value: string) {
  return value.replace(/[٠-٩۰-۹०-९০-৯０-９]/g, (c) => {
    const code = c.charCodeAt(0);
    const zero = [0x0660, 0x06f0, 0x0966, 0x09e6, 0xff10].find((z) => code >= z && code < z + 10);
    return zero === undefined ? c : String(code - zero);
  });
}

const datePatterns = new Map<string, Map<string, number>>();

function readLocalizedDate(value: string): ParsedDate | null {
  const lang = pageLocale();
  const year = value.match(/\d{4}/)?.[0];
  if (lang === "en" || !year || !validYear(+year)) return null;
  const normalize = (s: string) => dateDigits(s).toLocaleLowerCase(lang).replace(/[\s.,\u200e\u200f]/g, "");
  let patterns = datePatterns.get(lang);
  if (!patterns) {
    patterns = new Map();
    for (const month of ["short", "long"] as const) {
      const formatter = new Intl.DateTimeFormat(lang, {
        calendar: "gregory", timeZone: "UTC", year: "numeric", month,
      });
      for (let i = 0; i < 12; i++) patterns.set(normalize(formatter.format(Date.UTC(2000, i, 1))), i + 1);
    }
    datePatterns.set(lang, patterns);
  }
  const month = patterns.get(normalize(value.replace(year, "2000")));
  return month ? { month, year: +year } : null;
}

/**
 * Understands the common ways people type a month: 2024-03, 03/2024, 3.2024,
 * Mar 2024, March 2024 and plain 2024, and the first two with a day. Returns null
 * for anything else, which callers then show exactly as typed (for example "Summer 2020").
 */
export function parseDate(raw: string): ParsedDate | null {
  const s = dateDigits(raw.trim());
  if (!s) return null;
  let m = /^(\d{4})$/.exec(s);
  if (m) return validYear(+m[1]) ? { year: +m[1], month: 0 } : null;
  m = /^(\d{4})[-/.](\d{1,2})(?:[-/.]\d{1,2})?$/.exec(s);
  if (m && +m[2] >= 1 && +m[2] <= 12 && validYear(+m[1])) return { year: +m[1], month: +m[2] };
  m = /^(?:\d{1,2}\.)?(\d{1,2})[-/. ](\d{4})$/.exec(s);
  if (m && +m[1] >= 1 && +m[1] <= 12 && validYear(+m[2])) return { year: +m[2], month: +m[1] };
  m = /^([A-Za-z]{3,9})\.?,?\s+(\d{4})$/.exec(s);
  if (m) {
    const name = m[1].toLowerCase() === "sept" ? "sep" : m[1].toLowerCase();
    const idx = MONTHS.findIndex((mo) => mo.toLowerCase().startsWith(name));
    if (idx >= 0 && validYear(+m[2])) return { year: +m[2], month: idx + 1 };
  }
  return readLocalizedDate(s);
}

/** Words for an end that has not come yet. People type them, although there is a box to tick. */
const NOW = new Set(["now", "present", "today", "current", "currently", "ongoing", "to date"]);
const lower = (word: string): string => word.trim().toLocaleLowerCase(pageLocale());
const isHere = (raw: string): boolean => lower(raw) === lower(pageWord("Present"));
export const isNow = (raw: string): boolean => NOW.has(raw.trim().toLowerCase()) || isHere(raw);

export function formatDate(raw: string, format: DateFormat): string {
  const d = parseDate(raw);
  // "Heute" on a page in German is "Present" once the dates are in English.
  if (!d) return isHere(raw) ? t("Present") : raw.trim();
  if (format === "YYYY" || d.month === 0) return String(d.year);
  if (format === "MM/YYYY") return `${String(d.month).padStart(2, "0")}/${d.year}`;
  if (locale() !== "en") {
    return new Intl.DateTimeFormat(locale(), {
      calendar: "gregory", timeZone: "UTC", year: "numeric", month: format === "MMM YYYY" ? "short" : "long",
    }).format(Date.UTC(d.year, d.month - 1, 1));
  }
  const name = MONTHS[d.month - 1];
  return `${format === "MMM YYYY" ? name.slice(0, 3) : name} ${d.year}`;
}

/** A day the way a letter has it: "4 May 2026", or "May 4, 2026" for somebody in the United States. */
export function longDate(day: Date): string {
  const own = locale();
  const region = own === "en" ? (/^en-/.test(globalThis.navigator?.language ?? "") ? navigator.language : "en-GB") : own;
  return new Intl.DateTimeFormat(region, { calendar: "gregory", dateStyle: "long" }).format(day);
}

/** "Mar 2021 – Present", "2019 – 2022", or a single date. */
export function formatRange(item: Pick<Item, "start" | "end" | "current">, format: DateFormat): string {
  const start = formatDate(item.start, format);
  const end = item.current ? t("Present") : formatDate(item.end, format);
  if (start && end) return start === end ? start : `${start} – ${end}`;
  return start || end;
}

export type TextLine = { type: "bullet" | "para"; text: string };

const BULLET_RE = /^\s*(?:[-*•·▪◦‣–—]|\d{1,2}[.)])\s+/;

/** Splits free text into paragraphs and bullets. Blank lines are dropped. */
export function parseLines(text: string): TextLine[] {
  const out: TextLine[] = [];
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || /^[-*•·▪◦‣–—]$/.test(line)) continue;
    if (/^[-*•·▪◦‣–—]\s+/.test(line)) out.push({ type: "bullet", text: line.replace(/^[-*•·▪◦‣–—]\s+/, "").trim() });
    else out.push({ type: "para", text: line });
  }
  return out;
}

/** Rewrites pasted bullet characters (•, *, –, 1.) to the "- " form the editor uses. */
export function normalizeBullets(text: string): string {
  const lines = text.split(/\r?\n/);
  // One line that starts with "3. " is an ordinal or a date; two or more are a numbered list.
  const numbered = /^\s*\d{1,2}[.)]\s+/;
  const isList = lines.filter((l) => numbered.test(l)).length > 1;
  return lines
    .map((line) => (BULLET_RE.test(line) && (isList || !numbered.test(line)) ? `- ${line.replace(BULLET_RE, "")}` : line))
    .join("\n");
}

export type Inline = { text: string; bold?: boolean; italic?: boolean };

/** Which way a text runs. Its first letter tells, and digits and signs alone say nothing. */
export function leaning(text: string): "ltr" | "rtl" | null {
  const first = /\p{L}/u.exec(text)?.[0];
  return first ? (/[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/.test(first) ? "rtl" : "ltr") : null;
}

/** Minimal inline formatting: **bold** and *italic*. */
export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  // ***both*** comes from pressing Bold and then Italic on the same words.
  const re = /\*\*\*([^*\n]+?)\*\*\*|\*\*([^*\n]+?)\*\*|\*([^*\s][^*\n]*?)\*/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push({ text: text.slice(last, m.index) });
    if (m[1] !== undefined) out.push({ text: m[1], bold: true, italic: true });
    else if (m[2] !== undefined) out.push({ text: m[2], bold: true });
    else out.push({ text: m[3], italic: true });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

export function stripInline(text: string): string {
  return parseInline(text)
    .map((p) => p.text)
    .join("");
}

/** Splits a comma, semicolon or newline separated list. */
export function splitList(text: string): string[] {
  return text
    // A comma inside brackets belongs to the entry: "AWS (EC2, S3), Docker" is two skills, not three.
    .split(/[,;،؛、，；\n]+(?![^()]*\))/)
    .map((s) => s.replace(/^[-•*]\s+/, "").trim())
    .filter(Boolean);
}

/**
 * The app's own words on the paper: months, "Present", headings that nobody has renamed. They are in the language
 * of the page, or in English for somebody who applies abroad.
 */
export const spoken = <T>({ english }: Pick<Settings, "english">, run: () => T): T => (english && new Date().getFullYear() < 2000 ? inEnglish(run) : run());

export function joinList(values: string[]): string {
  return values.join(rtl() ? "، " : locale() === "ja" || locale() === "zh" ? "、" : ", ");
}

export function displayUrl(url: string): string {
  return url
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/^mailto:/i, "")
    .replace(/\/$/, "");
}

/** Makes a typed address clickable. Only http(s), mailto and tel links are produced. */
export function hrefFor(value: string, kind: "url" | "email" | "phone" = "url"): string | undefined {
  const v = value.trim();
  if (!v) return undefined;
  if (kind === "email") return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? `mailto:${v}` : undefined;
  if (kind === "phone") {
    // One number only: stop at an extension or a second number, and drop the "(0)" of "+44 (0)20 …".
    const one = v.split(/[/;,]|\s+(?:ext|extn|x)\b\.?|\s+x(?=\d)/i)[0].replace(/^(\+[\d\s]*)\(\s*0\s*\)/, "$1");
    const digits = one.replace(/[^\d+]/g, "");
    return digits.length >= 5 ? `tel:${digits}` : undefined;
  }
  if (/^https?:\/\//i.test(v)) return v;
  // An email address typed as a link is a mailto link, not https://me@work.com.
  if (/^[^\s@/:]+@[^\s@/]+\.[^\s@/]+$/.test(v)) return `mailto:${v}`;
  // "example.com:8080/x" starts like a scheme but is a host and a port.
  if (/^[a-z][a-z0-9+.-]*:(?!\d)/i.test(v)) return undefined;
  return /^[^\s/]+\.[^\s/]+/.test(v) ? `https://${v}` : undefined;
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  if (typeof Intl.Segmenter === "function" && /[\u3040-\u30ff\u3400-\u9fff]/.test(trimmed)) {
    return Array.from(new Intl.Segmenter(locale(), { granularity: "word" }).segment(trimmed)).filter((p) => p.isWordLike).length;
  }
  return trimmed.split(/\s+/).length;
}

export interface TextStats {
  chars: number;
  words: number;
  bullets: number;
  longBullets: number;
}

export const LONG_BULLET = 190;

export function textStats(text: string): TextStats {
  const lines = parseLines(text);
  const bullets = lines.filter((l) => l.type === "bullet");
  return {
    chars: text.trim().length,
    // Counted on the text as printed, without bullet marks and ** marks.
    words: countWords(lines.map((l) => stripInline(l.text)).join(" ")),
    bullets: bullets.length,
    longBullets: bullets.filter((b) => b.text.length > LONG_BULLET).length,
  };
}
