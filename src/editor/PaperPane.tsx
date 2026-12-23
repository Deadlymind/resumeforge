"use client";

import { Maximize2, ZoomIn, ZoomOut } from "lucide-react";
import { type MouseEvent, type RefObject, useEffect, useMemo, useRef, useState } from "react";
import { locale, plural, t } from "@/i18n";
import { MarksContext, type Marks } from "@/paper/marks";
import { type Breaks, Leaves } from "@/paper/Sheets";
import { PAGE_SIZES } from "@/resume/defaults";
import { PX_PER_PT } from "@/resume/designs";
import { blocksOf, type Outline } from "@/resume/outline";
import { placeOf, useBench } from "./bench";
import type { Fit } from "./early";
import { Segments } from "./fields";
import { FilePane } from "./FilePane";
import { LookPane } from "./LookPane";
import { Mini } from "./Mini";
import { MarginNotes, NotesBelow } from "./Notes";

export type View = "page" | "look" | "file";
const VIEWS: readonly { id: View; label: string }[] = [
  { id: "page", label: "Page" },
  { id: "look", label: "First look" },
  { id: "file", label: "What software reads" },
];

const STEPS = [0.4, 0.5, 0.6, 0.75, 0.9, 1, 1.25, 1.5, 2];
export const pageWidthOf = (size: "a4" | "letter"): number => PAGE_SIZES[size].width * PX_PER_PT;

interface PaperPaneProps {
  /** What is on the paper: the resume, or its letter. */
  outline: Outline;
  letter: boolean;
  breaks: Breaks | null;
  fit: Fit | null;
  view: View;
  setView: (view: View) => void;
  /** The entry somebody is writing in. */
  current?: string;
  marks: Marks;
  scroller: RefObject<HTMLDivElement | null>;
}

export function PaperPane({ outline, letter, breaks, fit, view, setView, current, marks, scroller }: PaperPaneProps) {
  const { resume, goTo } = useBench();
  const paper = useRef<HTMLDivElement>(null);
  const [own, setOwn] = useState<number | null>(null);
  const [pointed, setPointed] = useState<string | null>(null);
  const zoom = own ?? fit?.zoom;
  const beside = Boolean(fit?.beside);
  const shown: View = letter ? "page" : view;
  const count = breaks?.count ?? 1;
  const blocks = useMemo(() => new Map(blocksOf(outline).map((block) => [block.key, block])), [outline]);

  const step = (direction: 1 | -1) => {
    const now = zoom ?? 1;
    const next = direction > 0 ? STEPS.find((one) => one > now + 0.01) : STEPS.findLast((one) => one < now - 0.01);
    if (next) setOwn(next);
  };

  // The paper follows the writer: the entry in the form comes into sight.
  useEffect(() => {
    const [frame, sheets] = [scroller.current, paper.current];
    if (!current || !frame || !sheets || frame.scrollHeight <= frame.clientHeight) return;
    const block = sheets.querySelector("[data-current]");
    if (!block) return;
    const [box, view] = [block.getBoundingClientRect(), frame.getBoundingClientRect()];
    if (box.top >= view.top + 8 && box.bottom <= view.bottom - 8) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    frame.scrollBy({ top: box.top - view.top - view.height * 0.25, behavior: calm ? "auto" : "smooth" });
  }, [current, scroller]);

  const open = (event: MouseEvent) => {
    const target = event.target as Element;
    const key = target.closest<HTMLElement>("[data-bk]")?.dataset.bk;
    const block = key ? blocks.get(key) : undefined;
    // Somebody who has just selected some words wants to copy them.
    if (!block || window.getSelection()?.toString()) return;
    goTo(placeOf(block, target.closest<HTMLElement>("[data-part-id]")?.dataset.partId));
  };

  return (
    <>
      <div className="desk-head">
        {letter ? <p className="desk-title">Cover letter</p> : <Segments label="What the paper shows" name="view" hideLabel value={view} options={VIEWS} onChange={setView} />}
        <p className="desk-count" role="status">
          <span translate="no">{plural(count, "{count} page", "{count} pages")}</span>
          <span translate="no">{resume.settings.pageSize === "a4" ? "A4" : t("US Letter")}</span>
        </p>
        {shown !== "file" && (
          <div className="desk-zoom">
            <button type="button" className="icon-button" aria-label="Zoom out" title="Zoom out" disabled={(zoom ?? 1) <= (STEPS[0] as number) + 0.01} onClick={() => step(-1)}>
              <ZoomOut size={19} strokeWidth={1.8} aria-hidden="true" />
            </button>
            <span className="desk-percent" translate="no">
              {new Intl.NumberFormat(locale(), { style: "percent" }).format(zoom ?? 1)}
            </span>
            <button type="button" className="icon-button" aria-label="Zoom in" title="Zoom in" disabled={(zoom ?? 1) >= (STEPS.at(-1) as number) - 0.01} onClick={() => step(1)}>
              <ZoomIn size={19} strokeWidth={1.8} aria-hidden="true" />
            </button>
            <button type="button" className="icon-button" aria-label="Fit to width" title="Fit to width" aria-pressed={own === null} onClick={() => setOwn(null)}>
              <Maximize2 size={17} strokeWidth={1.9} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
      {/* It scrolls on its own, so the arrow keys have to get into it. */}
      <div ref={scroller} className="desk-scroll" role="region" aria-label="Paper" tabIndex={0} data-beside={beside ? "" : undefined}>
        {shown === "page" && (
          <div className="desk-page">
            <div ref={paper} className="desk-paper" onClick={open}>
              <MarksContext value={marks}>
                <Leaves resume={resume} outline={outline} letter={letter} breaks={breaks} zoom={zoom} current={pointed ?? current} />
              </MarksContext>
              {(blocks.size === 0 || (letter && !resume.letter)) && (
                // An empty sheet shows where the words will stand, in the design that is chosen.
                <div className="ghost" aria-hidden="true">
                  <Mini resume={resume} template={resume.settings.template} letter={letter && blocks.size > 999} />
                </div>
              )}
            </div>
            {!letter && (beside ? <MarginNotes paper={paper} onPoint={setPointed} /> : <NotesBelow />)}
          </div>
        )}
        {shown === "look" && <LookPane outline={outline} breaks={breaks} zoom={zoom} />}
        {shown === "file" && <FilePane outline={outline} breaks={breaks} />}
      </div>
    </>
  );
}
