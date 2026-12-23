"use client";

import { Mail, Trash2 } from "lucide-react";
import { plural, t } from "@/i18n";
import { ops } from "@/resume/ops";
import { countWords, longDate, spoken, stripInline } from "@/resume/text";
import type { Letter, Resume } from "@/resume/types";
import { useBench } from "./bench";
import { TextArea, TextField } from "./fields";
import { useUndoToast } from "./undo";

/** What a letter begins with: whatever is known about the job, and the words every letter has. */
const begun = ({ job, settings }: Resume): Partial<Letter> =>
  spoken(settings, () => ({
    recipient: job.company.trim(),
    date: longDate(new Date()),
    subject: job.role.trim() ? t("Application: {role}", { role: job.role.trim() }) : "",
    greeting: t("Dear hiring team,"),
    closing: t("Kind regards,"),
  }));

export function LetterPanel() {
  const { resume, update, goTo } = useBench();
  const undoable = useUndoToast();
  const { letter } = resume;

  if (!letter)
    return (
      <div className="panel-start">
        <h2>No cover letter yet</h2>
        <p>It gets the header and the type of your resume, a page of its own and a file of its own.</p>
        <button
          type="button"
          className="btn btn-small"
          onClick={() => {
            update(ops.letter(begun(resume)));
            goTo({ panel: "letter", field: "letter.text" });
          }}
        >
          <Mail size={18} strokeWidth={1.9} aria-hidden="true" />
          Write a cover letter
        </button>
      </div>
    );

  const set = (field: keyof Letter) => (value: string) => update(ops.letter({ [field]: value }), `letter.${field}`);
  const words = countWords(stripInline(letter.text));
  return (
    <div className="letter-panel">
      <TextArea field="letter.recipient" kind="list" rows={3} label="Recipient" hint="Name, company and address, one below the other" value={letter.recipient} onChange={set("recipient")} />
      <div className="with-button is-wide">
        <TextField field="letter.date" label="Date" value={letter.date} onChange={set("date")} />
        <button type="button" className="btn btn-small btn-quiet" onClick={() => update(ops.letter({ date: spoken(resume.settings, () => longDate(new Date())) }))}>
          Today
        </button>
      </div>
      <TextField field="letter.subject" label="Subject" value={letter.subject} onChange={set("subject")} wide />
      <TextField field="letter.greeting" label="Greeting" value={letter.greeting} onChange={set("greeting")} wide />
      <TextArea
        field="letter.text"
        kind="points"
        rows={12}
        label="Letter"
        hint={words ? plural(words, "{count} word. About 250 are plenty.", "{count} words. About 250 are plenty.") : t("About 250 words are plenty. Enter starts a new paragraph.")}
        value={letter.text}
        onChange={set("text")}
      />
      <TextArea field="letter.closing" kind="list" rows={2} label="Closing" hint="Your name stands below it" value={letter.closing} onChange={set("closing")} />
      <button
        type="button"
        className="text-button is-danger is-wide"
        onClick={() => {
          update(ops.removeLetter());
          undoable(t("Removed the cover letter"));
        }}
      >
        <Trash2 size={17} strokeWidth={1.9} aria-hidden="true" />
        Remove the cover letter
      </button>
    </div>
  );
}
