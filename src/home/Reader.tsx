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
  const lines = rows.filter((row) => (order.get(row.block) ?? 0) < at).length;
  const design = TEMPLATES.find((one) => one.id === template)?.name ?? "";

  return (
    <section className="reader wrap" style={{ "--at": at } as CSSProperties}>
      <div className="reader-say">
        <h2>What software reads</h2>
        <p>Many employers let a program read first. It sees no columns and no colours, only text in the order in which it lies in the file. Draw the slider and the page turns into that text.</p>
        <div className="reader-slide">
          <input
            className="slide"
            type="range"
            min={0}
            max={order.size}
            value={at}
            style={{ "--part": `${share * 100}%` } as CSSProperties}
            aria-label="How much of the page has been read"
            aria-valuetext={plural(lines, "{count} of {total} line read", "{count} of {total} lines read", { total: rows.length })}
            onChange={(event) => setShare(Number(event.target.value) / order.size)}
          />
          <p className="hint">{plural(lines, "{count} of {total} line read", "{count} of {total} lines read", { total: rows.length })}</p>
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
        <dl className="found">
          {found.map((one) => (
            <div key={one.id}>
              <dt>{one.label}</dt>
              <dd data-user-content="">{one.found.join(", ")}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="reader-sheet" role="img" aria-label={pageLabel(resume, design)}>
        <Page resume={resume} geometry={geometry} band={outline.band} columns={allOn(outline)} order={order} />
      </div>
      <ol className="reader-text own-type" data-user-content="">
        {rows.map((row, i) => (
          <li key={i} className={row.heading ? "is-heading" : undefined} style={{ "--b": order.get(row.block) } as CSSProperties}>
            {row.text}
          </li>
        ))}
      </ol>
    </section>
  );
}
