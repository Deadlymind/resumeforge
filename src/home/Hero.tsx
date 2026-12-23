"use client";

import Link from "next/link";
import { type CSSProperties, useRef, useState } from "react";
import { t } from "@/i18n";
import { Clock, Stuck } from "@/look/Clock";
import { usePlayback } from "@/look/playback";
import { MarksContext } from "@/paper/marks";
import { Page } from "@/paper/Page";
import { KIND_META, TEMPLATES } from "@/resume/defaults";
import { WORDS_PER_SECOND } from "@/resume/look";
import type { SectionKind, TemplateId } from "@/resume/types";
import { useLocale } from "@/use-locale";
import { allOn, demo, pageLabel } from "./demo";
import "@/look/look.css";

/** The page rests here until somebody presses play: far enough to see what this is about. */
const REST = 4.25;
const FIRST = ["summary", "experience", "skills", "education"] as const satisfies readonly SectionKind[];

/** The first screen: a real resume, and what seven seconds leave of it. */
export function Hero() {
  const language = useLocale();
  const [template, setTemplate] = useState<TemplateId>("classic");
  const [first, setFirst] = useState<SectionKind>("summary");
  const { resume, outline, geometry, look, seen } = demo(language, template, first, "#7a1f3d");
  const root = useRef<HTMLDivElement>(null);
  const playback = usePlayback(root, look, REST);
  const design = TEMPLATES.find((one) => one.id === template)?.name ?? "";

  return (
    <div ref={root} className="hero wrap" style={{ "--n": REST * WORDS_PER_SECOND, "--x": 0.16, "--y": 0.27 } as CSSProperties}>
      <div className="hero-say">
        <h1>You get seven seconds</h1>
        <p className="hero-lead">That is about 28 words of your resume. Press play to see which ones, then put the right words there.</p>
        <div className="hero-go">
          <Link href={`/editor/?new=1&template=${template}`} className="btn btn-main">
            Write your resume
          </Link>
          <Link href={`/editor/?sample=1&template=${template}&first=${first}`} className="hero-open">
            Open this page in the editor
          </Link>
        </div>
      </div>

      <div className="hero-page look-page" {...playback.drag}>
        <div className="hero-sheet" role="img" aria-label={pageLabel(resume, design)}>
          <MarksContext value={seen}>
            <Page resume={resume} geometry={geometry} band={outline.band} columns={allOn(outline)} picture>
              <div className="look-veil" />
            </Page>
          </MarksContext>
        </div>
      </div>

      <div className="hero-time">
        <Clock playback={playback} look={look} />
        <div className="hero-stuck">
          <h2>What stuck</h2>
          <Stuck look={look} />
          <p className="hint">
            <Link href="/faq/#first-look">How this is worked out</Link>
          </p>
        </div>
      </div>

      <div className="hero-choices">
        <fieldset className="choice">
          <legend>Design</legend>
          {TEMPLATES.map((one) => (
            <label key={one.id}>
              <input type="radio" name="design" checked={one.id === template} onChange={() => setTemplate(one.id)} />
              <span>{one.name}</span>
            </label>
          ))}
        </fieldset>
        <fieldset className="choice">
          <legend>What comes first</legend>
          {FIRST.map((kind) => (
            <label key={kind}>
              <input type="radio" name="first" checked={kind === first} onChange={() => setFirst(kind)} />
              <span>{t(KIND_META[kind].label)}</span>
            </label>
          ))}
        </fieldset>
      </div>
    </div>
  );
}
