import type { jsPDF } from "jspdf";
import { t } from "@/i18n";
import { FONT_FAMILIES, type FontFamily } from "@/lib/resume/defaults";

/**
 * Vector PDF export.
 *
 * The preview pages are ordinary DOM. Instead of rasterising them, this walks
 * each page and redraws what the browser laid out: backgrounds and borders as
 * rectangles, images as images, and every line of text as real PDF text at the
 * position the browser gave it, in the same font file the preview uses. The
 * result has selectable, searchable text and is identical to the preview.
 */

type Rgb = [number, number, number];
const PT_PER_PX = 0.75;

interface Face {
  id: string;
  url: string;
}

type Op =
  | { t: "rect"; x: number; y: number; w: number; h: number; r: number; color: Rgb }
  | { t: "text"; x: number; y: number; w: number; str: string; size: number; face: Face; color: Rgb; font: string; rtl: boolean }
  | { t: "image"; x: number; y: number; w: number; h: number; r: number; data: string }
  | { t: "link"; x: number; y: number; w: number; h: number; url: string };

export interface PdfOptions {
  /** Page size in points. */
  width: number;
  height: number;
  title: string;
  author: string;
  subject: string;
  language: string;
}

export interface PdfResult {
  blob: Blob;
  pages: number;
  /** Characters the embedded fonts have no glyph for. */
  missing: string[];
}

// ── Colours ────────────────────────────────────────────────────────────────

let colorCtx: CanvasRenderingContext2D | null = null;
const colorCache = new Map<string, { rgb: Rgb; a: number }>();

function parseColor(value: string): { rgb: Rgb; a: number } {
  const hit = colorCache.get(value);
  if (hit) return hit;
  let out: { rgb: Rgb; a: number };
  const m = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/.exec(value);
  if (m) {
    const a = m[4] === undefined ? 1 : m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
    out = { rgb: [+m[1], +m[2], +m[3]], a };
  } else {
    // Any other notation (oklch, color(), named colours) is resolved by the canvas.
    if (!colorCtx) {
      const c = document.createElement("canvas");
      c.width = c.height = 1;
      colorCtx = c.getContext("2d", { willReadFrequently: true });
    }
    if (!colorCtx) return { rgb: [0, 0, 0], a: 1 };
    colorCtx.clearRect(0, 0, 1, 1);
    colorCtx.fillStyle = "#000";
    colorCtx.fillStyle = value;
    colorCtx.fillRect(0, 0, 1, 1);
    const d = colorCtx.getImageData(0, 0, 1, 1).data;
    out = { rgb: [d[0], d[1], d[2]], a: d[3] / 255 };
  }
  colorCache.set(value, out);
  return out;
}

/** Templates only use solid colours; a stray translucent one is flattened onto white. */
function flatten({ rgb, a }: { rgb: Rgb; a: number }): Rgb {
  if (a >= 0.999) return rgb;
  return [255 + (rgb[0] - 255) * a, 255 + (rgb[1] - 255) * a, 255 + (rgb[2] - 255) * a];
}

// ── Fonts ──────────────────────────────────────────────────────────────────

const familyByCss = new Map<string, FontFamily>(Object.values(FONT_FAMILIES).map((f) => [f.css.toLowerCase(), f]));

/** The CSS font matching algorithm for weights, limited to the faces we ship. */
function pickWeight(available: number[], target: number): number {
  const asc = [...available].sort((a, b) => a - b);
  const below = asc.filter((w) => w < target).reverse();
  const above = asc.filter((w) => w > target);
  let order: number[];
  if (asc.includes(target)) return target;
  if (target === 400) order = [...above.filter((w) => w <= 500), ...below, ...above.filter((w) => w > 500)];
  else if (target === 500) order = [...below.filter((w) => w >= 400), ...below.filter((w) => w < 400), ...above];
  else if (target < 400) order = [...below, ...above];
  else order = [...above, ...below];
  return order[0] ?? asc[0];
}

function resolveFace(cs: CSSStyleDeclaration): Face {
  const first = cs.fontFamily.split(",")[0].trim().replace(/^["']|["']$/g, "").toLowerCase();
  const family = familyByCss.get(first) ?? FONT_FAMILIES.inter;
  const italic = cs.fontStyle === "italic" || cs.fontStyle.startsWith("oblique");
  const keys = Object.keys(family.faces);
  const italics = keys.filter((k) => k.endsWith("i"));
  const pool = italic && italics.length ? italics : keys.filter((k) => !k.endsWith("i"));
  const weight = pickWeight(pool.map((k) => parseInt(k, 10)), parseInt(cs.fontWeight, 10) || 400);
  const key = `${weight}${pool === italics ? "i" : ""}`;
  return { id: `${family.id}-${key}`, url: family.faces[key] };
}

const fontData = new Map<string, Promise<string>>();

function loadFont(url: string): Promise<string> {
  let p = fontData.get(url);
  if (!p) {
    p = fetch(url).then(async (res) => {
      if (!res.ok) throw new Error(t("Could not load font {url}", { url }));
      const bytes = new Uint8Array(await res.arrayBuffer());
      let bin = "";
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      return btoa(bin);
    });
    p.catch(() => fontData.delete(url));
    fontData.set(url, p);
  }
  return p;
}

const baselineCache = new Map<string, number>();

/**
 * Distance from the top of a text box to its baseline, as a fraction of the
 * font size. Measured in the DOM so it matches whatever metrics the browser
 * uses for the font on this platform.
 */
function baselineRatio(cs: CSSStyleDeclaration): number {
  const key = `${cs.fontFamily}|${cs.fontWeight}|${cs.fontStyle}`;
  const hit = baselineCache.get(key);
  if (hit !== undefined) return hit;
  const probe = document.createElement("div");
  probe.style.cssText =
    "position:absolute;left:-10000px;top:0;visibility:hidden;white-space:nowrap;line-height:normal;font-size:200px;font-synthesis:none;";
  probe.style.fontFamily = cs.fontFamily;
  probe.style.fontWeight = cs.fontWeight;
  probe.style.fontStyle = cs.fontStyle;
  const span = document.createElement("span");
  span.textContent = "Hxg";
  const mark = document.createElement("span");
  mark.style.cssText = "display:inline-block;width:1px;height:0;vertical-align:baseline;";
  probe.append(span, mark);
  document.body.append(probe);
  const range = document.createRange();
  range.selectNodeContents(span);
  const box = range.getClientRects()[0];
  const ratio = box ? (mark.getBoundingClientRect().bottom - box.top) / 200 : 0.8;
  probe.remove();
  baselineCache.set(key, ratio);
  return ratio;
}

// ── DOM walk ───────────────────────────────────────────────────────────────

function radiusOf(cs: CSSStyleDeclaration, wPt: number, hPt: number): number {
  const raw = cs.borderTopLeftRadius;
  const v = parseFloat(raw) || 0;
  const r = raw.includes("%") ? (Math.min(wPt, hPt) * v) / 100 : v * PT_PER_PX;
  return Math.max(0, Math.min(r, wPt / 2, hPt / 2));
}

function collectPage(page: HTMLElement, widthPt: number, language: string): Op[] {
  const origin = page.getBoundingClientRect();
  const k = widthPt / origin.width; // screen px (the preview may be zoomed) → pt
  const X = (v: number) => (v - origin.left) * k;
  const Y = (v: number) => (v - origin.top) * k;
  const ops: Op[] = [];
  const range = document.createRange();

  const text = (node: Text, cs: CSSStyleDeclaration) => {
    const data = node.data;
    if (!data.trim()) return;
    const sizePx = parseFloat(cs.fontSize);
    const color = flatten(parseColor(cs.color));
    const face = resolveFace(cs);
    const ascent = baselineRatio(cs) * sizePx * PT_PER_PX;
    const upper = cs.textTransform === "uppercase";
    const lower = cs.textTransform === "lowercase";

    type Run = { start: number; end: number; left: number; right: number; top: number };
    const runs: Run[] = [];
    const add = (start: number, end: number, r: DOMRect) => {
      const last = runs[runs.length - 1];
      // Mixed scripts can create multiple visual runs on the same line.
      if (last && Math.abs(Y(r.top) - Y(last.top)) < sizePx * PT_PER_PX * 0.45) {
        last.end = end;
        last.left = Math.min(last.left, r.left);
        last.right = Math.max(last.right, r.right);
      } else {
        runs.push({ start, end, left: r.left, right: r.right, top: r.top });
      }
    };
    const rectsOf = (start: number, end: number) => {
      range.setStart(node, start);
      range.setEnd(node, end);
      return Array.from(range.getClientRects()).filter((r) => r.width > 0 && r.height > 0);
    };

    const word = /\S+/g;
    let m: RegExpExecArray | null;
    while ((m = word.exec(data))) {
      const start = m.index;
      const end = start + m[0].length;
      const rects = rectsOf(start, end);
      if (rects.length === 1) {
        add(start, end, rects[0]);
      } else if (rects.length > 1) {
        // Keep combining marks and joined letters intact when wrapping.
        const units = typeof Intl.Segmenter === "function"
          ? Array.from(new Intl.Segmenter(language).segment(m[0]), (part) => part.segment)
          : Array.from(m[0]);
        let i = start;
        for (const unit of units) {
          const r = rectsOf(i, i + unit.length)[0];
          if (r) add(i, i + unit.length, r);
          i += unit.length;
        }
      }
    }

    for (const run of runs) {
      // Soft hyphens and zero-width characters are invisible in the preview; some fonts would draw a hyphen or an empty box.
      let str = data
        .slice(run.start, run.end)
        .replace(/[\u00ad\u200b\u2060\ufeff]/g, "")
        .replace(/\s+/g, " ");
      if (!str) continue;
      if (upper) str = str.toLocaleUpperCase(language);
      else if (lower) str = str.toLocaleLowerCase(language);
      ops.push({
        t: "text",
        x: X(run.left),
        y: Y(run.top) + ascent,
        w: (run.right - run.left) * k,
        str,
        size: sizePx * PT_PER_PX,
        face,
        color,
        font: `${cs.fontStyle} ${cs.fontWeight} ${sizePx * PT_PER_PX}px ${cs.fontFamily}`,
        rtl: cs.direction === "rtl",
      });
    }
  };

  const walk = (el: Element, isRoot: boolean) => {
    const cs = getComputedStyle(el);
    if (cs.display === "none") return;
    const r = el.getBoundingClientRect();
    const x = X(r.left);
    const y = Y(r.top);
    const w = r.width * k;
    const h = r.height * k;

    if (!isRoot && w > 0 && h > 0) {
      const bg = parseColor(cs.backgroundColor);
      if (bg.a > 0) ops.push({ t: "rect", x, y, w, h, r: radiusOf(cs, w, h), color: flatten(bg) });
      const sides = [
        ["Top", x, y, w, 0],
        ["Bottom", x, y + h, w, 0],
        ["Left", x, y, 0, h],
        ["Right", x + w, y, 0, h],
      ] as const;
      for (const [side, bx, by, bw, bh] of sides) {
        const width = parseFloat(cs.getPropertyValue(`border-${side.toLowerCase()}-width`)) * PT_PER_PX;
        if (!width || cs.getPropertyValue(`border-${side.toLowerCase()}-style`) === "none") continue;
        const c = parseColor(cs.getPropertyValue(`border-${side.toLowerCase()}-color`));
        if (c.a <= 0) continue;
        const horizontal = bh === 0;
        ops.push({
          t: "rect",
          x: side === "Right" ? bx - width : bx,
          y: side === "Bottom" ? by - width : by,
          w: horizontal ? bw : width,
          h: horizontal ? width : bh,
          r: 0,
          color: flatten(c),
        });
      }
    }

    if (el instanceof HTMLImageElement) {
      const data = rasterise(el);
      if (data && w > 0 && h > 0) ops.push({ t: "image", x, y, w, h, r: radiusOf(cs, w, h), data });
      return;
    }

    for (const child of Array.from(el.childNodes)) {
      if (child.nodeType === Node.TEXT_NODE) text(child as Text, cs);
      else if (child.nodeType === Node.ELEMENT_NODE) walk(child as Element, false);
    }

    if (el instanceof HTMLAnchorElement && /^(https?:|mailto:|tel:)/i.test(el.href)) {
      for (const lr of Array.from(el.getClientRects())) {
        if (lr.width > 0 && lr.height > 0) {
          ops.push({ t: "link", x: X(lr.left), y: Y(lr.top), w: lr.width * k, h: lr.height * k, url: el.href });
        }
      }
    }
  };

  walk(page, true);
  return ops;
}

/** Square, centre-cropped JPEG of an image element, on white. */
function rasterise(img: HTMLImageElement): string | null {
  if (!img.complete || !img.naturalWidth) return null;
  const side = Math.min(img.naturalWidth, img.naturalHeight);
  const size = Math.min(side, 640);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, size, size);
  try {
    return canvas.toDataURL("image/jpeg", 0.9);
  } catch {
    return null;
  }
}

// ── PDF ────────────────────────────────────────────────────────────────────

interface FontMetadata {
  characterToGlyph?: (code: number) => number;
}

// Browser shaping handles scripts absent from the bundled PDF fonts. Keep all
// supported lines as PDF text and draw only the unsupported run at print DPI.
function drawFallback(doc: jsPDF, op: Extract<Op, { t: "text" }>) {
  const canvas = document.createElement("canvas");
  const scale = 4;
  const pad = op.size;
  const ascent = op.size * 1.7;
  canvas.width = Math.ceil((op.w + 2 * pad) * scale);
  canvas.height = Math.ceil(op.size * 2.6 * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error(t("The PDF could not be created."));
  ctx.scale(scale, scale);
  ctx.font = op.font;
  ctx.direction = op.rtl ? "rtl" : "ltr";
  ctx.textAlign = "left";
  ctx.fillStyle = `rgb(${op.color.join(",")})`;
  const width = ctx.measureText(op.str).width;
  ctx.translate(pad, ascent);
  if (width > 0) ctx.scale(op.w / width, 1);
  ctx.fillText(op.str, 0, 0);
  doc.addImage(canvas, "PNG", op.x - pad, op.y - ascent, canvas.width / scale, canvas.height / scale);
}

export async function exportPdf(pages: HTMLElement[], options: PdfOptions): Promise<PdfResult> {
  if (!pages.length) throw new Error(t("There is nothing to export yet."));
  await document.fonts.ready;

  const pageOps = pages.map((p) => collectPage(p, options.width, options.language));
  const faces = new Map<string, Face>();
  for (const ops of pageOps) for (const op of ops) if (op.t === "text") faces.set(op.face.id, op.face);

  const [{ jsPDF: JsPdf }, fontFiles] = await Promise.all([
    import("jspdf"),
    Promise.all(Array.from(faces.values()).map(async (f) => [f, await loadFont(f.url)] as const)),
  ]);

  const format: [number, number] = [options.width, options.height];
  const doc: jsPDF = new JsPdf({ unit: "pt", format, orientation: "portrait", compress: true, putOnlyUsedFonts: true });
  doc.setProperties({
    title: options.title,
    author: options.author,
    subject: options.subject,
    creator: "ResumeForge",
  });
  // The shared locale selector is restricted to jsPDF-supported language tags.
  doc.setLanguage(options.language as Parameters<jsPDF["setLanguage"]>[0]);

  for (const [face, base64] of fontFiles) {
    doc.addFileToVFS(`${face.id}.ttf`, base64);
    doc.addFont(`${face.id}.ttf`, face.id, "normal");
  }

  const missing = new Set<string>();
  const glyphCheck = new Map<string, FontMetadata["characterToGlyph"]>();

  pageOps.forEach((ops, index) => {
    if (index > 0) doc.addPage(format, "portrait");
    for (const op of ops) {
      if (op.t === "rect") {
        doc.setFillColor(op.color[0], op.color[1], op.color[2]);
        if (op.r > 0.2) doc.roundedRect(op.x, op.y, op.w, op.h, op.r, op.r, "F");
        else doc.rect(op.x, op.y, op.w, op.h, "F");
      } else if (op.t === "image") {
        if (op.r > 0.2) {
          doc.saveGraphicsState();
          doc.roundedRect(op.x, op.y, op.w, op.h, op.r, op.r, null);
          doc.clip();
          doc.discardPath();
          doc.addImage(op.data, "JPEG", op.x, op.y, op.w, op.h);
          doc.restoreGraphicsState();
        } else {
          doc.addImage(op.data, "JPEG", op.x, op.y, op.w, op.h);
        }
      } else if (op.t === "link") {
        doc.link(op.x, op.y, op.w, op.h, { url: op.url });
      } else {
        doc.setFont(op.face.id, "normal");
        doc.setFontSize(op.size);
        doc.setTextColor(op.color[0], op.color[1], op.color[2]);

        if (!glyphCheck.has(op.face.id)) {
          const meta = (doc.getFont() as unknown as { metadata?: FontMetadata }).metadata;
          glyphCheck.set(op.face.id, meta?.characterToGlyph?.bind(meta));
        }
        const toGlyph = glyphCheck.get(op.face.id);
        let fallback = false;
        for (const ch of op.str) {
          const code = ch.codePointAt(0) as number;
          if (code > 32 && ((toGlyph && !toGlyph(code)) || /[\u0600-\u06ff\u0900-\u09ff]/.test(ch))) {
            missing.add(ch);
            fallback = true;
          }
        }
        if (fallback) {
          drawFallback(doc, op);
          continue;
        }

        // The browser kerns and may letter-space; spread the small difference
        // over the run so it ends exactly where the browser ended it.
        const natural = doc.getTextWidth(op.str);
        const n = op.str.length;
        let charSpace = n > 1 ? (op.w - natural) / n : 0;
        if (!Number.isFinite(charSpace) || Math.abs(charSpace) > op.size) charSpace = 0;
        doc.text(op.str, op.x, op.y, { charSpace, baseline: "alphabetic" });
      }
    }
  });

  return { blob: doc.output("blob"), pages: pages.length, missing: Array.from(missing) };
}
