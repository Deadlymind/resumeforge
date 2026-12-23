import type { CSSProperties, ReactNode } from "react";
import { paletteFor } from "@/resume/color";
import { type Column, DESIGNS, type Geometry } from "@/resume/designs";
import { facesFor, type FontFamily } from "@/resume/fonts";
import { type Block, pageNumber } from "@/resume/outline";
import type { Resume } from "@/resume/types";
import { voiceOf } from "@/resume/voice";
import { joinList, spoken } from "@/resume/text";
import { BlockView, PaperContext } from "./Blocks";
import type { Slice } from "./paginate";
import "./paper.css";

/** A length on the paper. `--u` is one CSS pixel, unless the page is drawn smaller or larger. */
export const units = (length: number): string => `calc(${Number(length.toFixed(3))} * var(--u, 1px))`;

const stack = (font: FontFamily) => `"${font.css}", "Loadout Script", ${font.fallback}`;

/** The look of a resume as CSS variables: colours, typefaces and sizes. */
export function paperStyle(resume: Resume, geometry: Geometry): CSSProperties {
  const faces = facesFor(resume);
  const colours = paletteFor(resume.settings.accent);
  return {
    "--rf-accent": colours.accent,
    "--rf-accent-ink": colours.ink,
    "--rf-rule": colours.rule,
    "--rf-on": colours.on,
    "--rf-on-muted": colours.onMuted,
    "--rf-on-rule": colours.onRule,
    "--rf-head": stack(faces.heading),
    "--rf-body": stack(faces.body),
    "--rf-leading": resume.settings.lineHeight,
    "--rf-margin": units(geometry.margin),
    fontSize: units(geometry.em),
  } as CSSProperties;
}

/** What stands between two words in a row, in the language of the resume. */
export const commaOf = (resume: Resume): string => spoken(resume.settings, () => joinList(["", ""]));

export interface Placed {
  block: Block;
  slice?: Slice;
}

interface PageProps {
  resume: Resume;
  geometry: Geometry;
  band?: Block | null;
  columns: Record<"main" | "side", readonly Placed[]>;
  /** The key of the entry or section that is being edited. */
  current?: string;
  /** The place of each block in the file. It becomes `--b`, so that a page can fade block by block. */
  order?: ReadonlyMap<string, number>;
  number?: number;
  /** All pages of the document. From two on each one says which it is. */
  count?: number;
  /** The page is part of a picture: nothing in it is read out. */
  picture?: boolean;
  style?: CSSProperties;
  children?: ReactNode;
}

const isCurrent = (block: Block, current?: string): boolean => Boolean(current) && (block.source.item === current || (block.role === "heading" && block.source.section === current) || block.key === current);

/** One sheet of paper with its blocks. It always has the size of the page; whoever shows it may scale it. */
export function Page({ resume, geometry, band, columns, current, order, number = 1, count = 1, picture, style, children }: PageProps) {
  const design = DESIGNS[resume.settings.template];
  const shape = resume.settings.photoShape;
  const { em } = geometry;
  const { language, dir } = voiceOf(resume);
  const main = geometry.columns.find((column) => column.key === "main") as Column;
  const place = (key: string) => (order ? ({ "--b": order.get(key) } as CSSProperties) : undefined);
  return (
    <PaperContext value={{ dir, comma: commaOf(resume) }}>
      <div
        className={`rf-root rf-page rf-${resume.settings.template}`}
        translate="no"
        lang={language}
        dir={dir}
        data-rf-page={number}
        aria-hidden={picture}
        style={{ ...paperStyle(resume, geometry), width: units(geometry.width), height: units(geometry.height), ...style }}
      >
        {geometry.tinted > 0 && <div className="rf-tint" style={{ width: units(geometry.tinted) }} />}
        {band && (
          <div className="rf-band" data-bk={band.key} data-current={isCurrent(band, current) || undefined} style={place(band.key)}>
            <BlockView block={band} design={design} shape={shape} narrow={false} />
          </div>
        )}
        <div className="rf-body" style={{ marginBlockStart: units(band ? geometry.bandGap : geometry.top) }}>
          {geometry.columns.map((column) => (
            <div key={column.key} className={`rf-column rf-${column.key}`} style={{ insetInlineStart: units(column.start), width: units(column.width) }}>
              {columns[column.key].map(({ block, slice }, i) => {
                const view = <BlockView block={block} design={design} shape={shape} narrow={column.key === "side"} />;
                const labelled = design.labels && column.key === "main" && block.role !== "header";
                return (
                  <div key={`${block.key}${slice?.from ?? 0}`} data-bk={block.key} data-current={isCurrent(block, current) || undefined} className={labelled ? "rf-block rf-labelled" : "rf-block"} style={{ marginBlockStart: i ? units(block.gap * em) : 0, ...place(block.key) }}>
                    {labelled && (
                      <div className="rf-label" data-tag={block.label ? "H2" : undefined}>
                        {block.label && !slice?.from ? block.label : null}
                      </div>
                    )}
                    {slice && !slice.whole ? (
                      // Only some of its lines stand on this page.
                      <div className={labelled ? "rf-part rf-beside" : "rf-part"} data-part="" style={{ height: units(slice.to - slice.from) }}>
                        <div style={{ marginBlockStart: units(-slice.from) }}>{view}</div>
                      </div>
                    ) : labelled ? (
                      <div className="rf-beside">{view}</div>
                    ) : (
                      view
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
        {count > 1 && resume.settings.pageNumbers && (
          <div className="rf-foot" data-tag="Artifact" style={{ insetInlineStart: units(main.start), width: units(main.width), height: units(geometry.bottom) }}>
            <span>{number > 1 ? resume.basics.name.trim() : ""}</span>
            <span>{pageNumber(resume, number, count)}</span>
          </div>
        )}
        {children}
      </div>
    </PaperContext>
  );
}
