// Reads finished pages out of the browser: where every letter stands, every line and every picture.
import { FONT_FAMILIES, type FontFamily } from "@/resume/fonts";
import type { Sfnt } from "./sfnt";
import { type BoxOp, fileFor, type Letter, type Op, readFace, type Rgb, type Sheet, type Tag, type TextOp } from "./write";

/** From CSS pixels to points. */
const PT = 0.75;

/** A piece of a line before anybody knows whether the typeface has all of its letters. Pixels from the corner of the page. */
interface Run {
  letters: { s: string; left: number; right: number }[];
  top: number;
  size: number;
  face: string;
  /** For drawing on a canvas. */
  font: string;
  color: Rgb;
  backwards: boolean;
  part: number;
  tag: Tag;
  url?: string;
  baseline: number;
}

const context = (width: number, height: number): CanvasRenderingContext2D => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const found = canvas.getContext("2d", { willReadFrequently: true });
  if (!found) throw new Error("This browser cannot draw on a canvas.");
  return found;
};

const colours = new Map<string, { rgb: Rgb; seen: boolean }>();
/** The canvas understands every way of writing a colour. */
function colourOf(css: string): { rgb: Rgb; seen: boolean } {
  let colour = colours.get(css);
  if (!colour) {
    const paint = context(1, 1);
    paint.fillStyle = css;
    paint.fillRect(0, 0, 1, 1);
    const [r = 0, g = 0, b = 0, a = 0] = paint.getImageData(0, 0, 1, 1).data;
    colour = { rgb: [r, g, b], seen: a > 0 };
    colours.set(css, colour);
  }
  return colour;
}

const families = new Map(Object.values(FONT_FAMILIES).map((family) => [family.css, family]));

/** The face the browser takes for a weight: the nearest one there is, heavier ones first for bold text. */
function faceOf(family: FontFamily, weight: number, italic: boolean): string {
  const all = Object.keys(family.faces);
  const slanted = all.filter((key) => key.endsWith("i"));
  const pool = italic && slanted.length ? slanted : all.filter((key) => !key.endsWith("i"));
  const weights = pool.map((key) => Number.parseInt(key, 10)).sort((a, b) => a - b);
  const [heavier, lighter] = [weights.filter((one) => one >= weight), weights.filter((one) => one <= weight).reverse()];
  const best = weight >= 500 ? (heavier[0] ?? lighter[0]) : (lighter[0] ?? heavier[0]);
  return pool.find((key) => Number.parseInt(key, 10) === best) as string;
}

const baselines = new Map<string, number>();
/** How far below the top of a line of text its letters stand, as this browser does it. */
function baselineOf(style: CSSStyleDeclaration, page: HTMLElement): number {
  const key = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const known = baselines.get(key);
  if (known !== undefined) return known;
  const probe = document.createElement("div");
  probe.style.cssText = `position:absolute;left:0;top:0;white-space:nowrap;font:${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const text = document.createElement("span");
  text.textContent = "x";
  const mark = document.createElement("span");
  mark.style.cssText = "display:inline-block;width:0;height:0";
  probe.append(text, mark);
  // Inside the page, because the way letters are drawn there also rounds their heights.
  page.append(probe);
  const range = document.createRange();
  range.selectNodeContents(text);
  const found = mark.getBoundingClientRect().bottom - range.getBoundingClientRect().top;
  probe.remove();
  baselines.set(key, found);
  return found;
}

/** The letters of a text as people see them: a letter with its accents is one. */
function lettersOf(text: string): string[] {
  if (/^[\x20-\u024f\u2010-\u2030]*$/.test(text)) return [...text];
  if (typeof Intl.Segmenter !== "function") return Array.from(text);
  return Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text), ({ segment }) => segment);
}

/** Characters that take no room and are not seen. */
const NOTHING = /^[\u00ad\u200b-\u200f\u2060\ufeff\n\t]+$/;

function walkPage(page: HTMLElement): { runs: (Run | BoxOp | { image: HTMLImageElement; box: BoxOp; part: number })[]; width: number; height: number } {
  const origin = page.getBoundingClientRect();
  const out: (Run | BoxOp | { image: HTMLImageElement; box: BoxOp; part: number })[] = [];
  const range = document.createRange();
  const parts = new Map<Element, number>();
  const partOf = (element: Element): number => {
    const owner = element.closest("[data-tag], div") ?? page;
    let part = parts.get(owner);
    if (part === undefined) {
      part = parts.size;
      parts.set(owner, part);
    }
    return part;
  };

  const box = (left: number, top: number, w: number, h: number, css: string, r = 0) => {
    const { rgb, seen } = colourOf(css);
    if (seen && w > 0 && h > 0) out.push({ t: "box", x: (left - origin.left) * PT, y: (top - origin.top) * PT, w: w * PT, h: h * PT, r: Math.min(r, w / 2, h / 2) * PT, color: rgb });
  };

  const text = (node: Text, element: Element, style: CSSStyleDeclaration) => {
    const cut = element.closest("[data-part]")?.getBoundingClientRect();
    const size = Number.parseFloat(style.fontSize);
    const names = style.fontFamily.split(",").map((name) => name.trim().replace(/^["']|["']$/g, ""));
    const family = families.get(names[0] as string) ?? (FONT_FAMILIES["source-sans"] as FontFamily);
    const weight = Number.parseInt(style.fontWeight, 10) || 400;
    const baseline = baselineOf(style, page);
    const link = element.closest("a")?.href;
    let run: Run | null = null;
    let at = 0;
    for (const letter of lettersOf(node.data)) {
      const from = at;
      at += letter.length;
      if (NOTHING.test(letter)) continue;
      range.setStart(node, from);
      range.setEnd(node, at);
      const rect = range.getClientRects()[0];
      if (!rect?.width) continue;
      if (cut && element.closest(".rf-classic") && (rect.top + baseline > cut.bottom || rect.top + baseline < cut.top)) continue;
      const last = run?.letters.at(-1);
      // Another line. The space at the end of a line that wraps has no place on the paper.
      if (!run || !last || Math.abs(rect.top - run.top) > size * 0.4) {
        run = {
          letters: [],
          top: rect.top,
          size: size * PT,
          face: `${family.id}/${faceOf(family, weight, style.fontStyle !== "normal")}`,
          font: `${style.fontStyle} ${style.fontWeight} {size}px ${style.fontFamily}`,
          color: colourOf(style.color).rgb,
          backwards: style.direction === "rtl",
          part: partOf(element),
          tag: (element.closest<HTMLElement>("[data-tag]")?.dataset.tag as Tag | undefined) ?? "P",
          url: link && /^(https?|mailto|tel):/i.test(link) ? link : undefined,
          baseline: rect.top - origin.top + baseline,
        };
        out.push(run);
      }
      run.letters.push({ s: letter.normalize("NFC").replace(/\s/g, " "), left: rect.left - origin.left, right: rect.right - origin.left });
    }
  };

  const walk = (element: Element) => {
    const style = getComputedStyle(element);
    if (style.display === "none") return;
    if (element !== page) {
      const { left, top, width, height } = element.getBoundingClientRect();
      const percent = style.borderTopLeftRadius.endsWith("%");
      const radius = Number.parseFloat(style.borderTopLeftRadius) || 0;
      const r = percent ? (Math.min(width, height) * radius) / 100 : radius;
      box(left, top, width, height, style.backgroundColor, r);
      const [above, below] = [Number.parseFloat(style.borderTopWidth), Number.parseFloat(style.borderBottomWidth)];
      if (above) box(left, top, width, above, style.borderTopColor);
      if (below) box(left, top + height - below, width, below, style.borderBottomColor);
      if (element instanceof HTMLImageElement) {
        out.push({ image: element, box: { t: "box", x: (left - origin.left) * PT, y: (top - origin.top) * PT, w: width * PT, h: height * PT, r: r * PT, color: [0, 0, 0] }, part: partOf(element.parentElement ?? page) });
        return;
      }
    }
    for (const child of element.childNodes) {
      if (child instanceof Text) text(child, element, style);
      else if (child instanceof Element) walk(child);
    }
  };
  walk(page);
  return { runs: out, width: origin.width * PT, height: origin.height * PT };
}

/** A square JPEG in the size it has. Anything else is redrawn as one. */
async function jpegOf(image: HTMLImageElement): Promise<{ jpeg: Uint8Array; width: number; height: number } | null> {
  await image.decode().catch(() => undefined);
  const { naturalWidth: w, naturalHeight: h } = image;
  if (!w || !h) return null;
  const side = Math.min(w, h, 960);
  const cut = Math.min(w, h);
  const paint = context(side, side);
  paint.fillStyle = "#ffffff";
  paint.fillRect(0, 0, side, side);
  paint.imageSmoothingQuality = "high";
  paint.drawImage(image, (w - cut) / 2, (h - cut) / 2, cut, cut, 0, 0, side, side);
  const data = paint.canvas.toDataURL("image/jpeg", 0.92).split(",")[1] ?? "";
  return { jpeg: Uint8Array.from(atob(data), (sign) => sign.charCodeAt(0)), width: side, height: side };
}

const files = new Map<string, Promise<ArrayBuffer>>();
function load(address: string): Promise<ArrayBuffer> {
  let file = files.get(address);
  if (!file) {
    // Both designs of the app may have a file of this name. This one is asked for by its own.
    file = fetch(`${address}?look=new`, { credentials: "omit" }).then((answer) => {
      if (!answer.ok) throw new Error(`${address}: ${answer.status}`);
      return answer.arrayBuffer();
    });
    // Without a connection it fails once, not for the whole visit.
    file.catch(() => files.delete(address));
    files.set(address, file);
  }
  return file;
}

/** The files of a face that the letters need. Most texts are done with the first one. */
async function loadFace(key: string, letters: ReadonlySet<string>): Promise<Sfnt[]> {
  const [id, face] = key.split("/") as [string, string];
  const out: Sfnt[] = [];
  let missing = [...letters];
  for (const address of FONT_FAMILIES[id]?.faces[face] ?? []) {
    if (!missing.length) break;
    const [font] = readFace([await load(address)]);
    if (!font) continue;
    const left = missing.filter((letter) => fileFor([font], letter) < 0);
    if (left.length < missing.length || !out.length) out.push(font);
    missing = left;
  }
  return out;
}

/** Words that no shipped typeface can draw, as a sharp picture. The browser has the right letters for every script. */
function drawn(run: Run, letters: Run["letters"], text: string): TextOp["drawn"] {
  const scale = 5;
  const [left, right] = [Math.min(...letters.map((one) => one.left)) * PT, Math.max(...letters.map((one) => one.right)) * PT];
  const [pad, above, below] = [run.size * 0.4, run.size * 1.5, run.size * 0.8];
  const width = Math.ceil((right - left + 2 * pad) * scale);
  const height = Math.ceil((above + below) * scale);
  const paint = context(width, height);
  paint.font = run.font.replace("{size}", String(run.size * scale));
  paint.direction = run.backwards ? "rtl" : "ltr";
  paint.textAlign = "left";
  paint.fillStyle = `rgb(${run.color.join(" ")})`;
  const natural = paint.measureText(text).width;
  paint.translate(pad * scale, above * scale);
  if (natural > 0) paint.scale(((right - left) * scale) / natural, 1);
  paint.fillText(text, 0, 0);
  const picture = paint.getImageData(0, 0, width, height).data;
  // The canvas stores colours multiplied by their strength; the PDF wants the pure colour beside a mask.
  for (let i = 0; i < picture.length; i += 4) picture.set(run.color, i);
  return { x: left - pad, y: run.baseline * PT - above, w: width / scale, h: height / scale, width, height, rgba: picture };
}

/** Whether two runs are pieces of one line that follow each other without a gap. */
function touch(a: Run | BoxOp | { image: HTMLImageElement } | undefined, b: Run | BoxOp | { image: HTMLImageElement } | undefined): boolean {
  if (!a || !b || !("letters" in a) || !("letters" in b)) return false;
  if (a.part !== b.part || Math.abs(a.baseline - b.baseline) > 1) return false;
  const [from, to] = [a, b].map(({ letters }) => ({ left: Math.min(...letters.map((one) => one.left)), right: Math.max(...letters.map((one) => one.right)) })) as [{ left: number; right: number }, { left: number; right: number }];
  return Math.min(Math.abs(to.left - from.right), Math.abs(from.left - to.right)) < 0.6;
}

/** `before` and `after`: the line goes on there, so a space at that end divides two words. */
function textOps(run: Run, face: readonly Sfnt[], before: boolean, after: boolean): TextOp[] {
  const letters = [...run.letters];
  while (!after && letters.at(-1)?.s === " ") letters.pop();
  while (!before && letters[0]?.s === " ") letters.shift();
  if (!before && !after && letters.every((one) => one.s === " ")) return [];
  // Words of one kind belong together with the spaces between them.
  const groups: { known: boolean; letters: Run["letters"] }[] = [];
  letters.forEach((letter, i) => {
    let known = Array.from(letter.s).length === 1 && fileFor(face, letter.s) >= 0;
    const last = groups.at(-1);
    if (letter.s === " " && last && !last.known) {
      const next = letters.slice(i).find((one) => one.s !== " ");
      known = !next || fileFor(face, next.s) >= 0;
    }
    if (last?.known === known) last.letters.push(letter);
    else groups.push({ known, letters: [letter] });
  });
  return groups.map((group): TextOp => {
    const text = group.letters.map((one) => one.s).join("");
    // The file holds a line as the eye sees it, from left to right.
    const seen = closed([...group.letters].sort((a, b) => a.left - b.left).flatMap(placed));
    const mixed = group.letters.some((one, i) => i > 0 && one.left < (group.letters[i - 1] as { left: number }).left - 0.01);
    return {
      t: "text",
      letters: seen,
      end: Math.max(...group.letters.map((one) => one.right)) * PT,
      y: run.baseline * PT,
      size: run.size,
      face: run.face,
      color: run.color,
      part: run.part,
      tag: run.tag,
      url: run.url,
      drawn: group.known ? undefined : drawn(run, group.letters, text),
      spoken: mixed ? text : undefined,
    };
  });
}

/** Scripts that run from right to left. */
const LEFTWARDS = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/;

/** A letter with its place. In a script that runs from right to left its accents stand before it: a file holds the line as the eye sees it. */
function placed({ s, left, right }: Run["letters"][number]): Letter[] {
  const [x, w] = [left * PT, (right - left) * PT];
  const signs = Array.from(s);
  if (signs.length < 2 || !LEFTWARDS.test(s)) return [{ s, x, w }];
  return signs.reverse().map((sign, i) => ({ s: sign, x, w: i === signs.length - 1 ? w : 0 }));
}

/**
 * A space in front of an accent belongs to the letter before it. Readers such as pdf.js pay no attention to where an
 * accent stands: they would find a gap behind it, and put a second space between a letter and its accent.
 */
function closed(line: Letter[]): Letter[] {
  line.forEach((space, i) => {
    const [before, next] = [line[i - 1], line[i + 1]];
    if (space.s !== " " || !before || before.w === undefined || next?.w !== 0) return;
    const end = space.x + (space.w ?? 0);
    before.w = end - before.x;
    Object.assign(space, { x: end, w: 0 });
  });
  return line;
}

/** Turns laid out pages into what the PDF writer needs. `alt` describes the photo. */
export async function collect(pages: readonly HTMLElement[], alt: string): Promise<{ sheets: Sheet[]; faces: Map<string, Sfnt[]> }> {
  const walked = pages.map(walkPage);
  const needed = new Map<string, Set<string>>();
  for (const { runs } of walked) {
    for (const run of runs) {
      if (!("letters" in run)) continue;
      const letters = needed.get(run.face) ?? new Set();
      for (const { s } of run.letters) letters.add(s);
      needed.set(run.face, letters);
    }
  }
  const faces = new Map(await Promise.all([...needed].map(async ([key, letters]) => [key, await loadFace(key, letters)] as const)));
  const sheets: Sheet[] = [];
  let offset = 0;
  for (const { runs, width, height } of walked) {
    const ops: Op[] = [];
    let highest = 0;
    for (const [i, run] of runs.entries()) {
      if ("letters" in run) ops.push(...textOps({ ...run, part: run.part + offset }, faces.get(run.face) ?? [], touch(runs[i - 1], run), touch(run, runs[i + 1])));
      else if ("image" in run) {
        const picture = await jpegOf(run.image);
        if (picture) ops.push({ ...run.box, ...picture, t: "picture", alt, part: run.part + offset });
      } else ops.push(run);
      if (!("t" in run)) highest = Math.max(highest, run.part);
    }
    offset += highest + 1;
    sheets.push({ width, height, ops });
  }
  return { sheets, faces };
}
