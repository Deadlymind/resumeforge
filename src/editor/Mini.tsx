"use client";

import { type CSSProperties, useMemo } from "react";
import { Page } from "@/paper/Page";
import { geometryFor } from "@/resume/designs";
import { blocksOf, outlineOf } from "@/resume/outline";
import { presentResume } from "@/resume/presentation";
import { demoResume } from "@/resume/sample";
import type { Resume, TemplateId } from "@/resume/types";

/** The first page of a resume as a small picture, as wide as the box around it. An empty resume borrows the words of the example. */
export function Mini({ resume, template }: { resume: Resume; template: TemplateId }) {
  const { shown, outline, geometry } = useMemo(() => {
    const settings = { ...resume.settings, template };
    let shown: Resume = { ...resume, settings };
    let outline = outlineOf(shown);
    if (!blocksOf(outline).length) {
      shown = presentResume(demoResume(settings));
      outline = outlineOf(shown);
    }
    return { shown, outline, geometry: geometryFor(shown, outline.side.length > 0) };
  }, [resume, template]);
  const columns = useMemo(() => ({ main: outline.main.map((block) => ({ block })), side: outline.side.map((block) => ({ block })) }), [outline]);
  return (
    <span className="mini" style={{ aspectRatio: `${geometry.width} / ${geometry.height}` }}>
      <span className="mini-page" style={{ "--u": `calc(100cqw / ${geometry.width})` } as CSSProperties}>
        <Page resume={shown} geometry={geometry} band={outline.band} columns={columns} picture />
      </span>
    </span>
  );
}
