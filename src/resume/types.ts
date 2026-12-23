export type SectionKind = "summary" | "experience" | "education" | "skills" | "projects" | "languages" | "certifications" | "custom";

export type TemplateId = "classic" | "modern" | "compact" | "minimal" | "banner";
export type PageSize = "a4" | "letter";
export type DateFormat = "MMM YYYY" | "MMMM YYYY" | "MM/YYYY" | "YYYY";
export type PhotoShape = "circle" | "rounded" | "square";

export interface ContactLink {
  id: string;
  label: string;
  url: string;
}

/** Texts that the app put there itself, and that follow the language of the page until somebody edits them.
 *  Only kept in the browser. Never read these flags from an imported file. */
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

/** One entry inside a section. Every kind uses the same shape and only shows the fields that make sense for it, see KIND_META. */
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
  /** Free text. Lines that start with "- " are bullet points. */
  text: string;
}

export interface Section extends Seeded {
  id: string;
  kind: SectionKind;
  title: string;
  hidden: boolean;
  /** Placed in the narrow column on designs that have one. */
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
  /** The name and the number of the page at the foot of each page, when there are two or more. */
  pageNumbers: boolean;
  /** Months, headings nobody has renamed and page numbers are in English, whatever the language of the page is. */
  english: boolean;
}

/** The job this version of the resume is for. */
export interface Job extends Seeded {
  company: string;
  role: string;
  advert: string;
  /** Words of the advert that the writer does not want to see again. */
  ignored: string[];
  /** Words the writer added to the list. */
  added: string[];
}

export interface Letter extends Seeded {
  /** Name and address, one line each. */
  recipient: string;
  /** As it is printed, for example "4 May 2026". */
  date: string;
  subject: string;
  greeting: string;
  text: string;
  closing: string;
}

export interface Resume extends Seeded {
  id: string;
  /** Name of the document in the list, not the person's name. */
  name: string;
  updatedAt: number;
  basics: Basics;
  sections: Section[];
  settings: Settings;
  job: Job;
  letter: Letter | null;
  /** Notes that the writer has read and does not want to see again. */
  quiet: string[];
}
