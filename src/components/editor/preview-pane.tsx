"use client";

import { locale, plural } from "@/i18n";

import { useEffect, useRef, useState, type RefObject } from "react";
import { Maximize2, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { PAGE_SIZES } from "@/lib/resume/defaults";
import type { Resume } from "@/lib/resume/types";
import { ResumePages } from "../resume/resume-pages";

const STEPS = [0.4, 0.5, 0.6, 0.75, 0.9, 1, 1.25, 1.5];

export function PreviewPane({ resume, pagesRef }: { resume: Resume; pagesRef: RefObject<HTMLDivElement | null> }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [manual, setManual] = useState<number | null>(null);
  const [pages, setPages] = useState(1);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => setWidth(entries[0].contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const size = PAGE_SIZES[resume.settings.pageSize];
  const pageWidth = (size.width * 96) / 72;
  const fit = width ? Math.min(1.3, Math.max(0.25, (width - 40) / pageWidth)) : 0.6;
  const zoom = manual ?? fit;

  const step = (dir: 1 | -1) => {
    const next = dir > 0 ? STEPS.find((s) => s > zoom + 0.01) : [...STEPS].reverse().find((s) => s < zoom - 0.01);
    if (next) setManual(next);
  };

  return (
    <div className="flex h-full min-h-0 flex-col" data-print-flat>
      <div className="flex min-h-10 shrink-0 items-center gap-2 border-b bg-background/70 px-3 text-xs text-muted-foreground" data-print-hide>
        <span className="tabular" aria-live="polite">
          <span translate="no" className="font-medium text-foreground">
            {plural(pages, "{count} page", "{count} pages")}
          </span>{" "}
          · {size.label}
        </span>
        {pages > 2 ? (
          <span className="hidden text-amber-700 sm:inline dark:text-amber-400">Most resumes read best at one or two pages</span>
        ) : null}
        <div className="ms-auto flex items-center gap-0.5">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button type="button" variant="ghost" size="icon-sm" aria-label="Zoom out" onClick={() => step(-1)} disabled={zoom <= STEPS[0] + 0.01}>
                <ZoomOut />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Zoom out</TooltipContent>
          </Tooltip>
          <span className="tabular min-w-10 text-center">{new Intl.NumberFormat(locale(), { style: "percent" }).format(zoom)}</span>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Zoom in"
                onClick={() => step(1)}
                disabled={zoom >= STEPS[STEPS.length - 1] - 0.01}
              >
                <ZoomIn />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Zoom in</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button type="button" variant="ghost" size="icon-sm" aria-label="Fit to width" aria-pressed={manual === null} onClick={() => setManual(null)}>
                <Maximize2 />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Fit to width</TooltipContent>
          </Tooltip>
        </div>
      </div>
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-auto" data-print-flat>
        <div ref={pagesRef} className="mx-auto w-max min-w-full px-5 py-6" data-print-flat>
          <ResumePages
            resume={resume}
            zoom={zoom}
            onPageCount={setPages}
            className="flex flex-col items-center gap-6 print:block [&_.rf-sheet]:shadow-[0_1px_3px_rgb(0_0_0/0.12),0_12px_32px_-8px_rgb(0_0_0/0.22)] [&_.rf-sheet]:ring-1 [&_.rf-sheet]:ring-black/5 print:[&_.rf-sheet]:ring-0"
          />
        </div>
      </div>
    </div>
  );
}
