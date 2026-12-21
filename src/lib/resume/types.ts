export type SectionKind =
  | "summary"
  | "experience"
  | "education"
  | "skills"
  | "projects"
  | "languages"
  | "certifications"
  | "custom";

export type TemplateId = "classic" | "modern" | "compact" | "minimal" | "banner";
export type PageSize = "a4" | "letter";
export type DateFormat = "MMM YYYY" | "MMMM YYYY" | "MM/YYYY" | "YYYY";
export type PhotoShape = "circle" | "rounded" | "square";

export interface ContactLink {
  id: string;
  label: string;
  url: string;
}

/** Local draft provenance only. Never read these flags from an imported file. */
export interface Seeded {
  builtIn?: string[];
}

export interface Basics extends Seeded {
  name: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  website: string;
  links: ContactLink[];
  /** Square JPEG data URL, resized in the browser before it is stored. */
  photo: string;
}

/**
 * One entry inside a section. Every section kind uses the same shape and only
 * shows the fields that make sense for it (see `KIND_META`).
 */
export interface Item extends Seeded {
  id: string;
  hidden: boolean;
  title: string;
  subtitle: string;
  location: string;
  start: string;
  end: string;
  current: boolean;
  url: string;
  /** Free text. Lines that start with "- " are bullets. */
  text: string;
}

export interface Section extends Seeded {
  id: string;
  kind: SectionKind;
  title: string;
  hidden: boolean;
  /** Placed in the narrow column on templates that have one. */
  sidebar: boolean;
  items: Item[];
}

export interface Settings {
  template: TemplateId;
  accent: string;
  fontPair: string;
  /** Body size in points. */
  fontSize: number;
  lineHeight: number;
  /** Multiplier for the gaps between sections and entries. */
  spacing: number;
  /** Page margin in millimetres. */
  margin: number;
  pageSize: PageSize;
  dateFormat: DateFormat;
  showPhoto: boolean;
  photoShape: PhotoShape;
}

export interface Resume extends Seeded {
  id: string;
  /** Name of the document in the resume list, not the person's name. */
  name: string;
  updatedAt: number;
  basics: Basics;
  sections: Section[];
  settings: Settings;
}
