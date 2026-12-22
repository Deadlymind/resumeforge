// Fits a resume to a number of pages. One dial goes from the look somebody chose to the tightest one
// that is still easy to read: first the space between sections, then the lines, then the margins, and
// the size of the type last.
import type { Settings } from "./types";

/** The tightest values that still read well on paper. */
export const TIGHT = { spacing: 0.7, lineHeight: 1.22, margin: 12, fontSize: 9 } as const;
const PARTS = ["spacing", "lineHeight", "margin", "fontSize"] as const;
/** Which stretch of the dial each part takes. They overlap a little, so that nothing changes all at once. */
const SPANS: Record<(typeof PARTS)[number], [number, number]> = { spacing: [0, 0.45], lineHeight: [0.2, 0.65], margin: [0.45, 0.85], fontSize: [0.7, 1] };
const ROUND: Record<(typeof PARTS)[number], number> = { spacing: 100, lineHeight: 100, margin: 10, fontSize: 20 };

/** The settings at a point of the dial: 0 is the look as it is, 1 is the tightest. */
export function tighten(settings: Settings, dial: number): Settings {
  const next = { ...settings };
  for (const part of PARTS) {
    const [from, to] = SPANS[part];
    const share = Math.min(1, Math.max(0, (dial - from) / (to - from)));
    // Somebody who chose even less knows what they want.
    const goal = Math.min(settings[part], TIGHT[part]);
    next[part] = Math.round((settings[part] + (goal - settings[part]) * share) * ROUND[part]) / ROUND[part];
  }
  return next;
}

export interface Fit {
  settings: Settings;
  pages: number;
  fits: boolean;
}

/** The loosest look that needs no more than `goal` pages. `count` lays the resume out and counts them. */
export async function fitTo(settings: Settings, goal: number, count: (settings: Settings) => number | Promise<number>, steps = 7): Promise<Fit> {
  const now = await count(settings);
  if (now <= goal) return { settings, pages: now, fits: true };
  const tightest = tighten(settings, 1);
  const least = await count(tightest);
  if (least > goal) return { settings: tightest, pages: least, fits: false };
  let [low, high] = [0, 1];
  let best: Fit = { settings: tightest, pages: least, fits: true };
  for (let i = 0; i < steps; i++) {
    const middle = (low + high) / 2;
    const tried = tighten(settings, middle);
    const pages = await count(tried);
    if (pages <= goal) {
      high = middle;
      best = { settings: tried, pages, fits: true };
    } else low = middle;
  }
  return best;
}
