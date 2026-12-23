import { t } from "@/i18n";
import { type Geometry, geometryFor } from "@/resume/designs";
import { type Marks, marksOf } from "@/paper/marks";
import { type Look, lookAt } from "@/resume/look";
import { type Outline, outlineOf } from "@/resume/outline";
import { presentResume } from "@/resume/presentation";
import { demoResume } from "@/resume/sample";
import type { Resume, SectionKind, TemplateId } from "@/resume/types";

/** One colour for each design in the row on the front page. */
export const COLOURS: Record<TemplateId, string> = { classic: "#7a1f3d", modern: "#7a1f3d", compact: "#1e3a5f", minimal: "#0f766e", banner: "#c2410c" };

export interface Demo {
  resume: Resume;
  outline: Outline;
  geometry: Geometry;
  look: Look;
  /** The words that are read, for the paper. */
  seen: Marks;
}
const made = new Map<string, Demo>();

/** The sample in a design, in the language of the page. Made once, so it is the same object every time. */
export function demo(language: string, template: TemplateId, first?: SectionKind, accent = COLOURS[template]): Demo {
  const key = [language, template, first, accent].join(" ");
  let found = made.get(key);
  if (!found) {
    const resume = presentResume(demoResume({ template, accent }, first));
    const outline = outlineOf(resume);
    const look = lookAt(outline, template);
    found = { resume, outline, geometry: geometryFor(resume, outline.side.length > 0), look, seen: marksOf(look.words, "seen") };
    made.set(key, found);
  }
  return found;
}

/** The columns of a page that holds everything. */
export const allOn = (outline: Outline) => ({ main: outline.main.map((block) => ({ block })), side: outline.side.map((block) => ({ block })) });

/** Whose resume a picture of a page shows. */
export const pageLabel = (resume: Resume, design: string): string => t("Resume of {name} in the design {design}", { name: resume.basics.name, design: t(design) });
