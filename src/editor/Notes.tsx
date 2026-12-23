"use client";

import { X } from "lucide-react";
import { type RefObject, useLayoutEffect, useRef } from "react";
import { plural, t } from "@/i18n";
import type { Note } from "@/resume/notes";
import { blocksOf } from "@/resume/outline";
import { BASICS, placeOf, useBench } from "./bench";
import { useUndoToast } from "./undo";

/** What a note says, what can be done about it, and a way to put it aside. */
function NoteText({ note, link }: { note: Note; link?: boolean }) {
  const { update, outline, goTo, fit } = useBench();
  const undoable = useUndoToast();
  const block = blocksOf(outline).find((one) => one.key === note.block);
  const open = () => goTo(note.field ? { panel: "write", section: BASICS, field: `basics.${note.field}` } : block ? placeOf(block, block.role === "entry" ? "dates" : "text") : { panel: "write", section: BASICS, field: "basics.name" });
  return (
    <>
      {link ? (
        // The whole note leads to the field it is about.
        <button type="button" className="note-text" data-user-content="" onClick={open}>
          {note.text}
        </button>
      ) : (
        <span className="note-text" data-user-content="">
          {note.text}
        </span>
      )}
      {note.action && (
        <button
          type="button"
          className="text-button"
          translate="no"
          onClick={() => {
            const { action } = note;
            if (action && "fit" in action) fit(action.fit);
            else if (action) update(action.recipe);
          }}
        >
          {note.action.label}
        </button>
      )}
      <button
        type="button"
        className="note-away"
        aria-label="Hide this note"
        title="Hide this note"
        onClick={() => {
          update((resume) => ({ ...resume, quiet: [...resume.quiet, note.id] }));
          undoable(t("Note hidden"));
        }}
      >
        <X size={15} strokeWidth={2} aria-hidden="true" />
      </button>
    </>
  );
}

/** The notes of one part of the form, where there is no room for them beside the paper. */
export function NotesHere({ of }: { of: (note: Note) => boolean }) {
  const { notes, beside } = useBench();
  const mine = beside ? [] : notes.filter(of);
  if (!mine.length) return null;
  return (
    <ul className="notes is-wide">
      {mine.map((note) => (
        <li key={note.id}>
          <NoteText note={note} />
        </li>
      ))}
    </ul>
  );
}

function HiddenNotes() {
  const { resume, update } = useBench();
  if (!resume.quiet.length) return null;
  return (
    <button type="button" className="text-button notes-back" onClick={() => update((now) => ({ ...now, quiet: now.quiet.slice() }))}>
      {plural(resume.quiet.length, "Show {count} hidden note", "Show {count} hidden notes")}
    </button>
  );
}

/** The notes in the margin, each as close as possible to the line it is about. */
export function MarginNotes({ paper, onPoint }: { paper: RefObject<HTMLElement | null>; onPoint: (block: string | null) => void }) {
  const { notes } = useBench();
  const list = useRef<HTMLUListElement>(null);

  // After every change of the page: a line more at the top moves all notes below it.
  useLayoutEffect(() => {
    const column = list.current;
    if (!column) return;
    const origin = column.getBoundingClientRect().top;
    const rows = [...column.children].map((element) => {
      const row = element as HTMLElement;
      const block = paper.current?.querySelector(`[data-bk="${CSS.escape(row.dataset.block ?? "")}"]`);
      return { row, wanted: (block?.getBoundingClientRect().top ?? origin) - origin };
    });
    let free = 0;
    for (const { row, wanted } of rows.sort((a, b) => a.wanted - b.wanted)) {
      const top = Math.max(free, wanted);
      row.style.top = `${top}px`;
      free = top + row.offsetHeight + 16;
    }
    column.style.height = `${free}px`;
  });

  return (
    <aside className="margin" aria-label="Notes">
      <ul ref={list} className="margin-notes">
        {notes.map((note) => (
          <li key={note.id} data-block={note.block} onPointerEnter={() => onPoint(note.block)} onPointerLeave={() => onPoint(null)} onFocus={() => onPoint(note.block)} onBlur={() => onPoint(null)}>
            <NoteText note={note} link />
          </li>
        ))}
      </ul>
      <HiddenNotes />
    </aside>
  );
}

/** All notes as a list below the paper, for small screens. */
export function NotesBelow() {
  const { notes } = useBench();
  return (
    <section className="notes-below">
      {notes.length > 0 && (
        <>
          <h2>Notes</h2>
          <ul className="notes">
            {notes.map((note) => (
              <li key={note.id}>
                <NoteText note={note} link />
              </li>
            ))}
          </ul>
        </>
      )}
      <HiddenNotes />
    </section>
  );
}
