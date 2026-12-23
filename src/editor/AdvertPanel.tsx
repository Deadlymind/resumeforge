"use client";

import { Check, Columns2, Files, Plus, X } from "lucide-react";
import { type FormEvent, useId, useState } from "react";
import { locale, plural, t } from "@/i18n";
import type { Term } from "@/resume/advert";
import { KIND_META, newItem, newSection, NO_JOB } from "@/resume/defaults";
import { ops } from "@/resume/ops";
import { blocksOf } from "@/resume/outline";
import { useStore } from "@/resume/store";
import type { Resume } from "@/resume/types";
import { useBench } from "./bench";
import { TextArea, TextField } from "./fields";
import { duplicate } from "./start";
import { useUndoToast } from "./undo";

const nameOfSection = (resume: Resume, id?: string): string => {
  const section = resume.sections.find((one) => one.id === id);
  return section ? section.title.trim() || t(KIND_META[section.kind].label) : t("Personal details");
};

/** "budget planning" with a capital letter where the other skills have one. Names such as "iOS" stay as they are. */
const written = (term: string, like: string): string => (/^\p{Lu}/u.test(like) && term === term.toLowerCase() ? term.charAt(0).toLocaleUpperCase(locale()) + term.slice(1) : term);

/** Puts a word behind the other skills. Without a section for them there is a new one. `shown` is the resume in the words of the page. */
export function addSkill(term: string, shown: Resume): (resume: Resume) => Resume {
  const section = shown.sections.find((one) => one.kind === "skills" && !one.hidden);
  const last = section?.items.filter((item) => !item.hidden).at(-1);
  if (!section) return ops.addSection("skills", newSection("skills", { items: [newItem({ text: term })] }));
  if (!last) return ops.addItem(section.id, newItem({ text: term }));
  const text = last.text.replace(/[\s,;]+$/, "");
  return ops.patchItem(section.id, last.id, { text: text ? `${text}, ${written(term, text)}` : term });
}

function OwnTerm() {
  const { resume, update } = useBench();
  const [text, setText] = useState("");
  const id = useId();
  const add = (event: FormEvent) => {
    event.preventDefault();
    const term = text.trim();
    if (!term) return;
    // Somebody who asks for a word wants to see it, also one that was left out before.
    update(ops.job({ added: [...resume.job.added.filter((one) => one !== term), term], ignored: resume.job.ignored.filter((one) => one !== term) }));
    setText("");
  };
  return (
    <form className="own-term" onSubmit={add}>
      <label htmlFor={id}>Look for another word</label>
      <div className="with-button">
        <input id={id} className="control" translate="no" dir="auto" autoComplete="off" maxLength={80} value={text} onChange={(event) => setText(event.target.value)} />
        <button type="submit" className="btn btn-small btn-quiet">
          Look for it
        </button>
      </div>
    </form>
  );
}

interface AdvertProps {
  terms: readonly Term[];
  /** Shows a block on the paper. */
  onShow: (block: string) => void;
  onCompare: () => void;
}

/** Holds a job advert against the resume, word by word. Only lists and counting, and it says so. */
export function AdvertPanel({ terms, onShow, onCompare }: AdvertProps) {
  const { raw, resume, outline, update, goTo } = useBench();
  const undoable = useUndoToast();
  const { job } = resume;
  const missing = terms.filter((term) => !term.places.length);
  const found = terms.filter((term) => term.places.length);
  const blocks = new Map(blocksOf(outline).map((block) => [block.key, block]));
  const many = (useStore()?.resumes.length ?? 0) > 1;

  const leaveOut = (term: Term) => {
    update(ops.job(term.added ? { added: job.added.filter((one) => one !== term.text) } : { ignored: [...job.ignored, term.text] }));
    undoable(t("Left out “{term}”", { term: term.text }));
  };
  const add = (term: Term) => {
    const section = resume.sections.find((one) => one.kind === "skills" && !one.hidden);
    update(addSkill(term.text, resume));
    undoable(t("Added “{term}” to {section}", { term: term.text, section: section ? nameOfSection(resume, section.id) : t(KIND_META.skills.label) }));
  };

  return (
    <div className="advert-panel">
      <TextField field="job.company" label="Company" value={job.company} onChange={(company) => update(ops.job({ company }), "job.company")} />
      <TextField field="job.role" label="Job title" value={job.role} onChange={(role) => update(ops.job({ role }), "job.role")} />
      <TextArea field="job.advert" kind="list" rows={7} label="Job advert" hint="Paste the whole text. It is compared on your device and sent to nobody." value={job.advert} onChange={(advert) => update(ops.job({ advert }), "job.advert")} />

      <div className="terms is-wide">
        <p className="terms-count" role="status">
          {terms.length ? plural(terms.length, "{have} of {count} term is in the resume", "{have} of {count} terms are in the resume", { have: found.length }) : t("No terms found yet. Paste an advert, or write one skill on each line.")}
        </p>
        {missing.length > 0 && (
          <>
            <h3>Missing</h3>
            <p className="hint">Add a word only if it is true. An advert may also mean something your resume says in other words.</p>
            <ul className="terms-list">
              {missing.map((term) => (
                <li key={term.id}>
                  <span className="terms-word" data-user-content="" dir="auto">
                    {term.text}
                  </span>
                  <button type="button" className="text-button" aria-label={t("Add “{term}” to the skills", { term: term.text })} onClick={() => add(term)}>
                    <Plus size={17} strokeWidth={2.2} aria-hidden="true" />
                    <span>Add to skills</span>
                  </button>
                  <button type="button" className="icon-button" aria-label={t("Leave out “{term}”", { term: term.text })} title={t("Leave out")} onClick={() => leaveOut(term)}>
                    <X size={17} strokeWidth={2} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        {found.length > 0 && (
          <>
            <h3>In your resume</h3>
            <ul className="terms-list">
              {found.map((term) => (
                <li key={term.id}>
                  <button type="button" className="terms-found" onClick={() => onShow(term.places[999]?.block ?? "")}>
                    <Check size={17} strokeWidth={2.4} aria-hidden="true" />
                    <span className="terms-word" data-user-content="" dir="auto">
                      {term.text}
                    </span>
                    <span className="terms-where" data-user-content="">
                      {[...new Set(term.places.map((place) => nameOfSection(resume, blocks.get(place.block)?.source.section)))].join(", ")}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        <OwnTerm />
        {job.ignored.length > 0 && (
          <button type="button" className="text-button" onClick={() => update(ops.job({ ignored: [] }))}>
            {plural(job.ignored.length, "Show {count} word you left out", "Show {count} words you left out")}
          </button>
        )}
      </div>

      <section className="versions is-wide">
        <h3>One version for each job</h3>
        <p className="hint">Duplicate this resume, fit it to the next advert, and see later what is different.</p>
        <div className="row">
          <button
            type="button"
            className="btn btn-small btn-quiet"
            onClick={() => {
              if (duplicate(raw, NO_JOB)) goTo({ panel: "advert", field: "job.company" });
            }}
          >
            <Files size={18} strokeWidth={1.9} aria-hidden="true" />
            Duplicate for another job
          </button>
          {many && (
            <button type="button" className="btn btn-small btn-quiet" onClick={onCompare}>
              <Columns2 size={18} strokeWidth={1.9} aria-hidden="true" />
              Compare…
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
