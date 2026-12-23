"use client";

import { useEffect, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { Sheets } from "@/paper/Sheets";
import { PAGE_SIZES } from "@/resume/defaults";
import type { Outline } from "@/resume/outline";
import type { Resume } from "@/resume/types";

/** The pages for the printer. They are only there while the browser prints, whoever asked it to. */
export function PrintCopy({ resume, outline, letter }: { resume: Resume; outline: Outline; letter: boolean }) {
  const [printing, setPrinting] = useState(false);
  useEffect(() => {
    // The browser takes its picture as soon as this returns.
    const before = () => flushSync(() => setPrinting(true));
    const after = () => setPrinting(false);
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, []);
  if (!printing) return null;
  const { width, height } = PAGE_SIZES[resume.settings.pageSize];
  return createPortal(
    <div className="print-copy">
      {/* Without margins there is no room for the address and the date that browsers like to add. */}
      <style>{`@page{size:${width}pt ${height}pt;margin:${resume.settings.template === "classic" ? "12mm" : "0"}}`}</style>
      <Sheets resume={resume} outline={outline} letter={letter} />
    </div>,
    document.body,
  );
}
