import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { Sheets } from "@/paper/Sheets";
import { letterOutline, outlineOf } from "@/resume/outline";
import type { Resume, Settings } from "@/resume/types";

export type Sheaf = "resume" | "letter";

/** A place out of sight where resumes are laid out at full size, whatever the page on the screen shows. */
export async function layOut<T>(resume: Resume, sheaves: readonly Sheaf[], work: (host: HTMLElement, again: (settings: Settings) => number) => T | Promise<T>): Promise<T> {
  const host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  host.style.cssText = "position:fixed;left:-100000px;top:0;visibility:hidden;pointer-events:none";
  document.body.append(host);
  const root = createRoot(host);
  let round = 0;
  /** Lays the resume out and says how many pages it needs. */
  const show = (settings: Settings): number => {
    round++;
    const shown = { ...resume, settings };
    // A new key each time: the measuring then happens before this returns.
    flushSync(() =>
      root.render(
        sheaves.map((sheaf) => (
          <Sheets
            key={`${sheaf}${round}`}
            resume={shown}
            outline={sheaf === "letter" ? letterOutline(shown) : outlineOf(shown)}
            letter={sheaf === "letter"}
          />
        )),
      ),
    );
    return host.querySelectorAll("[data-rf-page]").length;
  };
  try {
    show(resume.settings);
    // Asking for its size makes the browser look for the typefaces it needs.
    host.getBoundingClientRect();
    await document.fonts.ready;
    show(resume.settings);
    return await work(host, show);
  } finally {
    root.unmount();
    host.remove();
  }
}

export interface PdfOptions {
  title: string;
  subject: string;
  language: string;
}

export async function makePdf(resume: Resume, sheaves: readonly Sheaf[], options: PdfOptions): Promise<{ blob: Blob; pages: number }> {
  const [{ collect }, { writePdf }] = await Promise.all([import("./collect"), import("./write")]);
  return layOut(resume, sheaves, async (host) => {
    const pages = [...host.querySelectorAll<HTMLElement>("[data-rf-page]")];
    const { sheets, faces } = await collect(pages, resume.basics.name);
    const bytes = await writePdf(sheets, faces, { ...options, author: resume.basics.name, made: new Date() });
    return { blob: new Blob([bytes as BlobPart], { type: "application/pdf" }), pages: pages.length };
  });
}

/** How many pages a resume needs with other settings. */
export const countPages = <T,>(resume: Resume, work: (count: (settings: Settings) => number) => Promise<T>): Promise<T> => layOut(resume, ["resume"], (_, again) => work(again));
