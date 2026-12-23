"use client";

import { Check, ChevronDown, CircleAlert, ClipboardCopy, Columns2, Copy, Download, Ellipsis, FileDown, FilePlus2, Files, FileText, FileType, FileUp, LoaderCircle, Mail, PencilLine, Printer, Redo2, Trash2, Undo2, UserRound } from "lucide-react";
import { t } from "@/i18n";
import { SendMenu } from "@/kit";
import { Menu, MenuItem } from "@/parts/Menu";
import { documentName } from "@/resume/presentation";
import { store, useSaveStatus, useSteps, useStore } from "@/resume/store";
import type { Actions } from "./actions";
import { nameOf } from "./files";
import { useBench } from "./bench";
import { duplicate, startBlank, startSample } from "./start";

export type Window = "rename" | "delete" | "compare";

interface BarProps {
  /** The example that nobody has changed yet: nothing of it is stored. */
  example: boolean;
  actions: Actions;
  onAsk: (window: Window) => void;
  onOpenFile: () => void;
}

/** On a phone there is room for the sign only. The words are still there for everybody who has the page read aloud. */
const SAID = {
  saved: { icon: Check, text: "Saved on this device" },
  saving: { icon: LoaderCircle, text: "Saving…" },
  error: { icon: CircleAlert, text: "Not saved: browser storage is full" },
} as const;

/** Everything about the resume as a whole that is in the list, with the way to the other ones. */
function ResumeMenu({ example, actions, onAsk, onOpenFile }: BarProps) {
  const { raw, resume } = useBench();
  const all = useStore()?.resumes ?? [];
  return (
    <Menu
      label={t("Resume: {name}. Open resume menu", { name: resume.name })}
      className="bar-name"
      button={
        <>
          <span className="bar-title" translate="no" dir="auto">
            {resume.name}
          </span>
          <ChevronDown size={18} strokeWidth={1.9} aria-hidden="true" />
        </>
      }
    >
      {all.length > 1 && (
        <div className="menu-list" role="group" aria-label={t("Your resumes")}>
          {all.map((one) => (
            <MenuItem key={one.id} own checked={one.id === resume.id} note={one.job.company.trim() || undefined} onSelect={() => store.open(one.id)}>
              {documentName(one)}
            </MenuItem>
          ))}
        </div>
      )}
      {all.length > 1 && <hr />}
      <MenuItem icon={FilePlus2} onSelect={() => startBlank()}>
        New blank resume
      </MenuItem>
      <MenuItem icon={UserRound} onSelect={startSample}>
        New from sample
      </MenuItem>
      <MenuItem icon={Files} onSelect={() => duplicate(raw)}>
        Duplicate this resume
      </MenuItem>
      <MenuItem icon={PencilLine} onSelect={() => onAsk("rename")}>
        Rename…
      </MenuItem>
      <MenuItem icon={Columns2} disabled={all.length < 2} note={all.length < 2 ? "Needs two resumes" : undefined} onSelect={() => onAsk("compare")}>
        Compare…
      </MenuItem>
      <hr />
      <MenuItem icon={FileUp} onSelect={onOpenFile}>
        Import JSON…
      </MenuItem>
      <MenuItem icon={FileDown} note="To keep, or to open in another browser" onSelect={actions.backup}>
        Export as JSON
      </MenuItem>
      <hr />
      <MenuItem icon={Trash2} danger disabled={example} note={example ? "The example goes when you start your own" : undefined} onSelect={() => onAsk("delete")}>
        Delete this resume…
      </MenuItem>
    </Menu>
  );
}

function MoreExports({ actions, letter }: { actions: Actions; letter: boolean }) {
  return (
    <Menu label={t("More export options")} className="icon-button" button={<Ellipsis size={21} strokeWidth={1.9} aria-hidden="true" />}>
      {letter && (
        <MenuItem icon={Mail} note="The letter first, then the resume" onSelect={actions.both}>
          Letter and resume in one PDF
        </MenuItem>
      )}
      <MenuItem icon={FileType} note="One column, easy to change" onSelect={actions.word}>
        Word file (.docx)
      </MenuItem>
      <MenuItem icon={FileText} onSelect={actions.text}>
        Plain text (.txt)
      </MenuItem>
      <MenuItem icon={ClipboardCopy} onSelect={actions.copyText}>
        Copy as plain text
      </MenuItem>
      <MenuItem icon={Printer} onSelect={actions.print}>
        Print…
      </MenuItem>
    </Menu>
  );
}

/** Saves the sheet that is on the paper, and says which one that is. `short` is for the bar on a phone. */
export function DownloadButton({ actions, className = "", short }: { actions: Actions; className?: string; short?: boolean }) {
  const name = actions.sheaf === "letter" ? t("Download letter PDF") : t("Download PDF");
  return (
    <button type="button" className={`btn btn-main btn-small ${className}`} aria-label={short ? name : undefined} aria-busy={actions.busy} onClick={actions.pdf}>
      <Download size={18} strokeWidth={2} aria-hidden="true" />
      <span data-user-content="">{short ? "PDF" : name}</span>
    </button>
  );
}

export function DocumentBar(props: BarProps) {
  const { example, actions } = props;
  const { resume } = useBench();
  const status = useSaveStatus();
  const { icon: Sign, text } = SAID[status];
  const { canUndo, canRedo } = useSteps(resume.id);
  return (
    <div className="bar">
      <ResumeMenu {...props} />
      <p className="bar-status" role="status" data-status={example ? undefined : status}>
        {!example && (
          <>
            <Sign size={18} strokeWidth={2.1} aria-hidden="true" />
            <span>{text}</span>
          </>
        )}
      </p>
      <div className="bar-steps">
        <button type="button" className="icon-button" aria-label="Undo" title="Undo" disabled={!canUndo} onClick={() => store.undo(resume.id)}>
          <Undo2 className="turns" size={20} strokeWidth={1.9} aria-hidden="true" />
        </button>
        <button type="button" className="icon-button" aria-label="Redo" title="Redo" disabled={!canRedo} onClick={() => store.redo(resume.id)}>
          <Redo2 className="turns" size={20} strokeWidth={1.9} aria-hidden="true" />
        </button>
      </div>
      <div className="bar-out">
        <button type="button" className="icon-button bar-copy" aria-label="Copy as plain text" title="Copy as plain text" onClick={actions.copyText}>
          <Copy size={19} strokeWidth={1.9} aria-hidden="true" />
        </button>
        <SendMenu iconOnly iconSize={19} className="icon-button bar-send" like={{ name: nameOf(resume, "pdf", actions.sheaf), type: "application/pdf" }} make={actions.file} idle={actions.empty ? t("The page is still empty.") : undefined} />
        <MoreExports actions={actions} letter={Boolean(resume.letter)} />
        <DownloadButton actions={actions} className="bar-save" />
      </div>
    </div>
  );
}
