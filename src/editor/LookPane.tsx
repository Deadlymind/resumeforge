"use client";

import Link from "next/link";
import { type CSSProperties, useMemo, useRef } from "react";
import { plural } from "@/i18n";
import { useCommands } from "@/kit";
import { Clock, Stuck } from "@/look/Clock";
import { usePlayback } from "@/look/playback";
import { MarksContext, marksOf } from "@/paper/marks";
import { type Breaks, Leaves } from "@/paper/Sheets";
import { checkAdvert } from "@/resume/advert";
import { LIMIT, lookAt, SECONDS } from "@/resume/look";
import type { Outline } from "@/resume/outline";
import { useBench } from "./bench";
import "@/look/look.css";

/** The first seven seconds on somebody's own resume. */
export function LookPane({ outline, breaks, zoom }: { outline: Outline; breaks: Breaks | null; zoom?: number }) {
  const { resume } = useBench();
  const look = useMemo(() => lookAt(outline, resume.settings.template), [outline, resume.settings.template]);
  const marks = useMemo(() => marksOf(look.words, "seen"), [look]);
  const root = useRef<HTMLDivElement>(null);
  const playback = usePlayback(root, look, SECONDS);
  useCommands([{ id: "play", title: "Play the first look", group: "Paper", keys: "space", run: playback.toggle }]);

  const { job } = resume;
  const have = useMemo(() => (job.advert.trim() ? checkAdvert(job, outline).filter((term) => term.places.length) : []), [job, outline]);
  const first = have.filter((term) => term.places.some((place) => look.words.some((word) => word.block === place.block && word.part === place.part && word.from < place.to && place.from < word.to)));

  return (
    <div ref={root} className="look" style={{ "--n": LIMIT } as CSSProperties}>
      <div className="look-page" {...playback.drag}>
        <MarksContext value={marks}>
          <Leaves resume={resume} outline={outline} breaks={breaks} zoom={zoom} first>
            <div className="look-veil" />
          </Leaves>
        </MarksContext>
      </div>
      <aside className="look-side" aria-label="First look">
        <Clock playback={playback} look={look} />
        <h2>What stuck</h2>
        {look.words.length ? <Stuck look={look} /> : <p className="hint">Nothing yet. Write your name and your first job, and see what is read of them.</p>}
        {have.length > 0 && <p className="hint">{plural(have.length, "{first} of the {count} advert term on this resume is among them.", "{first} of the {count} advert terms on this resume are among them.", { first: first.length })}</p>}
        <p className="hint">
          <Link href="/faq/#first-look">How this is worked out</Link>
        </p>
      </aside>
    </div>
  );
}
