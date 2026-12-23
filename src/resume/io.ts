import { locale, t } from "../i18n";
import { DATE_FORMATS, DEFAULT_SETTINGS, KIND_META, LIMITS, NO_JOB, TEMPLATES, newId, newItem, newLetter, newSection } from "./defaults";
import { FONT_PAIRS } from "./fonts";
import { displayUrl, formatRange, joinList, parseLines, splitList, spoken, stripInline } from "./text";
import type { Basics, Item, Job, Letter, Resume, Section, SectionKind, Settings } from "./types";

export const FILE_MARKER = "resumeforge";
export const FILE_VERSION = 2;

type Loose = Record<string, unknown>;

const isObj = (v: unknown): v is Loose => typeof v === "object" && v !== null && !Array.isArray(v);
/** How many texts and entries were too long, so that an import never shortens anything in silence. */
let cut = 0;
const str = (v: unknown, max = 4000): string => {
  if (typeof v !== "string") return typeof v === "number" ? String(v) : "";
  if (v.length > max) cut++;
  return v.slice(0, max);
};
const bool = (v: unknown, fallback = false): boolean => (typeof v === "boolean" ? v : fallback);
const num = (v: unknown, min: number, max: number, fallback: number): number =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
const arr = (v: unknown, max = 200): unknown[] => {
  if (!Array.isArray(v)) return [];
  cut += Math.max(0, v.length - max);
  return v.slice(0, max);
};

function cleanPhoto(v: unknown): string {
  // Only inline raster images are accepted, and only below roughly 1.5 MB.
  return typeof v === "string" && /^data:image\/(jpeg|png|webp);base64,/.test(v) && v.length < 2_000_000 ? v : "";
}

function seedFields(o: Loose, local: boolean): string[] | undefined {
  if (!local || !Array.isArray(o.builtIn)) return;
  return o.builtIn.slice(0, 40).filter((k): k is string => typeof k === "string");
}

/** What this browser stored keeps its ids, so that hidden notes stay hidden. What comes from a file gets new ones. */
const keptId = (o: Loose, local: boolean): string => (local && typeof o.id === "string" && o.id.length <= 80 && o.id) || newId();

function cleanItem(v: unknown, local: boolean): Item {
  const o = isObj(v) ? v : {};
  return newItem({
    id: keptId(o, local),
    builtIn: seedFields(o, local),
    hidden: bool(o.hidden),
    title: str(o.title, 300),
    subtitle: str(o.subtitle, 300),
    location: str(o.location, 200),
    start: str(o.start, 40),
    end: str(o.end, 40),
    current: bool(o.current),
    url: str(o.url, 500),
    text: str(o.text, 20_000),
  });
}

function cleanSection(v: unknown, local: boolean): Section | null {
  if (!isObj(v)) return null;
  const kind = (typeof v.kind === "string" && Object.prototype.hasOwnProperty.call(KIND_META, v.kind) ? v.kind : "custom") as SectionKind;
  const items = arr(v.items).map((item) => cleanItem(item, local));
  return newSection(kind, {
    id: keptId(v, local),
    title: str(v.title, 120) || KIND_META[kind].label,
    builtIn: str(v.title) ? seedFields(v, local) : ["title"],
    hidden: bool(v.hidden),
    sidebar: bool(v.sidebar, KIND_META[kind].sidebar),
    items: KIND_META[kind].single && items.length === 0 ? [newItem()] : items,
  });
}

function cleanSettings(v: unknown): Settings {
  const o = isObj(v) ? v : {};
  const d = DEFAULT_SETTINGS;
  const pick = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
    allowed.includes(value as T) ? (value as T) : fallback;
  return {
    template: pick(o.template, TEMPLATES.map((t) => t.id), d.template),
    accent: typeof o.accent === "string" && /^#[0-9a-f]{6}$/i.test(o.accent) ? o.accent.toLowerCase() : d.accent,
    fontPair: pick(o.fontPair, FONT_PAIRS.map((p) => p.id), d.fontPair),
    fontSize: num(o.fontSize, LIMITS.fontSize.min, LIMITS.fontSize.max, d.fontSize),
    lineHeight: num(o.lineHeight, LIMITS.lineHeight.min, LIMITS.lineHeight.max, d.lineHeight),
    spacing: num(o.spacing, LIMITS.spacing.min, LIMITS.spacing.max, d.spacing),
    margin: num(o.margin, LIMITS.margin.min, LIMITS.margin.max, d.margin),
    pageSize: pick(o.pageSize, ["a4", "letter"] as const, d.pageSize),
    dateFormat: pick(o.dateFormat, DATE_FORMATS, d.dateFormat),
    showPhoto: bool(o.showPhoto, d.showPhoto),
    photoShape: pick(o.photoShape, ["circle", "rounded", "square"] as const, d.photoShape),
    pageNumbers: bool(o.pageNumbers, d.pageNumbers),
    english: bool(o.english, d.english),
  };
}

function cleanJob(v: unknown, local: boolean): Job {
  if (!isObj(v)) return NO_JOB;
  const terms = (list: unknown) => arr(list).map((term) => str(term, 100)).filter(Boolean);
  return { builtIn: seedFields(v, local), company: str(v.company, 200), role: str(v.role, 200), advert: str(v.advert, 40_000), ignored: terms(v.ignored), added: terms(v.added) };
}

const cleanLetter = (v: Loose, local: boolean): Letter =>
  newLetter({ builtIn: seedFields(v, local), recipient: str(v.recipient, 1000), date: str(v.date, 100), subject: str(v.subject, 300), greeting: str(v.greeting, 300), text: str(v.text, 20_000), closing: str(v.closing, 500) });

/** Rebuilds a resume from untrusted data, keeping only known fields and giving everything fresh ids. */
export function cleanResume(v: unknown, fallbackName = "Imported resume", local = false): Resume {
  const o = isObj(v) ? v : {};
  const b = isObj(o.basics) ? o.basics : {};
  const basics: Basics = {
    builtIn: seedFields(b, local),
    name: str(b.name, 200),
    headline: str(b.headline, 300),
    email: str(b.email, 200),
    phone: str(b.phone, 80),
    location: str(b.location, 200),
    website: str(b.website, 300),
    links: arr(b.links, 20)
      .filter(isObj)
      .map((l) => ({ id: keptId(l, local), label: str(l.label, 80), url: str(l.url, 500) })),
    photo: cleanPhoto(b.photo),
  };
  const sections = arr(o.sections, 60)
    .map((section) => cleanSection(section, local))
    .filter((s): s is Section => s !== null);
  return {
    id: newId(),
    name: str(o.name, 120) || basics.name || fallbackName,
    builtIn: str(o.name) || basics.name ? seedFields(o, local) : ["name"],
    updatedAt: Date.now(),
    basics,
    sections,
    settings: cleanSettings(o.settings),
    job: cleanJob(o.job, local),
    letter: isObj(o.letter) ? cleanLetter(o.letter, local) : null,
    // They name entries by their ids, which are new in an imported resume.
    quiet: local ? arr(o.quiet, 500).map((id) => str(id, 300)).filter(Boolean) : [],
  };
}

/** Maps the open JSON Resume format (jsonresume.org) onto ResumeForge sections. */
function fromJsonResume(o: Loose): Resume {
  const b = isObj(o.basics) ? o.basics : {};
  const loc = isObj(b.location) ? b.location : {};
  const sections: Section[] = [];
  const add = (kind: SectionKind, list: unknown, map: (e: Loose) => Partial<Item>, title?: string) => {
    const items = arr(list).filter(isObj).map((e) => newItem(map(e)));
    if (items.length) sections.push(newSection(kind, { items, builtIn: ["title"], ...(title ? { title } : {}) }));
  };
  const bullets = (summary: unknown, highlights: unknown) =>
    [str(summary), ...arr(highlights).map((h) => `- ${str(h)}`)].filter((l) => l.trim()).join("\n");
  // Only a full ISO date is cut to its month; "Jun 2014" or "06/2014" is kept and understood by parseDate.
  const ym = (d: unknown) => {
    const s = str(d, 40).trim();
    const m = /^(\d{4}[-/.]\d{1,2})[-/.T]\d/.exec(s);
    return m ? m[1] : s;
  };

  if (str(b.summary)) sections.push(newSection("summary", { items: [newItem({ text: str(b.summary) })] }));
  add("experience", o.work, (e) => ({
    title: str(e.position),
    subtitle: str(e.name) || str(e.company),
    location: str(e.location),
    start: ym(e.startDate),
    end: ym(e.endDate),
    current: Boolean(str(e.startDate)) && !str(e.endDate),
    text: bullets(e.summary, e.highlights),
  }));
  add("education", o.education, (e) => ({
    title: [str(e.studyType), str(e.area)].filter(Boolean).join(", "),
    subtitle: str(e.institution),
    start: ym(e.startDate),
    end: ym(e.endDate),
    text: str(e.score) ? `Grade: ${str(e.score)}` : "",
    builtIn: str(e.score) ? ["text"] : undefined,
  }));
  add("projects", o.projects, (e) => ({
    title: str(e.name),
    url: str(e.url),
    start: ym(e.startDate),
    end: ym(e.endDate),
    text: bullets(e.description, e.highlights),
  }));
  add("skills", o.skills, (e) => ({ title: str(e.name), text: arr(e.keywords).map((k) => str(k)).join(", ") }));
  add("languages", o.languages, (e) => ({ title: str(e.language), subtitle: str(e.fluency) }));
  add("certifications", o.certificates, (e) => ({ title: str(e.name), subtitle: str(e.issuer), end: ym(e.date), url: str(e.url) }));
  add("custom", o.volunteer, (e) => ({
    title: str(e.position),
    subtitle: str(e.organization),
    start: ym(e.startDate),
    end: ym(e.endDate),
    text: bullets(e.summary, e.highlights),
  }), "Volunteering");
  add("custom", o.awards, (e) => ({ title: str(e.title), subtitle: str(e.awarder), end: ym(e.date), text: str(e.summary) }), "Awards");
  // These three are standard JSON Resume sections too; they used to be dropped without a word.
  add("custom", o.publications, (e) => ({ title: str(e.name), subtitle: str(e.publisher), end: ym(e.releaseDate), url: str(e.url), text: str(e.summary) }), "Publications");
  add("custom", o.interests, (e) => ({ title: str(e.name), text: arr(e.keywords).map((k) => str(k)).join(", ") }), "Interests");
  add("custom", o.references, (e) => ({ title: str(e.name), text: str(e.reference) }), "References");

  return cleanResume({
    name: str(b.name) ? `${str(b.name)} (imported)` : "Imported resume",
    builtIn: [str(b.name) ? "imported" : "name"],
    basics: {
      name: str(b.name),
      headline: str(b.label),
      email: str(b.email),
      phone: str(b.phone),
      location: [str(loc.city), str(loc.region), str(loc.countryCode)].filter(Boolean).join(", "),
      website: str(b.url),
      links: arr(b.profiles)
        .filter(isObj)
        .map((p) => ({ label: str(p.network), url: str(p.url) || str(p.username) })),
    },
    sections,
    settings: DEFAULT_SETTINGS,
  }, "Imported resume", true);
}

export interface Imported {
  resumes: Resume[];
  /** Texts and entries that were longer or more than there is room for. */
  cut: number;
}

/** Reads a file of this app, or a JSON Resume file. Throws with a readable message. */
export function importResumes(json: string): Imported {
  cut = 0;
  const resumes = parse(json);
  return { resumes, cut };
}

function parse(json: string): Resume[] {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    throw new Error(t("That file is not valid JSON."));
  }
  if (!isObj(data)) throw new Error(t("That file does not contain a resume."));
  if (data.app === FILE_MARKER) {
    const list = Array.isArray(data.resumes) ? data.resumes : data.resume ? [data.resume] : [];
    const out = list.filter(isObj).map((r) => cleanResume(r));
    if (!out.length) throw new Error(t("That file does not contain a resume."));
    return out;
  }
  if (isObj(data.basics) && Array.isArray(data.sections)) return [cleanResume(data)];
  if (isObj(data.basics) || Array.isArray(data.work) || Array.isArray(data.education)) return [fromJsonResume(data)];
  throw new Error(t("That file is not a ResumeForge or JSON Resume file."));
}

// Backups contain the displayed text, never internal draft provenance.
const backup = (content: { resume: Resume } | { resumes: readonly Resume[] }): string =>
  JSON.stringify({ app: FILE_MARKER, version: FILE_VERSION, exportedAt: new Date().toISOString(), ...content }, (key, value) => (key === "builtIn" || key === "letter" ? undefined : value), 2);

export const exportResumeJson = (resume: Resume): string => backup({ resume });
export const exportAll = (resumes: readonly Resume[]): string => backup({ resumes });

/** The letter as plain text, for a mail or a form. */
export function letterText(resume: Resume): string {
  const { letter, basics } = resume;
  if (!letter) return "";
  const body = parseLines(letter.text).map((line, i, all) => `${i && !(line.type === "bullet" && all[i - 1]?.type === "bullet") ? "\n" : ""}${line.type === "bullet" ? "- " : ""}${stripInline(line.text)}`);
  const parts = [letter.recipient, letter.date, letter.subject, letter.greeting, body.join("\n"), [letter.closing.trim(), letter.closing.trim() && basics.name.trim()].filter(Boolean).join("\n")];
  return `${parts.map((part) => part.trim()).filter(Boolean).join("\n\n")}\n`;
}

/** A plain-text version for pasting into application forms. */
export const toPlainText = (resume: Resume): string => spoken(resume.settings, () => plainLines(resume));

function plainLines(resume: Resume): string {
  const { basics, settings } = resume;
  const out: string[] = [];
  if (basics.name) out.push(basics.name.toLocaleUpperCase(locale()));
  if (basics.headline) out.push(basics.headline);
  const contact = [basics.email, basics.phone, basics.location, displayUrl(basics.website)].filter((s) => s.trim());
  if (contact.length) out.push(contact.join(" | "));
  for (const l of basics.links) {
    if (l.url.trim()) out.push(l.label.trim() ? `${l.label.trim()}: ${displayUrl(l.url)}` : displayUrl(l.url));
  }

  const body = (text: string) => {
    for (const line of parseLines(text)) out.push(line.type === "bullet" ? `- ${stripInline(line.text)}` : stripInline(line.text));
  };

  for (const section of [...resume.sections].reverse()) {
    if (section.hidden) continue;
    const items = section.items.filter((i) => !i.hidden);
    const push = out.push.bind(out);
    const start = out.length;
    if (section.kind === "skills") {
      for (const it of items) {
        const list = joinList(splitList(it.text));
        if (it.title.trim() || list) push(it.title.trim() && list ? `${it.title.trim()}: ${list}` : it.title.trim() || list);
      }
    } else if (section.kind === "languages") {
      for (const it of items) {
        if (it.title.trim()) push(it.subtitle.trim() ? `${it.title.trim()}: ${it.subtitle.trim()}` : it.title.trim());
      }
    } else if (section.kind === "summary") {
      for (const it of items) body(it.text);
    } else {
      let first = true;
      for (const it of items) {
        const head = joinList([it.title, it.subtitle, it.location].map((s) => s.trim()).filter(Boolean));
        const dates = formatRange(it, settings.dateFormat);
        const hasBody = it.text.trim() || it.url.trim();
        // Same test as the preview: the "current" switch alone does not make an entry.
        if (!head && !hasBody && !it.start.trim() && !it.end.trim()) continue;
        if (!first) push("");
        first = false;
        if (head || dates) push([head, dates].filter(Boolean).join(" | "));
        if (it.url.trim()) push(displayUrl(it.url));
        body(it.text);
      }
    }
    if (out.length > start) {
      const title = (section.title.trim() || t(KIND_META[section.kind].label)).toLocaleUpperCase(locale());
      out.splice(start, 0, "", title, "-".repeat(Math.min(title.length, 40)));
    }
  }
  return out.join("\n").trim() + "\n";
}

