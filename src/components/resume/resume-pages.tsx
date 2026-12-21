"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { FONT_FAMILIES, getFontPair } from "@/lib/resume/defaults";
import { paletteFor } from "@/lib/resume/color";
import { rtl } from "@/i18n";
import { useLocale } from "@/use-locale";
import type { Resume } from "@/lib/resume/types";
import { buildBlocks, type Block } from "./blocks";
import { geometryFor, TEMPLATE_SPECS, type Geometry } from "./templates";
import "./resume.css";

interface Pagination {
  signature: string;
  bandHeight: number;
  /** Block keys on each page, per column. */
  main: string[][];
  side: string[][];
}

interface Measured {
  key: string;
  gap: number;
  keep: boolean;
  height: number;
}

/**
 * Greedy pagination. A block that does not fit moves to the next page, taking
 * with it any heading it is glued to. The gap above a block is not counted when
 * the block starts a page.
 */
function paginate(blocks: Measured[], availFirst: number, availRest: number): string[][] {
  const pages: string[][] = [[]];
  let y = 0;
  let avail = availFirst;
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    let own = y === 0 ? b.height - b.gap : b.height;
    let chain = own;
    for (let j = i; blocks[j].keep && j + 1 < blocks.length; j++) chain += blocks[j + 1].height;
    if (y > 0 && y + chain > avail + 0.5) {
      pages.push([]);
      y = 0;
      avail = availRest;
      own = b.height - b.gap;
    }
    pages[pages.length - 1].push(b.key);
    y += own;
  }
  return pages;
}

function cssVars(resume: Resume, geo: Geometry): CSSProperties {
  const { settings } = resume;
  const pair = getFontPair(settings.fontPair);
  const head = FONT_FAMILIES[pair.heading];
  const body = FONT_FAMILIES[pair.body];
  const p = paletteFor(settings.accent);
  return {
    "--rf-accent": p.accent,
    "--rf-accent-ink": p.accentInk,
    "--rf-accent-soft": p.accentSoft,
    "--rf-on-accent": p.onAccent,
    "--rf-on-accent-muted": p.onAccentMuted,
    "--rf-on-accent-rule": p.onAccentRule,
    "--rf-font-head": `"${head.css}", ${head.fallback}`,
    "--rf-font-body": `"${body.css}", ${body.fallback}`,
    "--rf-size": `${(geo.fontPx * pair.scale).toFixed(3)}px`,
    "--rf-lh": String(settings.lineHeight),
    "--rf-m": `${geo.margin.toFixed(2)}px`,
  } as CSSProperties;
}

export interface ResumePagesProps {
  resume: Resume;
  /** Visual scale of the pages. Layout always happens at full size. */
  zoom?: number;
  className?: string;
  onPageCount?: (count: number) => void;
  /** Render only the first pages (used for thumbnails). */
  maxPages?: number;
}

/**
 * Renders a resume as real, fixed-size pages. Every block is first laid out in
 * a hidden measuring copy at the exact column width; the measured heights then
 * decide which page each block lands on.
 */
export function ResumePages({ resume, zoom = 1, className, onPageCount, maxPages }: ResumePagesProps) {
  const spec = TEMPLATE_SPECS[resume.settings.template];
  const lang = useLocale();
  const dir = rtl() ? "rtl" : "ltr";
  const built = useMemo(() => buildBlocks(resume, spec), [resume, spec, lang]);
  const geo = useMemo(
    () => geometryFor(resume.settings, spec, built.side.length > 0),
    [resume.settings, spec, built.side.length],
  );
  const vars = useMemo(() => cssVars(resume, geo), [resume, geo]);
  const em = geo.fontPx * getFontPair(resume.settings.fontPair).scale;

  const measureRef = useRef<HTMLDivElement>(null);
  const [pagination, setPagination] = useState<Pagination | null>(null);

  const measure = useCallback(() => {
    const root = measureRef.current;
    if (!root) return;
    const heights = new Map<string, number>();
    root.querySelectorAll<HTMLElement>("[data-bk]").forEach((el) => {
      heights.set(el.dataset.bk as string, el.getBoundingClientRect().height);
    });
    const bandEl = root.querySelector<HTMLElement>("[data-band]");
    const bandHeight = bandEl ? bandEl.getBoundingClientRect().height : 0;
    const firstTop = bandHeight > 0 ? bandHeight + geo.bandGap : geo.top;
    const availFirst = geo.height - firstTop - geo.bottom;
    const availRest = geo.height - geo.top - geo.bottom;
    const run = (col: "main" | "side", blocks: Block[]) =>
      paginate(
        blocks.map((b) => ({
          key: b.key,
          gap: b.gap * em,
          keep: Boolean(b.keep),
          height: heights.get(`${col}/${b.key}`) ?? 0,
        })),
        availFirst,
        availRest,
      );
    const main = run("main", built.main);
    const side = run("side", built.side);
    const signature = JSON.stringify([Math.round(bandHeight * 10), main, side]);
    setPagination((prev) => (prev && prev.signature === signature ? prev : { signature, bandHeight, main, side }));
  }, [built, geo, em]);

  // Measuring has to happen after layout and before paint, so the pages never
  // flash with the previous page breaks.
  useLayoutEffect(() => {
    measure();
  }, [measure, vars]);

  // Web fonts change every line break when they arrive.
  useEffect(() => {
    const fonts = document.fonts;
    fonts.addEventListener("loadingdone", measure);
    void fonts.ready.then(measure);
    return () => fonts.removeEventListener("loadingdone", measure);
  }, [measure]);

  const pageCount = Math.max(1, pagination?.main.length ?? 1, pagination?.side.length ?? 1);
  useEffect(() => {
    onPageCount?.(pageCount);
  }, [onPageCount, pageCount]);

  const rootClass = `rf-root rf-t-${resume.settings.template}`;
  const bandHeight = built.band ? (pagination?.bandHeight ?? 0) : 0;

  const pageBlocks = (col: "main" | "side", blocks: Block[], page: number): Block[] => {
    const pages = col === "main" ? pagination?.main : pagination?.side;
    if (!pages) return page === 0 ? blocks : [];
    const known = new Set(pages.flat());
    const keys = new Set(pages[page] ?? []);
    // Blocks that are not paginated yet (one frame at most) stay on the last page.
    return blocks.filter((b) => keys.has(b.key) || (!known.has(b.key) && page === pageCount - 1));
  };

  return (
    <div className={className ? `rf-pages ${className}` : "rf-pages"}>
      <div ref={measureRef} translate="no" lang={lang} dir={dir} className={`${rootClass} rf-measure`} style={vars} aria-hidden="true">
        {built.band ? (
          <div data-band style={{ width: geo.width }} className="rf-band">
            {built.band}
          </div>
        ) : null}
        {geo.columns.map((col) => (
          <div key={col.key} className={`rf-col-${col.key}`} style={{ width: col.width }}>
            {(col.key === "main" ? built.main : built.side).map((b) => (
              <div key={b.key} data-bk={`${col.key}/${b.key}`} className="rf-block" style={{ paddingTop: b.gap * em }}>
                {b.node}
              </div>
            ))}
          </div>
        ))}
      </div>

      {Array.from({ length: Math.min(pageCount, maxPages ?? pageCount) }, (_, page) => {
        const top = page === 0 && bandHeight > 0 ? bandHeight + geo.bandGap : geo.top;
        return (
          <div key={page} className="rf-sheet" style={{ width: geo.width * zoom, height: geo.height * zoom }}>
            <div
              translate="no" lang={lang} dir={dir} className={`${rootClass} rf-page`}
              data-rf-page={page + 1}
              style={{
                ...vars,
                width: geo.width,
                height: geo.height,
                transform: zoom === 1 ? undefined : `scale(${zoom})`,
              }}
            >
              {geo.sideBg ? <div className="rf-side-bg" style={{ insetInlineStart: geo.sideBg.x, width: geo.sideBg.width }} /> : null}
              {page === 0 && built.band ? <div className="rf-band rf-band-page">{built.band}</div> : null}
              {geo.columns.map((col) => (
                <div key={col.key} className={`rf-col rf-col-${col.key}`} style={{ insetInlineStart: col.x, top, width: col.width }}>
                  {pageBlocks(col.key, col.key === "main" ? built.main : built.side, page).map((b, i) => (
                    <div key={b.key} className="rf-block" style={{ paddingTop: i === 0 ? 0 : b.gap * em }}>
                      {b.node}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
