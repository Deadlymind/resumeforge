import type { Item, Resume, Section, SectionKind, Settings, TemplateId } from "./types";

export function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID().slice(0, 12);
  return Math.random().toString(36).slice(2, 14);
}

interface FieldMeta {
  label: string;
  placeholder: string;
}

export interface KindMeta {
  label: string;
  /** Singular noun used on the "Add …" button. */
  noun: string;
  description: string;
  sidebar: boolean;
  /** A section that is one block of text and has no entry list. */
  single?: boolean;
  fields: {
    title?: FieldMeta;
    subtitle?: FieldMeta;
    location?: FieldMeta;
    dates?: "range" | "single";
    url?: FieldMeta;
    text?: FieldMeta & { bullets: boolean; rows: number };
  };
}

export const KIND_META: Record<SectionKind, KindMeta> = {
  summary: {
    label: "Summary",
    noun: "summary",
    description: "Two to four sentences about who you are and what you offer.",
    sidebar: false,
    single: true,
    fields: {
      text: {
        label: "Summary",
        placeholder: "Product designer with 8 years of experience shipping consumer apps…",
        bullets: false,
        rows: 5,
      },
    },
  },
  experience: {
    label: "Work experience",
    noun: "position",
    description: "Jobs, internships and freelance work, newest first.",
    sidebar: false,
    fields: {
      title: { label: "Job title", placeholder: "Senior Product Designer" },
      subtitle: { label: "Employer", placeholder: "Northwind Labs" },
      location: { label: "Location", placeholder: "Lisbon, Portugal" },
      dates: "range",
      text: {
        label: "What you did",
        placeholder: "- Led the redesign of the onboarding flow, raising activation by 18%",
        bullets: true,
        rows: 5,
      },
    },
  },
  education: {
    label: "Education",
    noun: "school",
    description: "Degrees, diplomas and relevant courses.",
    sidebar: false,
    fields: {
      title: { label: "Degree or course", placeholder: "BSc Computer Science" },
      subtitle: { label: "School", placeholder: "University of Porto" },
      location: { label: "Location", placeholder: "Porto, Portugal" },
      dates: "range",
      text: { label: "Details", placeholder: "Graduated with honours. Thesis on…", bullets: true, rows: 3 },
    },
  },
  skills: {
    label: "Skills",
    noun: "skill group",
    description: "Group related skills, for example “Design: Figma, prototyping”.",
    sidebar: true,
    fields: {
      title: { label: "Group name (optional)", placeholder: "Design" },
      text: {
        label: "Skills, separated by commas",
        placeholder: "Figma, Prototyping, Design systems",
        bullets: false,
        rows: 2,
      },
    },
  },
  projects: {
    label: "Projects",
    noun: "project",
    description: "Side projects, open source work and case studies.",
    sidebar: false,
    fields: {
      title: { label: "Project name", placeholder: "Trailhead" },
      subtitle: { label: "Role or stack", placeholder: "React Native, Supabase" },
      url: { label: "Link", placeholder: "github.com/you/trailhead" },
      dates: "range",
      text: {
        label: "Description",
        placeholder: "- Built an offline-first hiking app used by 4,000 people",
        bullets: true,
        rows: 4,
      },
    },
  },
  languages: {
    label: "Languages",
    noun: "language",
    description: "Languages you speak and how well.",
    sidebar: true,
    fields: {
      title: { label: "Language", placeholder: "Portuguese" },
      subtitle: { label: "Level", placeholder: "Native" },
    },
  },
  certifications: {
    label: "Certifications",
    noun: "certification",
    description: "Certificates, licences and awards.",
    sidebar: true,
    fields: {
      title: { label: "Name", placeholder: "Google UX Design Certificate" },
      subtitle: { label: "Issuer", placeholder: "Coursera" },
      dates: "single",
      url: { label: "Link", placeholder: "credential.example/abc123" },
    },
  },
  custom: {
    label: "Custom section",
    noun: "entry",
    description: "Anything else: volunteering, publications, interests, references.",
    sidebar: false,
    fields: {
      title: { label: "Title", placeholder: "Volunteer mentor" },
      subtitle: { label: "Subtitle", placeholder: "Code Club" },
      location: { label: "Location", placeholder: "Remote" },
      dates: "range",
      url: { label: "Link", placeholder: "example.org" },
      text: { label: "Details", placeholder: "- Mentored 12 students through their first app", bullets: true, rows: 4 },
    },
  },
};

export const SECTION_KINDS = Object.keys(KIND_META) as SectionKind[];

export interface FontFamily {
  id: string;
  label: string;
  /** Family name used in CSS. Prefixed so a locally installed copy is never used. */
  css: string;
  fallback: string;
  /** Available faces, keyed by weight with an "i" suffix for italics. */
  faces: Record<string, string>;
}

function faces(prefix: string, keys: string[]): Record<string, string> {
  return Object.fromEntries(keys.map((k) => [k, `/fonts/${prefix}-${k}.ttf`]));
}

const FULL = ["400", "400i", "600", "700"];

export const FONT_FAMILIES: Record<string, FontFamily> = {
  inter: { id: "inter", label: "Inter", css: "RF Inter", fallback: "Arial, sans-serif", faces: faces("inter", FULL) },
  "dm-sans": {
    id: "dm-sans",
    label: "DM Sans",
    css: "RF DM Sans",
    fallback: "Arial, sans-serif",
    faces: faces("dm-sans", FULL),
  },
  lato: {
    id: "lato",
    label: "Lato",
    css: "RF Lato",
    fallback: "Arial, sans-serif",
    faces: faces("lato", ["400", "400i", "700"]),
  },
  "source-serif-4": {
    id: "source-serif-4",
    label: "Source Serif 4",
    css: "RF Source Serif",
    fallback: "Georgia, serif",
    faces: faces("source-serif-4", FULL),
  },
  "eb-garamond": {
    id: "eb-garamond",
    label: "EB Garamond",
    css: "RF EB Garamond",
    fallback: "Georgia, serif",
    faces: faces("eb-garamond", FULL),
  },
  "playfair-display": {
    id: "playfair-display",
    label: "Playfair Display",
    css: "RF Playfair",
    fallback: "Georgia, serif",
    faces: faces("playfair-display", ["600", "700"]),
  },
};

export interface FontPair {
  id: string;
  label: string;
  note: string;
  heading: string;
  body: string;
  /** Serif faces look smaller at the same size, so they get a small boost. */
  scale: number;
}

export const FONT_PAIRS: FontPair[] = [
  { id: "inter", label: "Inter", note: "Clean sans serif", heading: "inter", body: "inter", scale: 1 },
  {
    id: "editorial",
    label: "Source Serif + Inter",
    note: "Serif headings, sans text",
    heading: "source-serif-4",
    body: "inter",
    scale: 1,
  },
  {
    id: "source-serif",
    label: "Source Serif",
    note: "Bookish serif",
    heading: "source-serif-4",
    body: "source-serif-4",
    scale: 1.02,
  },
  {
    id: "garamond",
    label: "EB Garamond",
    note: "Traditional serif",
    heading: "eb-garamond",
    body: "eb-garamond",
    scale: 1.12,
  },
  {
    id: "elegant",
    label: "Playfair + Lato",
    note: "High-contrast headings",
    heading: "playfair-display",
    body: "lato",
    scale: 1.02,
  },
  { id: "dm-sans", label: "DM Sans", note: "Friendly geometric", heading: "dm-sans", body: "dm-sans", scale: 1 },
  { id: "lato", label: "Lato", note: "Warm humanist sans", heading: "lato", body: "lato", scale: 1.02 },
];

export function getFontPair(id: string): FontPair {
  return FONT_PAIRS.find((p) => p.id === id) ?? FONT_PAIRS[0];
}

export const ACCENTS: { name: string; value: string }[] = [
  { name: "Ink", value: "#1f2937" },
  { name: "Navy", value: "#1e3a5f" },
  { name: "Cobalt", value: "#2456c9" },
  { name: "Teal", value: "#0f766e" },
  { name: "Forest", value: "#2f6b3a" },
  { name: "Ember", value: "#c2410c" },
  { name: "Crimson", value: "#b3261e" },
  { name: "Plum", value: "#7c3a8a" },
];

export const TEMPLATES: { id: TemplateId; name: string; blurb: string }[] = [
  { id: "classic", name: "Classic", blurb: "Centred header, ruled headings, one column" },
  { id: "modern", name: "Modern", blurb: "Coloured sidebar for contact details and skills" },
  { id: "compact", name: "Compact", blurb: "Dense single column that fits more on a page" },
  { id: "minimal", name: "Minimal", blurb: "Quiet labels in the margin and plenty of air" },
  { id: "banner", name: "Banner", blurb: "Bold colour header with a side column" },
];

/** Page sizes in PDF points (1/72 inch). */
export const PAGE_SIZES = {
  a4: { label: "A4", detail: "210 × 297 mm", width: 595.28, height: 841.89 },
  letter: { label: "US Letter", detail: "8.5 × 11 in", width: 612, height: 792 },
} as const;

export const DATE_FORMATS = ["MMM YYYY", "MMMM YYYY", "MM/YYYY", "YYYY"] as const;

export const LIMITS = {
  fontSize: { min: 8.5, max: 12, step: 0.25 },
  lineHeight: { min: 1.15, max: 1.7, step: 0.05 },
  spacing: { min: 0.6, max: 1.6, step: 0.05 },
  margin: { min: 8, max: 26, step: 1 },
};

export const DEFAULT_SETTINGS: Settings = {
  template: "classic",
  accent: "#1e3a5f",
  fontPair: "inter",
  fontSize: 10,
  lineHeight: 1.4,
  spacing: 1,
  margin: 16,
  pageSize: "a4",
  dateFormat: "MMM YYYY",
  showPhoto: true,
  photoShape: "circle",
};

export function newItem(partial: Partial<Item> = {}): Item {
  return {
    id: newId(),
    hidden: false,
    title: "",
    subtitle: "",
    location: "",
    start: "",
    end: "",
    current: false,
    url: "",
    text: "",
    ...partial,
  };
}

export function newSection(kind: SectionKind, partial: Partial<Section> = {}): Section {
  const meta = KIND_META[kind];
  return {
    id: newId(),
    kind,
    title: kind === "custom" ? "Custom section" : meta.label,
    builtIn: partial.title === undefined ? ["title"] : undefined,
    hidden: false,
    sidebar: meta.sidebar,
    items: meta.single ? [newItem()] : [],
    ...partial,
  };
}

export function blankResume(name = "Untitled resume"): Resume {
  return {
    id: newId(),
    name,
    builtIn: ["name"],
    updatedAt: Date.now(),
    basics: { name: "", headline: "", email: "", phone: "", location: "", website: "", links: [], photo: "" },
    sections: [
      newSection("summary"),
      newSection("experience", { items: [newItem()] }),
      newSection("education", { items: [newItem()] }),
      newSection("skills", { items: [newItem()] }),
    ],
    settings: { ...DEFAULT_SETTINGS },
  };
}
