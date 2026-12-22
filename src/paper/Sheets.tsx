"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { DESIGNS, geometryFor } from "@/resume/designs";
import type { Block, Outline } from "@/resume/outline";
import type { Resume } from "@/resume/types";
import { voiceOf } from "@/resume/voice";
import { useLocale } from "@/use-locale";
import { BlockView } from "./Blocks";
import { Page, paperStyle, type Placed } from "./Page";
import { type Measured, paginate, type Slice } from "./paginate";

export interface Pages {
  main: Slice[][];
  side: Slice[][];
  count: number;
}
const ONE: Pages = { main: [], side: [], count: 1 };

interface SheetsProps {
  resume: Resume;
  outline: Outline;
  /** A cover letter has a narrower column. */
  letter?: boolean;
  /** How large the pages are shown. They are always laid out at full size, so the line breaks stay. */
  zoom?: number;
  current?: string;
  onPages?: (pages: Pages) => void;
}

/**
 * A resume as real pages. Every block is laid out once in an unseen copy, in the width of its column.
 * The heights measured there decide which block stands on which page.
 */
export function Sheets({ resume, outline, letter = false, zoom = 1, current, onPages }: SheetsProps) {
  const page = useLocale();
  const { language, dir } = voiceOf(resume);
  const { settings } = resume;
  const design = DESIGNS[settings.template];
  const geometry = useMemo(() => geometryFor(resume, outline.side.length > 0, letter), [resume, outline.side.length, letter]);
  const copy = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState<Pages | null>(null);

  const measure = useCallback(() => {
    const root = copy.current;
    if (!root) return;
    const band = root.querySelector<HTMLElement>("[data-measure-band]")?.getBoundingClientRect().height ?? 0;
    const below = geometry.height - geometry.bottom;
    const first = below - (band ? band + geometry.bandGap : geometry.top);
    const rest = below - geometry.top;
    const run = (key: "main" | "side", blocks: readonly Block[]): Slice[][] => {
      const column = root.querySelector<HTMLElement>(`[data-measure="${key}"]`);
      if (!column) return [];
      const line = Number.parseFloat(getComputedStyle(column).lineHeight) || 0;
      const measured = blocks.map((block, i): Measured => ({
        key: block.key,
        height: column.children[i]?.getBoundingClientRect().height ?? 0,
        gap: block.gap * geometry.em,
        keep: block.keep,
        line: ["bullet", "paragraph", "skills"].includes(block.role) ? line : 0,
      }));
      return paginate(measured, first, rest);
    };
    const [main, side] = [run("main", outline.main), run("side", outline.side)];
    const next: Pages = { main, side, count: Math.max(1, main.length, side.length) };
    // Nothing has to be drawn again when every block stays where it is.
    setPages((before) => (before && JSON.stringify(before) === JSON.stringify(next) ? before : next));
  }, [geometry, outline]);

  // After the layout and before the picture, so that nobody sees the old page breaks.
  useLayoutEffect(measure, [measure, page]);
  // A typeface that arrives later changes every line.
  useEffect(() => {
    const { fonts } = document;
    fonts.addEventListener("loadingdone", measure);
    void fonts.ready.then(measure);
    return () => fonts.removeEventListener("loadingdone", measure);
  }, [measure]);
  useEffect(() => {
    if (pages) onPages?.(pages);
  }, [pages, onPages]);

  const { count } = pages ?? ONE;
  const placed = (key: "main" | "side", number: number): Placed[] => {
    const blocks = outline[key];
    if (!pages) return number ? [] : blocks.map((block) => ({ block }));
    const list = pages[key];
    const known = new Map(blocks.map((block) => [block.key, block]));
    const here = (list[number] ?? []).flatMap((slice) => {
      const block = known.get(slice.key);
      return block ? [{ block, slice }] : [];
    });
    if (number < count - 1) return here;
    // A block that has just been added is measured in a moment. Until then it stands at the end.
    const seen = new Set(list.flat().map((slice) => slice.key));
    return [...here, ...blocks.filter((block) => !seen.has(block.key)).map((block) => ({ block }))];
  };

  return (
    <div className="rf-sheets">
      <div ref={copy} className={`rf-root rf-measure rf-${settings.template}`} translate="no" lang={language} dir={dir} style={paperStyle(resume, geometry)} aria-hidden="true">
        {outline.band && (
          <div data-measure-band="" className="rf-band" style={{ width: geometry.width }}>
            <BlockView block={outline.band} design={design} shape={settings.photoShape} narrow={false} />
          </div>
        )}
        {geometry.columns.map((column) => (
          <div key={column.key} data-measure={column.key} className={`rf-measured rf-${column.key}`} style={{ width: column.width }}>
            {outline[column.key].map((block) => {
              const view = <BlockView block={block} design={design} shape={settings.photoShape} narrow={column.key === "side"} />;
              return (
                <div key={block.key} className={design.labels && column.key === "main" && block.role !== "header" ? "rf-block rf-labelled" : "rf-block"}>
                  {design.labels && column.key === "main" && block.role !== "header" ? (
                    <>
                      <div className="rf-label">{block.label}</div>
                      <div className="rf-beside">{view}</div>
                    </>
                  ) : (
                    view
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="rf-sheet" style={{ width: geometry.width * zoom, height: geometry.height * zoom }}>
          <Page
            resume={resume}
            geometry={geometry}
            band={i === 0 ? outline.band : null}
            columns={{ main: placed("main", i), side: placed("side", i) }}
            current={current}
            number={i + 1}
            style={zoom === 1 ? undefined : { transform: `scale(${zoom})` }}
          />
        </div>
      ))}
    </div>
  );
}
