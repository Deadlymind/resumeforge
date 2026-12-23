import { createContext, use } from "react";
import type { Note } from "@/resume/notes";
import type { Update } from "@/resume/ops";
import type { Block, Outline } from "@/resume/outline";
import type { Resume } from "@/resume/types";

export type Panel = "write" | "design" | "letter" | "advert";

/** A field of the form. `field` is what stands in its `data-field`. */
export interface Place {
  panel: Panel;
  section?: string;
  item?: string;
  field: string;
  /** For a longer text: the line where the cursor goes. */
  line?: number;
}

/** Which section is open, and which entry in each of them. */
export interface Open {
  section: string | null;
  items: Readonly<Record<string, string | null>>;
}

/** What the parts of the editor share. */
export interface Bench {
  /** The resume as it is stored. */
  raw: Resume;
  /** The resume as it is shown: words of the example in the language of the page. */
  resume: Resume;
  outline: Outline;
  update: Update;
  /** Whether there is a side column in this design. */
  columns: boolean;
  notes: readonly Note[];
  /** The notes stand beside the paper. Otherwise the form shows them. */
  beside: boolean;
  open: Open;
  setOpen: (change: (open: Open) => Open) => void;
  /** Opens the field and puts the cursor there. */
  goTo: (place: Place) => void;
  /** Tightens the design until the resume needs no more pages than this. */
  fit: (pages: 1 | 2) => void;
}

export const BenchContext = createContext<Bench | null>(null);
export function useBench(): Bench {
  const bench = use(BenchContext);
  if (!bench) throw new Error("useBench needs a BenchContext around it.");
  return bench;
}

/** The personal details are a section too, and always there. */
export const BASICS = "basics";

const ENTRY: Record<string, string> = { dates: "start", list: "text" };
const LETTER: Record<string, string> = { to: "recipient" };

/** Where the words of a block were typed. `part` is the piece of it that was clicked. */
export function placeOf(block: Block, part = "text"): Place {
  const { section, item, line } = block.source;
  if (section === "letter") return { panel: "letter", field: `letter.${LETTER[item ?? ""] ?? item}`, line };
  if (!section) {
    const field = part === "text" ? (block.role === "contacts" ? "email" : "name") : part;
    return { panel: "write", section: BASICS, field: field === "photo" ? "photo" : `basics.${field}` };
  }
  if (block.role === "heading" || !item) return { panel: "write", section, field: `${section}.title` };
  // Languages stand side by side in one block: their parts name the entry they belong to.
  const [name = "text", own = item] = part.split(":");
  return { panel: "write", section, item: own, field: `${own}.${ENTRY[name] ?? name}`, line };
}
