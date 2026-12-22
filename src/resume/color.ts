export type Rgb = [number, number, number];

export function hexToRgb(hex: string): Rgb {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return [31, 41, 55];
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex([r, g, b]: Rgb): string {
  return `#${[r, g, b].map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("")}`;
}

/** Linear mix: `t = 0` gives `a`, `t = 1` gives `b`. */
export function mix(a: string, b: string, t: number): string {
  const x = hexToRgb(a);
  const y = hexToRgb(b);
  return rgbToHex([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]);
}

function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** White or near-black, whichever reads better on the given background. */
export function readableOn(bg: string): string {
  return contrast(bg, "#ffffff") >= contrast(bg, "#161616") ? "#ffffff" : "#161616";
}

/** Darkens a colour until it is legible as text on white. */
export function inkFor(accent: string, min = 4): string {
  let c = accent;
  for (let i = 0; i < 12 && contrast(c, "#ffffff") < min; i++) c = mix(c, "#000000", 0.12);
  return c;
}

export interface Palette {
  accent: string;
  /** The accent, dark enough for text on white. */
  ink: string;
  /** For thin lines on white. */
  rule: string;
  /** Text on the accent, its quieter version, and thin lines there. */
  on: string;
  onMuted: string;
  onRule: string;
}

export function paletteFor(accent: string): Palette {
  const on = readableOn(accent);
  // Small text on the accent has to stay readable, however light or dark the accent is.
  let onMuted = on;
  for (let share = 0.22; share > 0; share -= 0.04) {
    const quieter = mix(on, accent, share);
    if (contrast(quieter, accent) >= 4.5) {
      onMuted = quieter;
      break;
    }
  }
  const ink = inkFor(accent, 4.6);
  return { accent, ink, rule: mix(ink, "#ffffff", 0.62), on, onMuted, onRule: mix(on, accent, 0.62) };
}
