"use client";

import { type CSSProperties, type ReactNode, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { DESIGNS, geometryFor } from "@/resume/designs";
import type { Block, Outline } from "@/resume/outline";
import type { Resume } from "@/resume/types";
import { voiceOf } from "@/resume/voice";
import { useLocale } from "@/use-locale";
import { BlockView, LinksContext, PaperContext } from "./Blocks";
import { commaOf, Page, paperStyle, type Placed } from "./Page";
import { type Measured, paginate, type Slice } from "./paginate";

/** Which block stands on which page. */
export interface Breaks {
  main: Slice[][];
  side: Slice[][];
  count: number;
}

interface Document {
  resume: Resume;
  outline: Outline;
  /** A cover letter has a narrower column. */
  letter?: boolean;
}

const useGeometry = ({ resume, outline, letter = false }: Document) => {
  const hasSide = outline.side.length > 0;
  return useMemo(() => geometryFor(resume, hasSide, letter), [resume, hasSide, letter]);
};

/**
 * Lays every block out once, unseen, in the width of its column. The heights measured here decide
 * which block stands on which page. `onBreaks` is called before the browser draws.
 */
export function Measure({ onBreaks, ...document }: Document & { onBreaks: (breaks: Breaks) => void }) {
  const { resume, outline } = document;
  const page = useLocale();
  const { language, dir } = voiceOf(resume);
  const { settings } = resume;
  const design = DESIGNS[settings.template];
  const geometry = useGeometry(document);
  const copy = useRef<HTMLDivElement>(null);
  const last = useRef("");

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
    const next: Breaks = { main, side, count: Math.max(1, main.length, side.length) };
    // Nothing has to be drawn again when every block stays where it is.
    const now = JSON.stringify(next);
    if (now === last.current) return;
    last.current = now;
    onBreaks(next);
  }, [geometry, outline, onBreaks]);

  // After the layout and before the picture, so that nobody sees the old page breaks.
  useLayoutEffect(measure, [measure, page]);
  // A typeface that arrives later changes every line.
  useEffect(() => {
    const { fonts } = window.document;
    fonts.addEventListener("loadingdone", measure);
    void fonts.ready.then(measure);
    return () => fonts.removeEventListener("loadingdone", measure);
  }, [measure]);

  return (
    <PaperContext value={{ dir, comma: commaOf(resume) }}>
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
              const labelled = design.labels && column.key === "main" && block.role !== "header";
              return (
                <div key={block.key} className={labelled ? "rf-block rf-labelled" : "rf-block"}>
                  {labelled ? (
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
    </PaperContext>
  );
}

interface LeavesProps extends Document {
  /** Null before anything has been measured: then everything stands on one page. */
  breaks: Breaks | null;
  /** How large the pages are shown. They are laid out at full size, so the line breaks stay. Without it the stylesheet sets `--zoom`. */
  zoom?: number;
  current?: string;
  /** Only the first page, with something on top of it. */
  first?: boolean;
  children?: ReactNode;
}

/** A resume as real pages. */
export function Leaves({ breaks, zoom, current, first, children, ...document }: LeavesProps) {
  const { resume, outline } = document;
  const geometry = useGeometry(document);
  const count = breaks?.count ?? 1;
  const placed = (key: "main" | "side", number: number): Placed[] => {
    const blocks = outline[key];
    if (!breaks) return number ? [] : blocks.map((block) => ({ block }));
    const list = breaks[key];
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
    <div className="rf-sheets" style={zoom === undefined ? undefined : ({ "--zoom": zoom } as CSSProperties)}>
      {Array.from({ length: first ? 1 : count }, (_, i) => (
        <div key={i} className="rf-sheet" style={{ "--w": `${geometry.width}px`, "--h": `${geometry.height}px` } as CSSProperties}>
          <Page
            resume={resume}
            geometry={geometry}
            band={i === 0 ? outline.band : null}
            columns={{ main: placed("main", i), side: placed("side", i) }}
            current={current}
            number={i + 1}
            count={count}
            style={zoom === 1 ? undefined : { transform: "scale(var(--zoom, 1))" }}
          >
            {i === 0 && children}
          </Page>
        </div>
      ))}
    </div>
  );
}

/** Pages at full size with working links, for files and for the printer. */
export function Sheets(document: Document) {
  const [breaks, setBreaks] = useState<Breaks | null>(null);
  return (
    <LinksContext value={true}>
      <Measure {...document} onBreaks={setBreaks} />
      <Leaves {...document} breaks={breaks} zoom={1} />
    </LinksContext>
  );
}
