import { locale, t } from "@/i18n";
import { DATE_FORMATS, DEFAULT_SETTINGS, FONT_PAIRS, KIND_META, LIMITS, TEMPLATES, newId, newItem, newSection } from "./defaults";
import { displayUrl, formatRange, joinList, parseLines, splitList, stripInline } from "./text";
import type { Basics, Item, Resume, Section, SectionKind, Settings } from "./types";

export const FILE_MARKER = "resumeforge";
export const FILE_VERSION = 1;

type Loose = Record<string, unknown>;

const isObj = (v: unknown): v is Loose => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown, max = 4000): string => (typeof v === "string" ? v.slice(0, max) : typeof v === "number" ? String(v) : "");
const bool = (v: unknown, fallback = false): boolean => (typeof v === "boolean" ? v : fallback);
const num = (v: unknown, min: number, max: number, fallback: number): number =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

function cleanPhoto(v: unknown): string {
  // Only inline raster images are accepted, and only below roughly 1.5 MB.
  return typeof v === "string" && /^data:image\/(jpeg|png|webp);base64,/.test(v) && v.length < 2_000_000 ? v : "";
}

function seedFields(o: Loose, local: boolean): string[] | undefined {
  if (!local || !Array.isArray(o.builtIn)) return;
  return o.builtIn.slice(0, 40).filter((k): k is string => typeof k === "string");
}

function cleanItem(v: unknown, local: boolean): Item {
  const o = isObj(v) ? v : {};
  return newItem({
    builtIn: seedFields(o, local),
    hidden: bool(o.hidden),
    title: str(o.title, 300),
    subtitle: str(o.subtitle, 300),
    location: str(o.location, 200),
    start: str(o.start, 40),
    end: str(o.end, 40),
    current: bool(o.current),
    url: str(o.url, 500),
    text: str(o.text, 8000),
  });
}

function cleanSection(v: unknown, local: boolean): Section | null {
  if (!isObj(v)) return null;
  const kind = (typeof v.kind === "string" && Object.prototype.hasOwnProperty.call(KIND_META, v.kind) ? v.kind : "custom") as SectionKind;
  const items = arr(v.items).slice(0, 100).map((item) => cleanItem(item, local));
  return newSection(kind, {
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
  };
}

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
    links: arr(b.links)
      .slice(0, 12)
      .filter(isObj)
      .map((l) => ({ id: newId(), label: str(l.label, 80), url: str(l.url, 500) })),
    photo: cleanPhoto(b.photo),
  };
  const sections = arr(o.sections)
    .slice(0, 40)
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

/** Parses an exported ResumeForge file, or a JSON Resume file. Throws with a readable message. */
export function importResumes(json: string): Resume[] {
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

export function exportResumeJson(resume: Resume): string {
  return JSON.stringify(
    { app: FILE_MARKER, version: FILE_VERSION, exportedAt: new Date().toISOString(), resume },
    // Backups contain the displayed text, never internal draft provenance.
    (key, value) => key === "builtIn" ? undefined : value,
    2,
  );
}

/** A plain-text version for pasting into application forms. */
export function toPlainText(resume: Resume): string {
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

  for (const section of resume.sections) {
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

export function fileSlug(resume: Resume): string {
  const base = (resume.basics.name || resume.name || t("resume"))
    // Letters of every alphabet stay: Łukasz became "ukasz" and a Cyrillic or Chinese name became "resume".
    .normalize("NFC")
    .replace(new RegExp("[^\\p{L}\\p{M}\\p{N}]+", "gu"), "-")
    .replace(/^-+|-+$/g, "");
  return base || t("resume");
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
