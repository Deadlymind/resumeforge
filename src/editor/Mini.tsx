"use client";

import { type CSSProperties, useMemo } from "react";
import { Page } from "@/paper/Page";
import { geometryFor } from "@/resume/designs";
import { blocksOf, letterOutline, outlineOf } from "@/resume/outline";
import { presentResume } from "@/resume/presentation";
import { demoResume } from "@/resume/sample";
import type { Resume, TemplateId } from "@/resume/types";

/** No page has room for more lines than this, and every block has at least one. The pages behind it are not drawn. */
const LINES = 100;

/**
 * The first page of a resume as a picture, as wide as the box around it. An empty resume borrows the words of the
 * example. With `letter` it is the example of a cover letter, below this resume's own name if there is one.
 */
export function Mini({ resume, template, letter = false }: { resume: Resume; template: TemplateId; letter?: boolean }) {
  const { shown, outline, geometry } = useMemo(() => {
    const settings = { ...resume.settings, template };
    const drawn = letter ? letterOutline : outlineOf;
    let shown: Resume = { ...resume, settings, letter: null };
    if (letter || !blocksOf(drawn(shown)).length) {
      const example = presentResume(demoResume(settings));
      shown = blocksOf(drawn(shown)).length ? { ...shown, letter: example.letter } : example;
    }
    const outline = drawn(shown);
    return { shown, outline, geometry: geometryFor(shown, outline.side.length > 0, letter) };
  }, [resume, template, letter]);
  const columns = useMemo(() => ({ main: outline.main.slice(0, LINES).map((block) => ({ block })), side: outline.side.slice(0, LINES).map((block) => ({ block })) }), [outline]);
  return (
    <span className="mini" style={{ aspectRatio: `${geometry.width} / ${geometry.height}` }}>
      <span className="mini-page" style={{ "--u": `calc(100cqw / ${geometry.width})` } as CSSProperties}>
        <Page resume={shown} geometry={geometry} band={outline.band} columns={columns} picture />
      </span>
    </span>
  );
}
