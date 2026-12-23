import { createContext, Fragment, type ReactNode, useContext } from "react";
import type { Design } from "@/resume/designs";
import type { Block, Part } from "@/resume/outline";
import { type Inline, leaning } from "@/resume/text";
import type { PhotoShape } from "@/resume/types";
import { type Mark, MarksContext, markKey } from "./marks";

/**
 * Whether addresses are links. They are in the PDF and on printed paper. On the screen a click on the
 * paper opens the field, and nobody wants to tab through six links to get past it.
 */
export const LinksContext = createContext(false);

/** What all words on a sheet share: which way its lines run, and what stands between two words in a row. */
export const PaperContext = createContext<{ dir: "ltr" | "rtl"; comma: string }>({ dir: "ltr", comma: ", " });

/** Long addresses wrap before an "@" or a dot and after a slash. <wbr> adds no character, so a copied address is whole. */
function Address({ text }: { text: string }) {
  return text.split(/(?=[@.])|(?<=\/)/).map((piece, i) => (
    <Fragment key={i}>
      {i > 0 && <wbr />}
      {piece}
    </Fragment>
  ));
}

/** Where the last few words of a paragraph begin. They stay together, so that no line at its end holds only "for it". */
function lastWords(text: string): number {
  let count = 0;
  for (const { index } of [...text.matchAll(/\S+/g)].reverse()) {
    const length = text.length - index;
    count += 1;
    if (length > 18 || !index) return text.length;
    if (length >= 12 && count > 1) return index;
  }
  return text.length;
}

/** The words of a part. A sentence in Arabic runs from right to left on an English page as well, and the other way round. */
function Words(words: { block: string; part: Part }) {
  const { dir } = useContext(PaperContext);
  const own = words.part.address ? null : leaning(words.part.text);
  return own && own === dir ? (
    <span dir={own}>
      <Runs {...words} />
    </span>
  ) : (
    <Runs {...words} />
  );
}

/** With bold and italic words, and with whatever is marked on the paper. */
function Runs({ block, part }: { block: string; part: Part }) {
  const marks = useContext(MarksContext).get(markKey(block, part.id)) ?? [];
  if (part.address) return <Address text={part.text} />;
  const last = part.id === "text" ? lastWords(part.text) : part.text.length;
  if (!marks.length && !part.runs && part.id !== "list" && last === part.text.length) return part.text;
  const runs: (Inline & { from: number; to: number })[] = [];
  for (const run of part.runs ?? [{ text: part.text }]) {
    const from = runs.at(-1)?.to ?? 0;
    runs.push({ ...run, from, to: from + run.text.length });
  }
  // A skill of two words is not divided between two lines, as long as there is another place to divide the list.
  const items = part.id === "list" ? Array.from(part.text.matchAll(/[^,،、]+[,،、]?/g), (match) => ({ from: match.index + (/^\s*/.exec(match[0])?.[0].length ?? 0), to: match.index + match[0].length })) : [];
  const edges = [...new Set([0, last, part.text.length, ...items.flatMap(({ from, to }) => [from, to]), ...runs.flatMap(({ from, to }) => [from, to]), ...marks.flatMap(({ from, to }) => [from, to])])].filter((edge) => edge <= part.text.length).sort((a, b) => a - b);
  const piece = (from: number) => {
    const to = edges[edges.indexOf(from) + 1] as number;
    const run = runs.find((one) => one.from <= from && one.to >= to);
    let node: ReactNode = part.text.slice(from, to);
    for (const mark of marks) if (mark.from <= from && mark.to >= to) node = <Marked mark={mark}>{node}</Marked>;
    if (run?.italic) node = <em>{node}</em>;
    if (run?.bold) node = <strong>{node}</strong>;
    return <Fragment key={from}>{node}</Fragment>;
  };
  const starts = edges.slice(0, -1);
  if (last < part.text.length)
    return (
      <>
        {starts.filter((start) => start < last).map(piece)}
        <span className="rf-item">{starts.filter((start) => start >= last).map(piece)}</span>
      </>
    );
  if (!items.length) return starts.map(piece);
  return items.map(({ from, to }, i) => (
    <Fragment key={from}>
      {i > 0 && " "}
      <span className="rf-item">{starts.filter((start) => start >= from && start < to).map(piece)}</span>
    </Fragment>
  ));
}

function Marked({ mark, children }: { mark: Mark; children: ReactNode }) {
  if (mark.kind !== "seen") return <span className={`rf-${mark.kind}`}>{children}</span>;
  return (
    <span className="rf-seen" data-word={mark.index} style={{ "--i": mark.index } as React.CSSProperties}>
      {children}
    </span>
  );
}

function Text({ block, part, className, before = "" }: { block: Block; part?: Part; className?: string; before?: string }) {
  const links = useContext(LinksContext);
  if (!part) return null;
  const words = <Words block={block.key} part={part} />;
  return (
    <span className={className} dir={part.address ? "ltr" : undefined} data-part-id={part.id}>
      {before}
      {links && part.href ? <a href={part.href}>{words}</a> : words}
    </span>
  );
}

const partOf = (block: Block, id: string) => block.parts.find((part) => part.id === id);

function Photo({ block, shape }: { block: Block; shape: PhotoShape }) {
  const photo = partOf(block, "photo");
  // The picture already has its final size, there is nothing for next/image to do.
  // eslint-disable-next-line @next/next/no-img-element
  return photo ? <img className={`rf-photo rf-${shape}`} src={photo.text} alt="" /> : null;
}

const CONTACTS = new Set(["photo", "name", "headline"]);
function Contacts({ block }: { block: Block }) {
  const contacts = block.parts.filter((part) => !CONTACTS.has(part.id));
  if (!contacts.length) return null;
  return (
    <div className="rf-contacts">
      {contacts.map((part) => (
        <div key={part.id}>
          <Text block={block} part={part} />
        </div>
      ))}
    </div>
  );
}

function Header({ block, design, shape }: { block: Block; design: Design; shape: PhotoShape }) {
  const name = partOf(block, "name");
  const headline = partOf(block, "headline");
  const contacts = <Contacts block={block} />;
  return (
    <div className="rf-header">
      <Photo block={block} shape={shape} />
      <div className="rf-names">
        {name && (
          <div className="rf-name" data-tag="H1" data-part-id="name">
            <Words block={block.key} part={name} />
          </div>
        )}
        {headline && (
          <div className="rf-headline" data-part-id="headline">
            <Words block={block.key} part={headline} />
          </div>
        )}
        {design.header !== "split" && contacts}
      </div>
      {design.header === "split" && contacts}
      {design.header === "centred" && (
        <div className="rf-double">
          <span />
          <span />
        </div>
      )}
    </div>
  );
}

function Entry({ block, design, narrow }: { block: Block; design: Design; narrow: boolean }) {
  const { comma } = useContext(PaperContext);
  const [title, subtitle, location, dates, url] = ["title", "subtitle", "location", "dates", "url"].map((id) => partOf(block, id));
  const link = url && (
    <div className="rf-quiet">
      <Text block={block} part={url} />
    </div>
  );
  if (narrow) {
    return (
      <div className="rf-entry">
        {title && (
          <div className="rf-title" data-tag="H3">
            <Text block={block} part={title} />
          </div>
        )}
        {subtitle && (
          <div className="rf-subtitle">
            <Text block={block} part={subtitle} />
          </div>
        )}
        {(dates || location) && (
          <div className="rf-quiet rf-facts">
            <Text block={block} part={dates} />
            <Text block={block} part={location} />
          </div>
        )}
        {link}
      </div>
    );
  }
  if (design.entry === "inline") {
    return (
      <div className="rf-entry">
        <div className="rf-row">
          <div data-tag="H3">
            <Text block={block} part={title} className="rf-title" />
            <Text block={block} part={subtitle} className="rf-subtitle" before={title ? comma : ""} />
            <Text block={block} part={location} className="rf-quiet" before={title || subtitle ? comma : ""} />
          </div>
          <Text block={block} part={dates} className="rf-quiet rf-end" />
        </div>
        {link}
      </div>
    );
  }
  // The title with the dates, then the employer with the place.
  const second = title && subtitle;
  return (
    <div className="rf-entry">
      <div className="rf-row">
        <div className={title ? "rf-title" : "rf-subtitle"} data-tag="H3">
          <Text block={block} part={title ?? subtitle} />
        </div>
        <Text block={block} part={dates} className="rf-quiet rf-end" />
      </div>
      {(second || location) && (
        <div className="rf-row">
          <div className="rf-subtitle">
            <Text block={block} part={second ? subtitle : undefined} />
          </div>
          <Text block={block} part={location} className="rf-quiet rf-end" />
        </div>
      )}
      {link}
    </div>
  );
}

function Languages({ block }: { block: Block }) {
  const names = block.parts.filter((part) => part.id.startsWith("title"));
  const levels = block.parts.filter((part) => part.id.startsWith("subtitle"));
  const ids = [...new Set(block.parts.map((part) => part.id.replace(/^(sub)?title/, "")))];
  return (
    <div className="rf-languages">
      {ids.map((id) => (
        <div key={id} className="rf-language">
          <Text block={block} part={names.find((part) => part.id === `title${id}`)} className="rf-title" />
          <Text block={block} part={levels.find((part) => part.id === `subtitle${id}`)} className="rf-quiet" />
        </div>
      ))}
    </div>
  );
}

/** One block the way its design shows it. `narrow` is the column at the side. */
export function BlockView({ block, design, shape, narrow }: { block: Block; design: Design; shape: PhotoShape; narrow: boolean }): ReactNode {
  const text = partOf(block, "text");
  switch (block.role) {
    case "header":
      return <Header block={block} design={design} shape={shape} />;
    case "photo":
      return <Photo block={block} shape={shape} />;
    case "contacts":
      return <Contacts block={block} />;
    case "heading":
      return (
        <div className="rf-heading">
          <span data-tag="H2">
            <Text block={block} part={partOf(block, "title")} />
          </span>
          <span className="rf-line" />
        </div>
      );
    case "entry":
      return <Entry block={block} design={design} narrow={narrow} />;
    case "bullet":
      return (
        <div className="rf-bullet" data-tag="LI">
          <span className="rf-dot">{design.bullet}</span>
          <span className="rf-point">{text && <Words block={block.key} part={text} />}</span>
        </div>
      );
    case "skills": {
      const [title, list] = [partOf(block, "title"), partOf(block, "list")];
      return (
        <div className="rf-skills">
          <Text block={block} part={title} className="rf-title" />
          {title && list && !narrow && ": "}
          <Text block={block} part={list} className="rf-list" />
        </div>
      );
    }
    case "languages":
      return <Languages block={block} />;
    case "to":
    case "closing":
      return (
        <div className={`rf-${block.role}`}>
          {block.parts.map((part) => (
            <div key={part.id} className={part.id === "name" ? "rf-sign" : undefined}>
              <Text block={block} part={part} />
            </div>
          ))}
        </div>
      );
    default:
      return <div className={`rf-${block.role}`}>{text && <Words block={block.key} part={text} />}</div>;
  }
}
