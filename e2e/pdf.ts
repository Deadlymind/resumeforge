// Reads PDFs the way other people's programs do, in a page of its own.
import { readFileSync } from "node:fs";
import path from "node:path";
import { inflateSync } from "node:zlib";
import type { BrowserContext, Page } from "@playwright/test";

const HOME = "http://reader.test/";
// The tests of both designs together run in another folder.
const parts = path.join(__dirname, "../node_modules/pdfjs-dist/build");
const FILES: Record<string, string> = {
  "pdf.min.mjs": path.join(parts, "pdf.min.mjs"),
  "pdf.worker.min.mjs": path.join(parts, "pdf.worker.min.mjs"),
};

export interface ReadPdf {
  /** The text of each page in the order of the file, one line for each line on the paper. */
  pages: string[];
  title: string;
  language: string;
  links: string[];
  /** Texts that run across each other or over the edge of the page. */
  clashes: string[];
  /** Words that look as if they stood on one line, and stand a little above or below it. */
  uneven: string[];
  /** Names of the structure elements, such as H1 and L. */
  tags: string[];
  /** Width and height in points. */
  size: [number, number];
  /** Fonts that are not in the file. */
  missing: string[];
}

export async function openReader(context: BrowserContext): Promise<Page> {
  const page = await context.newPage();
  await page.route(`${HOME}**`, (route) => {
    const file = FILES[new URL(route.request().url()).pathname.slice(1)];
    return file ? route.fulfill({ contentType: "text/javascript", body: readFileSync(file) }) : route.fulfill({ contentType: "text/html", body: '<body style="margin:0;background:#8a8f98"></body>' });
  });
  await page.goto(HOME);
  await page.addScriptTag({
    type: "module",
    content: `
      import * as pdfjs from "/pdf.min.mjs";
      pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
      /* Pieces that touch each other are one word, the way every reader copies them. */
      const lines = (items) => {
        let text = "";
        let last = null;
        for (const { str, transform, width } of items) {
          const [, , , , x, y] = transform;
          if (!str) continue;
          const same = last && Math.abs(y - last.y) < 1;
          text += (same ? (Math.abs(x - last.end) < 0.8 ? "" : " ") : "\\n") + str;
          last = { y, end: x + width };
        }
        return text.split("\\n").map((line) => line.replace(/\\s+/g, " ").trim()).filter(Boolean).join("\\n");
      };
      const clashes = (items, wide) => {
        const boxes = items.flatMap(({ str, transform: [a, b, , d, x, y], width }) => (str.trim() && Math.abs(b) < 0.01 ? [{ str, left: x, right: x + width, top: y + d * 0.6, foot: y }] : []));
        return boxes.flatMap((one, i) => [
          ...(one.left < 0 || one.right > wide || one.foot < 0 ? [one.str + " leaves the page"] : []),
          ...boxes.slice(i + 1).filter((two) => Math.min(one.right, two.right) - Math.max(one.left, two.left) > 1.5 && Math.min(one.top, two.top) - Math.max(one.foot, two.foot) > 1).map((two) => one.str + " over " + two.str),
        ]);
      };
      const uneven = (items) => {
        const texts = items.filter(({ str }) => str.trim()).map(({ str, transform }) => ({ str, y: transform[5] }));
        return texts.flatMap((one, i) => texts.slice(i + 1, i + 6).filter((two) => { const off = Math.abs(one.y - two.y); return off > 0.12 && off < 3.5; }).map((two) => one.str + " / " + two.str + " " + (one.y - two.y).toFixed(2)));
      };
      const names = (node) => [...(node?.role ? [node.role] : []), ...(node?.children ?? []).flatMap(names)];
      window.readPdf = async (data) => {
        document.body.replaceChildren();
        const file = await pdfjs.getDocument({ data: Uint8Array.from(atob(data), (c) => c.charCodeAt(0)) }).promise;
        const meta = await file.getMetadata();
        const result = { pages: [], links: [], clashes: [], uneven: [], tags: [], missing: [], size: [0, 0], title: meta.info.Title ?? "", language: meta.info.Language ?? "" };
        for (let n = 1; n <= file.numPages; n += 1) {
          const page = await file.getPage(n);
          const viewport = page.getViewport({ scale: 1.6 });
          const full = page.getViewport({ scale: 1 });
          result.size = [full.width, full.height];
          const canvas = document.createElement("canvas");
          Object.assign(canvas, { width: Math.round(viewport.width), height: Math.round(viewport.height) });
          canvas.style.cssText = "display:block;margin:0 0 12px";
          document.body.append(canvas);
          await page.render({ canvasContext: canvas.getContext("2d"), canvas, viewport }).promise;
          const { items, styles } = await page.getTextContent();
          result.pages.push(lines(items));
          result.clashes.push(...clashes(items, full.width));
          result.uneven.push(...uneven(items));
          result.tags.push(...names(await page.getStructTree()));
          result.links.push(...(await page.getAnnotations()).flatMap((note) => note.url ?? note.unsafeUrl ?? []));
          for (const name of Object.keys(styles)) {
            const font = page.commonObjs.has(name) ? page.commonObjs.get(name) : null;
            if (font && font.missingFile) result.missing.push(font.name);
          }
        }
        return result;
      };`,
  });
  await page.waitForFunction(() => "readPdf" in window);
  await page.setViewportSize({ width: 980, height: 1347 });
  return page;
}

/** The texts as they are read, which the file holds beside letters that stand in another order, such as Arabic ones. */
export const readAloud = (file: Buffer): string[] =>
  [...file.toString("latin1").matchAll(/\/Contents (\d+) 0 R/g)].flatMap(([, id]) => {
    const start = file.indexOf("\nstream\n", file.indexOf(`\n${id} 0 obj`)) + 8;
    const page = inflateSync(file.subarray(start, file.indexOf("\nendstream", start))).toString("latin1");
    return [...page.matchAll(/\/ActualText <feff(\w+)>/g)].map(([, code = ""]) => Buffer.from(code, "hex").swap16().toString("utf16le"));
  });

/** Reads a PDF. Its pages stay on the screen for a picture. */
export const readPdf = (reader: Page, bytes: Buffer) => reader.evaluate((data) => (window as unknown as { readPdf: (data: string) => Promise<ReadPdf> }).readPdf(data), bytes.toString("base64"));
