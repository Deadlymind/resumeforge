"use client";

import { createContext, Fragment, useContext, type ReactNode } from "react";
import { KIND_META } from "@/lib/resume/defaults";
import { t } from "@/i18n";
import { displayUrl, formatRange, hrefFor, joinList, parseInline, parseLines, splitList } from "@/lib/resume/text";
import type { Item, Resume, Section } from "@/lib/resume/types";
import type { TemplateSpec } from "./templates";

/**
 * The smallest unit the paginator moves between pages. `gap` is the space above
 * the block in em; it is dropped when the block starts a page. `keep` glues the
 * block to the one after it (a heading never ends a page on its own).
 */
export interface Block {
  key: string;
  gap: number;
  keep?: boolean;
  node: ReactNode;
}

export interface Built {
  /** Full-width header drawn above the columns on the first page. */
  band: ReactNode | null;
  main: Block[];
  side: Block[];
}

function Rich({ text }: { text: string }) {
  return (
    <>
      {parseInline(text).map((p, i) =>
        p.bold ? (
          <strong key={i} className="rf-b">
            {p.text}
          </strong>
        ) : p.italic ? (
          <em key={i} className="rf-i">
            {p.text}
          </em>
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </>
  );
}

/**
 * Addresses and URLs with line-break opportunities before "@" and "." and after
 * "/", so a long one wraps at a sensible place instead of mid-word. <wbr> adds
 * no characters, so the copied text is unchanged.
 */
function Breakable({ text }: { text: string }) {
  const parts = text.split(/(?=[@.])|(?<=\/)/);
  return (
    <>
      {parts.map((part, i) => (
        <Fragment key={i}>
          {i > 0 ? <wbr /> : null}
          {part}
        </Fragment>
      ))}
    </>
  );
}

/**
 * Whether addresses render as real links. Thumbnails turn this off, because
 * they sit inside a link themselves and anchors cannot be nested.
 */
export const ResumeLinks = createContext(true);

function Linked({ href, children }: { href?: string; children: ReactNode }) {
  const enabled = useContext(ResumeLinks);
  return href && enabled ? (
    <a href={href} target="_blank" rel="noopener noreferrer nofollow">
      {children}
    </a>
  ) : (
    <>{children}</>
  );
}

interface Contact {
  key: string;
  text: string;
  href?: string;
  breakable?: boolean;
}

function contactsOf(resume: Resume): Contact[] {
  const b = resume.basics;
  const out: Contact[] = [];
  if (b.email.trim()) out.push({ key: "email", text: b.email.trim(), href: hrefFor(b.email, "email"), breakable: true });
  if (b.phone.trim()) out.push({ key: "phone", text: b.phone.trim(), href: hrefFor(b.phone, "phone") });
  if (b.location.trim()) out.push({ key: "location", text: b.location.trim() });
  if (b.website.trim()) out.push({ key: "website", text: displayUrl(b.website), href: hrefFor(b.website), breakable: true });
  for (const l of b.links) {
    if (l.url.trim()) out.push({ key: l.id, text: displayUrl(l.url), href: hrefFor(l.url), breakable: true });
  }
  return out;
}

function Photo({ resume }: { resume: Resume }) {
  const { basics, settings } = resume;
  if (!settings.showPhoto || !basics.photo) return null;
  // A data URL that is already sized for print; next/image has nothing to optimise here.
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={`rf-photo rf-photo-${settings.photoShape}`} src={basics.photo} alt="" />;
}

function ContactList({ contacts }: { contacts: Contact[] }) {
  if (!contacts.length) return null;
  return (
    <div className="rf-contacts">
      {contacts.map((c) => (
        <div key={c.key} dir={c.key === "location" ? "auto" : "ltr"} className="rf-contact">
          <Linked href={c.href}>{c.breakable ? <Breakable text={c.text} /> : c.text}</Linked>
        </div>
      ))}
    </div>
  );
}

function Header({ resume, contacts, split }: { resume: Resume; contacts: Contact[] | null; split?: boolean }) {
  const b = resume.basics;
  return (
    <div className="rf-header">
      <Photo resume={resume} />
      <div className="rf-header-text">
        {b.name.trim() ? <div className="rf-name">{b.name.trim()}</div> : null}
        {b.headline.trim() ? <div className="rf-headline">{b.headline.trim()}</div> : null}
        {contacts && !split ? <ContactList contacts={contacts} /> : null}
      </div>
      {contacts && split ? <ContactList contacts={contacts} /> : null}
    </div>
  );
}

function SectionTitle({ title }: { title: string }) {
  return (
    <div className="rf-stitle">
      <span className="rf-stitle-mark" />
      <span className="rf-stitle-text">{title}</span>
      <span className="rf-stitle-rule" />
    </div>
  );
}

function EntryHead({ item, resume, spec, narrow }: { item: Item; resume: Resume; spec: TemplateSpec; narrow: boolean }) {
  const dates = formatRange(item, resume.settings.dateFormat);
  const title = item.title.trim();
  const sub = item.subtitle.trim();
  const loc = item.location.trim();
  const url = item.url.trim();
  const link = url ? (
    <div className="rf-elink" dir="ltr">
      <Linked href={hrefFor(url)}>
        <Breakable text={displayUrl(url)} />
      </Linked>
    </div>
  ) : null;

  if (narrow) {
    return (
      <div className="rf-ehead">
        {title ? <div className="rf-etitle">{title}</div> : null}
        {sub ? <div className="rf-esub">{sub}</div> : null}
        {loc || dates ? <div className="rf-edate">{[dates, loc].filter(Boolean).join(" · ")}</div> : null}
        {link}
      </div>
    );
  }

  if (spec.entryHead === "inline") {
    return (
      <div className="rf-ehead">
        <div className="rf-row">
          <div className="rf-eline">
            {title ? <span className="rf-etitle">{title}</span> : null}
            {sub ? <span className="rf-esub">{title ? `, ${sub}` : sub}</span> : null}
            {loc ? <span className="rf-eloc">{title || sub ? ` · ${loc}` : loc}</span> : null}
          </div>
          {dates ? <div className="rf-edate">{dates}</div> : null}
        </div>
        {link}
      </div>
    );
  }

  // Stacked: title and dates on one row, subtitle and location on the next.
  const top = title || sub;
  const second = title ? sub : "";
  return (
    <div className="rf-ehead">
      {top || dates ? (
        <div className="rf-row">
          <div className={title ? "rf-etitle" : "rf-esub"}>{top}</div>
          {dates ? <div className="rf-edate">{dates}</div> : null}
        </div>
      ) : null}
      {second || loc ? (
        <div className="rf-row">
          <div className="rf-esub">{second}</div>
          {loc ? <div className="rf-eloc">{loc}</div> : null}
        </div>
      ) : null}
      {link}
    </div>
  );
}

function isBlank(item: Item): boolean {
  return ![item.title, item.subtitle, item.location, item.start, item.end, item.url, item.text].some((v) => v.trim());
}

function lineBlocks(prefix: string, text: string, spec: TemplateSpec, gap: number, firstGap: number): Block[] {
  return parseLines(text).map((line, i) => ({
    key: `${prefix}:l${i}`,
    gap: i === 0 ? firstGap : gap,
    node:
      line.type === "bullet" ? (
        <div className="rf-bullet">
          <span className="rf-bullet-mark">{spec.bullet}</span>
          <span className="rf-bullet-text">
            <Rich text={line.text} />
          </span>
        </div>
      ) : (
        <div className="rf-para">
          <Rich text={line.text} />
        </div>
      ),
  }));
}

function sectionBlocks(section: Section, resume: Resume, spec: TemplateSpec, narrow: boolean, k: number): Block[] {
  const g = spec.gaps;
  const items = section.items.filter((i) => !i.hidden && !isBlank(i));
  const content: Block[] = [];
  const id = section.id;

  if (section.kind === "summary") {
    for (const it of items) content.push(...lineBlocks(`${id}:${it.id}`, it.text, spec, g.line * 2.2 * k, 0));
  } else if (section.kind === "skills") {
    const tags = spec.skills === "tags";
    items.forEach((it, i) => {
      const list = splitList(it.text);
      const label = it.title.trim();
      if (!label && !list.length) return;
      content.push({
        key: `${id}:${it.id}`,
        gap: i === 0 ? 0 : (narrow || tags ? g.entry * 0.75 : g.line * 2) * k,
        node: tags ? (
          <div className="rf-skill rf-skill-tags">
            {label ? <div className="rf-skill-label">{label}</div> : null}
            <div className="rf-tags">
              {list.map((s, j) => (
                <span key={j} className="rf-tag">
                  {s}
                </span>
              ))}
            </div>
          </div>
        ) : narrow ? (
          <div className="rf-skill">
            {label ? <div className="rf-skill-label">{label}</div> : null}
          <div className="rf-skill-list">{joinList(list)}</div>
          </div>
        ) : (
          <div className="rf-skill">
            {label ? <span className="rf-skill-label">{list.length ? `${label}: ` : label}</span> : null}
        <span className="rf-skill-list">{joinList(list)}</span>
          </div>
        ),
      });
    });
  } else if (section.kind === "languages") {
    const langs = items.filter((it) => it.title.trim() || it.subtitle.trim());
    if (narrow) {
      langs.forEach((it, i) =>
        content.push({
          key: `${id}:${it.id}`,
          gap: i === 0 ? 0 : g.line * 2.5 * k,
          node: (
            <div className="rf-lang">
              <span className="rf-lang-name">{it.title.trim()}</span>
              {it.subtitle.trim() ? <span className="rf-lang-level">{it.subtitle.trim()}</span> : null}
            </div>
          ),
        }),
      );
    } else if (langs.length) {
      content.push({
        key: `${id}:all`,
        gap: 0,
        node: (
          <div className="rf-inline-list">
            {langs.map((it) => (
              <div key={it.id} className="rf-lang">
                <span className="rf-lang-name">{it.title.trim()}</span>
                {it.subtitle.trim() ? <span className="rf-lang-level">{it.subtitle.trim()}</span> : null}
              </div>
            ))}
          </div>
        ),
      });
    }
  } else {
    items.forEach((it, i) => {
      const lines = lineBlocks(`${id}:${it.id}`, it.text, spec, g.line * k, g.line * 1.8 * k);
      const hasHead = [it.title, it.subtitle, it.location, it.start, it.end, it.url].some((v) => v.trim()) || it.current;
      const entryGap = i === 0 ? 0 : g.entry * k;
      if (hasHead) {
        content.push({
          key: `${id}:${it.id}:h`,
          gap: entryGap,
          keep: lines.length > 0,
          node: <EntryHead item={it} resume={resume} spec={spec} narrow={narrow} />,
        });
      } else if (lines.length) {
        lines[0] = { ...lines[0], gap: entryGap };
      }
      content.push(...lines);
    });
  }

  if (!content.length) return [];
  const title = section.title.trim() || t(KIND_META[section.kind].label);

  if (spec.gutter && !narrow) {
    return content.map((b, i) => ({
      ...b,
      gap: i === 0 ? g.section * k : b.gap,
      node: (
        <div className="rf-gut">
          <div className="rf-gut-label">{i === 0 ? title : null}</div>
          <div className="rf-gut-body">{b.node}</div>
        </div>
      ),
    }));
  }

  content[0] = { ...content[0], gap: g.title * k };
  return [{ key: `${id}:t`, gap: g.section * k, keep: true, node: <SectionTitle title={title} /> }, ...content];
}

/** Turns a resume into the header and the ordered blocks of each column. */
export function buildBlocks(resume: Resume, spec: TemplateSpec): Built {
  const k = resume.settings.spacing;
  const contacts = contactsOf(resume);
  const hasIdentity = Boolean(resume.basics.name.trim() || resume.basics.headline.trim());
  const hasPhoto = resume.settings.showPhoto && Boolean(resume.basics.photo);
  const twoCol = spec.layout !== "single";
  const main: Block[] = [];
  const side: Block[] = [];
  let band: ReactNode | null = null;

  if (spec.header === "band") {
    if (hasIdentity || contacts.length || hasPhoto) band = <Header resume={resume} contacts={contacts} />;
  } else if (spec.header === "sidebar") {
    if (hasIdentity) main.push({ key: "header", gap: 0, node: <Header resume={{ ...resume, basics: { ...resume.basics, photo: "" } }} contacts={null} /> });
    if (hasPhoto) side.push({ key: "photo", gap: 0, node: <div className="rf-side-photo"><Photo resume={resume} /></div> });
    if (contacts.length) {
      side.push({ key: "contact:t", gap: spec.gaps.section * k, keep: true, node: <SectionTitle title={t("Contact")} /> });
      side.push({ key: "contact", gap: spec.gaps.title * k, node: <ContactList contacts={contacts} /> });
    }
  } else if (hasIdentity || contacts.length || hasPhoto) {
    main.push({ key: "header", gap: 0, node: <Header resume={resume} contacts={contacts} split={spec.header === "split"} /> });
  }

  for (const section of resume.sections) {
    if (section.hidden) continue;
    const inSide = twoCol && section.sidebar;
    (inSide ? side : main).push(...sectionBlocks(section, resume, spec, inSide, k));
  }
  return { band, main, side };
}
