"use client";

import { type CSSProperties, useMemo, useState } from "react";
import { plural } from "@/i18n";
import { Page } from "@/paper/Page";
import { TEMPLATES } from "@/resume/defaults";
import { blocksOf } from "@/resume/outline";
import { fileRows, findings } from "@/resume/parser";
import type { TemplateId } from "@/resume/types";
import { useLocale } from "@/use-locale";
import { allOn, demo, pageLabel } from "./demo";

const SHOWN: readonly TemplateId[] = ["modern", "minimal", "banner"];

/** The page dissolves into the text that software gets out of the file, block by block and in its order. */
export function Reader() {
  const language = useLocale();
  const [template, setTemplate] = useState<TemplateId>("modern");
  const { resume, outline, geometry } = demo(language, template, undefined, "#7a1f3d");
  const order = useMemo(() => new Map(blocksOf(outline).map((block, i) => [block.key, i])), [outline]);
  const rows = useMemo(() => fileRows(outline, resume).flat(), [outline, resume]);
  const found = useMemo(() => findings(resume, outline), [resume, outline]);
  const [share, setShare] = useState(0.55);
  const at = Math.round(share * order.size);
  const read = rows.filter((row) => (order.get(row.block) ?? 0) < at);
  const progress = plural(read.length, "{count} of {total} line read", "{count} of {total} lines read", { total: rows.length });
  const design = TEMPLATES.find((one) => one.id === template)?.name ?? "";

  return (
    <section className="reader wrap" style={{ "--at": at } as CSSProperties}>
      <div className="reader-say">
        <h2>What software reads</h2>
        <p>Many employers let a program read first. It sees no columns and no colours, only text in the order in which it lies in the file. Draw the slider and the page turns into that text.</p>
      </div>
      <div className="reader-sheet" role="img" aria-label={pageLabel(resume, design)}>
        <Page resume={resume} geometry={geometry} band={outline.band} columns={allOn(outline)} order={order} picture />
      </div>
      <div className="reader-turn">
        <div className="reader-slide">
          <input
            className="slide"
            type="range"
            min={0}
            max={order.size}
            value={at}
            style={{ "--part": `${share * 100}%` } as CSSProperties}
            aria-label="How much of the page has been read"
            aria-valuetext={progress}
            onChange={(event) => setShare(Number(event.target.value) / order.size)}
          />
          <p className="hint">{progress}</p>
        </div>
        <fieldset className="choice">
          <legend>Design</legend>
          {TEMPLATES.filter((one) => SHOWN.includes(one.id)).map((one) => (
            <label key={one.id}>
              <input type="radio" name="reader-design" checked={one.id === template} onChange={() => setTemplate(one.id)} />
              <span>{one.name}</span>
            </label>
          ))}
        </fieldset>
      </div>
      {/* As tall as the page beside it. The newest line stays in sight, and everything above it can be scrolled to. */}
      <div className="reader-text">
        <div className="reader-roll" role="region" aria-label="The text that has been read" tabIndex={0}>
          <ol className="own-type" data-user-content="">
            {read.map((row, i) => (
              <li key={i} className={row.heading ? "is-heading" : undefined}>
                {row.text}
              </li>
            ))}
          </ol>
        </div>
      </div>
      <dl className="found">
        {found.map((one) => (
          <div key={one.id}>
            <dt>{one.label}</dt>
            <dd data-user-content="">{one.found.join(", ")}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
