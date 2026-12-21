"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ResumeLinks } from "@/components/resume/blocks";
import { ResumePages } from "@/components/resume/resume-pages";
import { PAGE_SIZES } from "@/lib/resume/defaults";
import { demoResume } from "@/lib/resume/sample";
import { presentResume } from "@/lib/resume/presentation";
import { useLocale } from "@/use-locale";
import type { Settings } from "@/lib/resume/types";
import { cn } from "@/lib/utils";

/** The first page of the sample resume, rendered by the real template engine and scaled to its container. */
export function ResumeThumb({ settings, className }: { settings: Partial<Settings>; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState<number | null>(null);
  const lang = useLocale();
  const resume = useMemo(() => presentResume(demoResume(settings)), [settings, lang]);
  const size = PAGE_SIZES[resume.settings.pageSize];
  const pageWidth = (size.width * 96) / 72;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => setZoom(entries[0].contentRect.width / pageWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, [pageWidth]);

  return (
    <div
      ref={ref}
      className={cn("relative overflow-hidden bg-white", className)}
      style={{ aspectRatio: `${size.width} / ${size.height}` }}
      aria-hidden="true"
      inert
    >
      <div className={cn("absolute inset-0 transition-opacity duration-300", zoom === null ? "opacity-0" : "opacity-100")}>
        <ResumeLinks.Provider value={false}>
          <ResumePages resume={resume} zoom={zoom ?? 0.3} maxPages={1} />
        </ResumeLinks.Provider>
      </div>
    </div>
  );
}
