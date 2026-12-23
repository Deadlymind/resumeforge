import { PAGE_SIZES } from "./defaults";
import { facesFor } from "./fonts";
import type { Resume, TemplateId } from "./types";

export interface Design {
  /** `single`: one column. `sidebar`: a coloured column from the top edge to the bottom. `banner`: a coloured header and a plain side column. */
  layout: "single" | "sidebar" | "banner";
  /** Where the name and the contact details go. */
  header: "centred" | "split" | "left" | "sidebar" | "band";
  /** Section names stand in a column of their own beside the text. */
  labels: boolean;
  /** Title, employer and place on one line, or on two. */
  entry: "stacked" | "inline";
  bullet: string;
  /** Space above a section, below its name, between entries and between lines, in em. */
  gaps: { section: number; title: number; entry: number; line: number };
  /** How many words of a paragraph are read in passing: a wide line gets more than a narrow one. */
  paragraph: number;
}

export const DESIGNS: Readonly<Record<TemplateId, Design>> = {
  classic: { layout: "single", header: "centred", labels: false, entry: "stacked", bullet: "•", gaps: { section: 1.35, title: 0.5, entry: 0.8, line: 0.16 }, paragraph: 6 },
  modern: { layout: "sidebar", header: "sidebar", labels: false, entry: "stacked", bullet: "•", gaps: { section: 1.5, title: 0.5, entry: 0.85, line: 0.18 }, paragraph: 5 },
  compact: { layout: "single", header: "split", labels: false, entry: "inline", bullet: "•", gaps: { section: 0.85, title: 0.3, entry: 0.5, line: 0.06 }, paragraph: 6 },
  minimal: { layout: "single", header: "left", labels: true, entry: "stacked", bullet: "–", gaps: { section: 4.7, title: 0, entry: 2.95, line: 0.2 }, paragraph: 6 },
  banner: { layout: "banner", header: "band", labels: false, entry: "stacked", bullet: "•", gaps: { section: 1.4, title: 0.5, entry: 0.8, line: 0.16 }, paragraph: 5 },
};

export const PX_PER_PT = 96 / 72;
const PX_PER_MM = 96 / 25.4;

export interface Column {
  key: "main" | "side";
  /** From the edge where lines begin. */
  start: number;
  width: number;
}

/** Measures of a page in CSS pixels, 96 to the inch. */
export interface Geometry {
  width: number;
  height: number;
  margin: number;
  /** Body size, which is also the em of the paper. */
  em: number;
  top: number;
  bottom: number;
  /** Space between a coloured header and the columns below it. */
  bandGap: number;
  columns: Column[];
  /** Width of the coloured column, 0 without one. */
  tinted: number;
}

export function geometryFor(resume: Resume, hasSide: boolean, letter = false): Geometry {
  const { settings } = resume;
  const design = DESIGNS[settings.template];
  const size = PAGE_SIZES[settings.pageSize];
  const width = size.width * PX_PER_PT;
  const height = size.height * PX_PER_PT;
  const m = settings.margin * PX_PER_MM;
  const em = settings.fontSize * PX_PER_PT * facesFor(resume).scale;
  const base = { width, height, margin: m, em, top: m, bottom: m, bandGap: 0, tinted: 0 };

  if (design.layout === "sidebar") {
    const side = Math.round(width * 0.325);
    const before = Math.max(m * 0.8, 22);
    const after = Math.max(m * 0.65, 18);
    const start = side + Math.max(m * 0.9, 24);
    return {
      ...base,
      columns: [
        { key: "main", start, width: width - start - m },
        { key: "side", start: before, width: side - before - after },
      ],
      tinted: side,
    };
  }
  const bandGap = design.layout === "banner" ? m * 0.75 : 0;
  if (design.layout === "banner" && hasSide) {
    const gap = Math.max(m * 0.9, 24);
    const inner = width - 2 * m - gap;
    const main = Math.round(inner * 0.69);
    return {
      ...base,
      bandGap,
      columns: [
        { key: "main", start: m, width: main },
        { key: "side", start: m + main + gap, width: inner - main },
      ],
    };
  }
  // Nobody wants to read a letter in lines of a hundred characters.
  const whole = width - 2 * m;
  return { ...base, bandGap, columns: [{ key: "main", start: m, width: letter ? Math.min(whole, em * 41) : whole }] };
}
