"use client";

import Link from "next/link";
import { type CSSProperties, useMemo, useState } from "react";
import { MarksContext, marksOf } from "@/paper/marks";
import { Page } from "@/paper/Page";
import { TEMPLATES } from "@/resume/defaults";
import { LIMIT } from "@/resume/look";
import type { TemplateId } from "@/resume/types";
import { useLocale } from "@/use-locale";
import { allOn, demo, pageLabel } from "./demo";

function Sheet({ id, name, blurb }: { id: TemplateId; name: string; blurb: string }) {
  const { resume, outline, geometry, look } = demo(useLocale(), id);
  const marks = useMemo(() => marksOf(look.words, "seen"), [look]);
  return (
    <li>
      <Link href={`/editor/?new=1&template=${id}`} className="design">
        <span className="design-sheet" role="img" aria-label={pageLabel(resume, name)}>
          <MarksContext value={marks}>
            <Page resume={resume} geometry={geometry} band={outline.band} columns={allOn(outline)} />
          </MarksContext>
        </span>
        <span className="design-name serif">{name}</span>
        <span className="design-blurb">{blurb}</span>
      </Link>
    </li>
  );
}

/** The same words in all five designs, with the trace that seven seconds leave on each. */
export function Designs() {
  const [trace, setTrace] = useState(true);
  return (
    <section id="templates" className="designs" style={{ "--n": trace ? LIMIT : 0 } as CSSProperties}>
      <div className="wrap">
        <div className="designs-head">
          <h2>One resume, five designs</h2>
          <p>The words are the same on every page. What a reader takes away in seven seconds is not.</p>
          <label className="switch">
            <span>Show what is read</span>
            <input type="checkbox" role="switch" checked={trace} onChange={(event) => setTrace(event.target.checked)} />
          </label>
        </div>
      </div>
      <ul className="designs-row">
        {TEMPLATES.map((one) => (
          <Sheet key={one.id} {...one} />
        ))}
      </ul>
    </section>
  );
}
