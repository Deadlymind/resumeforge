"use client";

import { ChevronDown, ImagePlus, Plus, UserRound, X } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef } from "react";
import { t } from "@/i18n";
import { Menu, MenuItem } from "@/parts/Menu";
import { KIND_META, newId, newItem, newSection, SECTION_KINDS } from "@/resume/defaults";
import { ops } from "@/resume/ops";
import type { PhotoShape, SectionKind } from "@/resume/types";
import { takePhoto } from "./actions";
import { BASICS, useBench } from "./bench";
import { Segments, Switch, TextField } from "./fields";
import { NotesHere } from "./Notes";
import { SectionCard } from "./SectionCard";
import { SortableList } from "./Sortable";
import { useUndoToast } from "./undo";

/** A heading that opens and closes what belongs to it. */
export function Fold({ open, onToggle, lead, title, detail, tools, dimmed, children }: { open: boolean; onToggle: () => void; lead?: ReactNode; title: string; detail?: ReactNode; tools?: ReactNode; dimmed?: boolean; children: ReactNode }) {
  const body = useId();
  const root = useRef<HTMLDivElement>(null);
  const before = useRef(open);
  // Opening one closes the one above it, which can push this one out of sight.
  useEffect(() => {
    if (open && !before.current) root.current?.scrollIntoView({ block: "nearest" });
    before.current = open;
  }, [open]);
  return (
    <div ref={root} className="fold" data-open={open || undefined} data-dimmed={dimmed || undefined}>
      <div className="fold-head">
        {lead}
        <button type="button" className="fold-button" aria-expanded={open} aria-controls={open ? body : undefined} onClick={onToggle}>
          <span className="fold-title" translate="no" dir="auto">
            {title}
          </span>
          {detail && <span className="fold-detail">{detail}</span>}
          <ChevronDown className="fold-mark" size={18} strokeWidth={1.9} aria-hidden="true" />
        </button>
        {tools}
      </div>
      {open && (
        <div id={body} className="fold-body">
          {children}
        </div>
      )}
    </div>
  );
}

const SHAPES: readonly { id: PhotoShape; label: string }[] = [
  { id: "circle", label: "circle" },
  { id: "rounded", label: "rounded" },
  { id: "square", label: "square" },
];

function Photo() {
  const { resume, update } = useBench();
  const undoable = useUndoToast();
  const input = useRef<HTMLInputElement>(null);
  const { photo } = resume.basics;
  const { showPhoto, photoShape } = resume.settings;

  return (
    <div className="photo">
      <div className={`photo-frame is-${photoShape}`} data-hidden={(photo && !showPhoto) || undefined}>
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- it already has its final size
          <img src={photo} alt="Your photo" />
        ) : (
          <UserRound size={30} strokeWidth={1.4} aria-hidden="true" />
        )}
      </div>
      <div className="photo-tools">
        <input
          ref={input}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="visually-hidden"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(event) => {
            const [file] = event.target.files ?? [];
            if (file) void takePhoto(file, update);
            event.target.value = "";
          }}
        />
        <div className="row">
          <button type="button" className="btn btn-small btn-quiet" data-field="photo" onClick={() => input.current?.click()}>
            <ImagePlus size={18} strokeWidth={1.9} aria-hidden="true" />
            {photo ? "Replace photo" : "Add photo"}
          </button>
          {photo && (
            <button
              type="button"
              className="text-button"
              onClick={() => {
                update(ops.basics({ photo: "" }));
                undoable(t("Removed the photo"));
              }}
            >
              Remove
            </button>
          )}
        </div>
        {!photo && <p className="hint">Common in much of Europe and Asia. Usually left off in the US, UK and Canada.</p>}
        {photo && (
          <>
            <Switch label="Show on resume" checked={showPhoto} onChange={(on) => update(ops.settings({ showPhoto: on }))} />
            <Segments label="Photo shape" name="photo-shape" hideLabel value={photoShape} options={SHAPES} onChange={(shape) => update(ops.settings({ photoShape: shape }))} />
          </>
        )}
      </div>
    </div>
  );
}

function Basics() {
  const { resume, update, goTo } = useBench();
  const undoable = useUndoToast();
  const { basics } = resume;
  const set = (field: "name" | "headline" | "email" | "phone" | "location" | "website") => (value: string) => update(ops.basics({ [field]: value }), `basics.${field}`);
  const addLink = () => {
    const empty = basics.links.find((link) => !link.label.trim() && !link.url.trim());
    const id = empty?.id ?? newId();
    if (!empty) update(ops.addLink(id));
    if (id === "") goTo({ panel: "write", section: BASICS, field: `basics.${id}.label` });
  };
  const removeLink = (id: string, title: string) => {
    update(ops.removeLink(id));
    if (title) undoable(t("Removed “{title}”", { title }));
  };
  return (
    <>
      <TextField field="basics.name" label="Full name" value={basics.name} placeholder="Amelia Hartwell" autoComplete="name" onChange={set("name")} wide />
      <TextField field="basics.headline" label="Professional title" value={basics.headline} placeholder="Senior Product Designer" softLimit={70} onChange={set("headline")} wide />
      <TextField field="basics.email" label="Email" type="email" value={basics.email} placeholder="you@example.com" autoComplete="email" onChange={set("email")} wide />
      <TextField field="basics.phone" label="Phone" type="tel" value={basics.phone} placeholder="+44 20 7946 0321" autoComplete="tel" onChange={set("phone")} />
      <TextField field="basics.location" label="Location" value={basics.location} placeholder="Bristol, United Kingdom" onChange={set("location")} />
      <TextField field="basics.website" label="Website" type="url" value={basics.website} placeholder="yourname.com" autoComplete="url" onChange={set("website")} wide />
      <NotesHere of={(note) => !note.source.section} />
      <fieldset className="links">
        <legend className="label">Other links</legend>
        {basics.links.map((link) => (
          <div key={link.id} className="link-row">
            <input className="control" aria-label="Link label" translate="no" dir="auto" data-field={`basics.${link.id}.label`} value={link.label} placeholder="LinkedIn" autoComplete="off" onChange={(event) => update(ops.patchLink(link.id, { label: event.target.value }), `${link.id}.label`)} />
            <input className="control" aria-label="Link address" translate="no" dir="auto" inputMode="url" data-field={`basics.${link.id}`} value={link.url} placeholder="linkedin.com/in/you" autoComplete="off" onChange={(event) => update(ops.patchLink(link.id, { url: event.target.value }), `${link.id}.url`)} />
            <button type="button" className="icon-button" aria-label="Remove link" title="Remove link" onClick={() => removeLink(link.id, link.label.trim() || link.url.trim())}>
              <X size={18} strokeWidth={1.9} aria-hidden="true" />
            </button>
          </div>
        ))}
        <button type="button" className="text-button add" onClick={addLink}>
          <Plus size={18} strokeWidth={2} aria-hidden="true" />
          Add link
        </button>
      </fieldset>
      <Photo />
    </>
  );
}

/** Everything that stands on the paper, in its order. */
export function WritePanel() {
  const { resume, update, open, setOpen, goTo } = useBench();
  const toggle = (id: string, only?: string) =>
    // Where there is one entry, it opens with its section, until somebody closes it.
    setOpen((now) => ({ section: now.section === id ? null : id, items: only && !(id in now.items) ? { ...now.items, [id]: only } : now.items }));

  const add = (kind: SectionKind) => {
    const entry = newItem({ id: newId() });
    const section = newSection(kind, { items: [entry] });
    update(ops.addSection(kind, section));
    const first = KIND_META[kind].fields.title ? "title" : "text";
    goTo({ panel: "write", section: section.id, item: entry.id, field: `${entry.id}.${first}` });
  };

  return (
    <div className="write">
      <div data-place="header">
        <Fold open={open.section === BASICS} onToggle={() => toggle(BASICS)} title={t("Personal details")}>
          <Basics />
        </Fold>
      </div>
      <SortableList ids={resume.sections.map((section) => section.id)} onMove={(from, to) => update(ops.moveSection(from, to))}>
        {resume.sections.map((section, i) => (
          <SectionCard key={section.id} section={section} index={i} onToggle={() => toggle(section.id, section.items.length === 1 ? section.items[0]?.id : undefined)} />
        ))}
      </SortableList>
      <Menu
        className="text-button add add-section"
        button={
          <>
            <Plus size={18} strokeWidth={2} aria-hidden="true" />
            Add section
          </>
        }
      >
        {SECTION_KINDS.map((kind) => (
          <MenuItem key={kind} note={KIND_META[kind].description} onSelect={() => add(kind)}>
            {KIND_META[kind].label}
          </MenuItem>
        ))}
      </Menu>
    </div>
  );
}
