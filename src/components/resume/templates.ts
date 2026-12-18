import { PAGE_SIZES } from "@/lib/resume/defaults";
import type { Settings, TemplateId } from "@/lib/resume/types";

export interface TemplateSpec {
  /** `single`: one column. `sidebar`: tinted full-height side column. `banner`: full-width header band with a plain side column. */
  layout: "single" | "sidebar" | "banner";
  /** Where the name and contact details go. */
  header: "centered" | "split" | "left" | "sidebar" | "band";
  /** Section titles sit in a label column beside the content instead of above it. */
  gutter: boolean;
  entryHead: "stacked" | "inline";
  skills: "inline" | "tags";
  bullet: string;
  /** Gaps in em of the body font size, before the spacing multiplier. */
  gaps: { section: number; title: number; entry: number; line: number };
}

export const TEMPLATE_SPECS: Record<TemplateId, TemplateSpec> = {
  classic: {
    layout: "single",
    header: "centered",
    gutter: false,
    entryHead: "stacked",
    skills: "inline",
    bullet: "•",
    gaps: { section: 1.35, title: 0.55, entry: 0.8, line: 0.16 },
  },
  modern: {
    layout: "sidebar",
    header: "sidebar",
    gutter: false,
    entryHead: "stacked",
    skills: "inline",
    bullet: "•",
    gaps: { section: 1.5, title: 0.6, entry: 0.85, line: 0.18 },
  },
  compact: {
    layout: "single",
    header: "split",
    gutter: false,
    entryHead: "inline",
    skills: "inline",
    bullet: "•",
    gaps: { section: 0.85, title: 0.35, entry: 0.5, line: 0.06 },
  },
  minimal: {
    layout: "single",
    header: "left",
    gutter: true,
    entryHead: "stacked",
    skills: "inline",
    bullet: "–",
    gaps: { section: 1.7, title: 0, entry: 0.95, line: 0.2 },
  },
  banner: {
    layout: "banner",
    header: "band",
    gutter: false,
    entryHead: "stacked",
    skills: "tags",
    bullet: "•",
    gaps: { section: 1.4, title: 0.55, entry: 0.8, line: 0.16 },
  },
};

const PX_PER_PT = 96 / 72;
const PX_PER_MM = 96 / 25.4;

export interface Column {
  key: "main" | "side";
  x: number;
  width: number;
}

export interface Geometry {
  width: number;
  height: number;
  margin: number;
  fontPx: number;
  top: number;
  bottom: number;
  /** Extra space between a full-width header band and the columns below it. */
  bandGap: number;
  columns: Column[];
  /** Full-height tinted strip behind the side column. */
  sideBg: { x: number; width: number } | null;
}

/** Page and column measurements in CSS pixels at 96 dpi. */
export function geometryFor(settings: Settings, spec: TemplateSpec, hasSide: boolean): Geometry {
  const size = PAGE_SIZES[settings.pageSize];
  const width = size.width * PX_PER_PT;
  const height = size.height * PX_PER_PT;
  const m = settings.margin * PX_PER_MM;
  const base = {
    width,
    height,
    margin: m,
    fontPx: settings.fontSize * PX_PER_PT,
    top: m,
    bottom: m,
    bandGap: 0,
    sideBg: null,
  };

  if (spec.layout === "sidebar") {
    const sideW = Math.round(width * 0.325);
    const sidePadL = Math.max(m * 0.8, 22);
    const sidePadR = Math.max(m * 0.65, 18);
    const mainX = sideW + Math.max(m * 0.9, 24);
    return {
      ...base,
      columns: [
        { key: "main", x: mainX, width: width - mainX - m },
        { key: "side", x: sidePadL, width: sideW - sidePadL - sidePadR },
      ],
      sideBg: { x: 0, width: sideW },
    };
  }

  if (spec.layout === "banner" && hasSide) {
    const gap = Math.max(m * 0.9, 24);
    const inner = width - 2 * m - gap;
    const mainW = Math.round(inner * 0.69);
    return {
      ...base,
      bandGap: m * 0.75,
      columns: [
        { key: "main", x: m, width: mainW },
        { key: "side", x: m + mainW + gap, width: inner - mainW },
      ],
    };
  }

  return {
    ...base,
    bandGap: spec.layout === "banner" ? m * 0.75 : 0,
    columns: [{ key: "main", x: m, width: width - 2 * m }],
  };
}
