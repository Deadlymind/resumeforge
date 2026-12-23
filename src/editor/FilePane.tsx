"use client";

import { Copy } from "lucide-react";
import { useMemo } from "react";
import { t } from "@/i18n";
import { copy } from "@/kit";
import type { Breaks } from "@/paper/Sheets";
import { blocksOf, type Outline, pageNumber } from "@/resume/outline";
import { fileRows, type Finding, findings } from "@/resume/parser";
import { placeOf, useBench } from "./bench";

/** What a finding means for somebody who hopes to be found. */
function said({ id, found, unclear }: Finding): string {
  if (id === "sections" && unclear.length) return t("Not every program knows this heading: {names}", { names: unclear.join(", ") });
  if (id === "dates" && unclear.length) return t("No date it can read: {names}", { names: unclear.join(", ") });
  return found.length ? "" : t("Not found");
}

/** The words of the file in the order in which they lie in it, and what simple software finds in them. */
export function FilePane({ outline, breaks }: { outline: Outline; breaks: Breaks | null }) {
  const { resume, goTo } = useBench();
  const pages = useMemo(() => {
    const keys = breaks && Array.from({ length: breaks.count }, (_, i) => [...(i === 0 && outline.band ? [outline.band.key] : []), ...[...(breaks.main[i] ?? []), ...(breaks.side[i] ?? [])].map((slice) => slice.key)]);
    return fileRows(outline, resume, keys ?? undefined);
  }, [breaks, outline, resume]);
  const found = useMemo(() => findings(resume, outline), [resume, outline]);
  const blocks = useMemo(() => new Map(blocksOf(outline).map((block) => [block.key, block])), [outline]);
  const text = pages.flat().map((row) => row.text);

  return (
    <div className="file">
      <div className="file-text own-type" data-user-content="">
        {text.length === 0 && <p className="hint">{t("Nothing yet. The words appear here as you write them.")}</p>}
        {pages.map((rows, i) => (
          <section key={i} aria-label={pageNumber(resume, i + 1, pages.length)}>
            {pages.length > 1 && <h2>{t("Page {number}", { number: i + 1 })}</h2>}
            {rows.map((row, j) => {
              const block = blocks.get(row.block);
              // A click leads to the field, as it does on the paper.
              return (
                <p key={j} className={row.heading ? "is-heading" : undefined} onClick={block && (() => goTo(placeOf(block)))}>
                  {row.text}
                </p>
              );
            })}
          </section>
        ))}
      </div>
      {text.length > 0 && (
        <aside className="file-side" aria-label="What software finds">
          <h2>What it finds</h2>
          <dl className="finds">
            {found.map((one) => {
              const note = said(one);
              return (
                <div key={one.id}>
                  <dt>{one.label}</dt>
                  <dd data-user-content="">
                    {one.found.join(", ")}
                    {note && <span className="finds-note">{note}</span>}
                  </dd>
                </div>
              );
            })}
          </dl>
          <button type="button" className="btn btn-small btn-quiet" onClick={() => void copy(text.join("\n"))}>
            <Copy size={17} strokeWidth={1.9} aria-hidden="true" />
            Copy this text
          </button>
          <p className="hint">These are the simple rules that such programs share. What a particular one makes of your file, nobody outside can promise.</p>
        </aside>
      )}
    </div>
  );
}
