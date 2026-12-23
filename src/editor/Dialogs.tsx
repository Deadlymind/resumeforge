"use client";

import { type FormEvent, useId, useMemo, useState } from "react";
import { t } from "@/i18n";
import { toast } from "@/kit";
import { Dialog } from "@/parts/Dialog";
import { compare, type Piece } from "@/resume/compare";
import { documentName } from "@/resume/presentation";
import { store, useStore } from "@/resume/store";
import { useBench } from "./bench";

interface WindowProps {
  onClose: () => void;
}

export function RenameWindow({ onClose }: WindowProps) {
  const { resume, update } = useBench();
  const [name, setName] = useState(resume.name);
  const id = useId();
  const form = `${id}-form`;
  const rename = (event: FormEvent) => {
    event.preventDefault();
    const next = name.trim();
    // From now on it is somebody's own name, and no longer one that follows the language of the page.
    if (next && next !== resume.name) update((now) => ({ ...now, name: next, builtIn: undefined }));
    onClose();
  };
  return (
    <Dialog
      title="Rename resume"
      onClose={onClose}
      footer={
        <>
          <button type="submit" form={form} className="btn btn-main btn-small" disabled={!name.trim()}>
            Rename
          </button>
          <button type="button" className="btn btn-small" onClick={onClose}>
            Cancel
          </button>
        </>
      }
    >
      <form id={form} className="field" onSubmit={rename}>
        <label htmlFor={id}>Name</label>
        <input id={id} className="control" autoFocus translate="no" dir="auto" autoComplete="off" maxLength={120} value={name} onFocus={(event) => event.target.select()} onChange={(event) => setName(event.target.value)} aria-describedby={`${id}-hint`} />
        <p className="hint" id={`${id}-hint`}>
          This name is only used in your resume list. It is not printed.
        </p>
      </form>
    </Dialog>
  );
}

export function DeleteWindow({ onClose }: WindowProps) {
  const { id, name } = useBench().resume;
  return (
    <Dialog
      title={t("Delete “{name}”?", { name })}
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            className="btn btn-main btn-small"
            onClick={() => {
              const back = store.remove(id);
              onClose();
              toast(t("Deleted “{name}”", { name }), { action: { label: t("Bring it back"), onClick: back }, duration: 20_000 });
            }}
          >
            Delete
          </button>
          <button type="button" className="btn btn-small" onClick={onClose}>
            Keep it
          </button>
        </>
      }
    >
      <p>This removes the resume from this browser, with its cover letter. Export it as JSON first if you might want it back one day.</p>
    </Dialog>
  );
}

function Line({ pieces }: { pieces: readonly Piece[] }) {
  return (
    <>
      {pieces.map((piece, i) => (piece.in === "both" ? <span key={i}>{piece.text}</span> : piece.in === "old" ? <del key={i}>{piece.text}</del> : <ins key={i}>{piece.text}</ins>))}
    </>
  );
}

/** Two resumes side by side in one text: what is only in the other one, and what is only in this one. */
export function CompareWindow({ onClose }: WindowProps) {
  const { resume } = useBench();
  const all = useStore()?.resumes ?? [];
  const others = all.filter((one) => one.id !== resume.id);
  const [chosen, setChosen] = useState<string | null>(null);
  const id = useId();
  // A copy stands right behind the resume it was made from.
  const other = others.find((one) => one.id === chosen) ?? all[all.findIndex((one) => one.id === resume.id) - 1] ?? others[0];
  const result = useMemo(() => other && compare(other, resume), [other, resume]);
  if (!other || !result) return null;
  return (
    <Dialog title="Compare two versions" onClose={onClose} wide>
      <div className="compare-with field">
        <label htmlFor={id}>{t("“{name}” compared with", { name: resume.name })}</label>
        <select id={id} className="control" data-user-content="" value={other.id} onChange={(event) => setChosen(event.target.value)}>
          {others.map((one) => (
            <option key={one.id} value={one.id}>
              {documentName(one)}
            </option>
          ))}
        </select>
      </div>
      {result.same ? (
        <p className="compare-same">The words and the design are the same in both.</p>
      ) : (
        <>
          <p className="compare-key" data-user-content="">
            <del>{t("Only in “{name}”", { name: documentName(other) })}</del>
            <ins>{t("Only in “{name}”", { name: resume.name })}</ins>
          </p>
          <div className="compare own-type" data-user-content="">
            {result.sections.map((section, i) => (
              <section key={i}>
                <h3>{section.title}</h3>
                {section.lines.map((line, j) => (
                  <p key={j} dir="auto" data-same={line.changed ? undefined : ""}>
                    <Line pieces={line.pieces} />
                  </p>
                ))}
              </section>
            ))}
            {result.design.length > 0 && (
              <section>
                <h3>{t("Design")}</h3>
                {result.design.map((one) => (
                  <p key={one.name}>
                    {one.name}: <del>{one.before}</del> <ins>{one.after}</ins>
                  </p>
                ))}
              </section>
            )}
          </div>
        </>
      )}
    </Dialog>
  );
}
