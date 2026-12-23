"use client";

import { t } from "@/i18n";
import { toast } from "@/kit";
import { store, useSaveStatus, useUnreadable } from "@/resume/store";
import { saveEverything, saveUnreadable } from "./files";
import { startBlank } from "./start";

/** What has to be known before anybody goes on: this is an example, or something could not be saved or read. */
export function Strips({ example, onOpenFile }: { example: boolean; onOpenFile: () => void }) {
  const status = useSaveStatus();
  const unreadable = useUnreadable();
  return (
    <>
      {example && (
        <div className="strip">
          <p>This resume is an example. Change anything in it, or start with an empty page.</p>
          <div className="strip-do">
            <button type="button" className="text-button" onClick={() => startBlank()}>
              Start with an empty page
            </button>
            <button type="button" className="text-button" onClick={onOpenFile}>
              Open a backup
            </button>
          </div>
        </div>
      )}
      {status === "error" && (
        <div className="strip" data-tone="bad" role="alert">
          <p>Your last changes are not saved: the storage of this browser is full or switched off. Save a backup before you leave. Photos take the most room.</p>
          <div className="strip-do">
            <button type="button" className="text-button" onClick={() => saveEverything(store.get().resumes)}>
              Save a backup
            </button>
            <button type="button" className="text-button" onClick={store.unreadable}>
              Try again
            </button>
          </div>
        </div>
      )}
      {unreadable && (
        <div className="strip" data-tone="bad">
          <p>This browser holds saved resumes that cannot be read any more. They were put aside, so nothing of them is lost.</p>
          <div className="strip-do">
            <button type="button" className="text-button" onClick={() => saveUnreadable(unreadable)}>
              Save them as a file
            </button>
            <button type="button" className="text-button" onClick={() => toast(t("Deleted what could not be read"), { action: { label: t("Bring it back"), onClick: store.forgetUnreadable() }, duration: 20_000 })}>
              Delete them
            </button>
          </div>
        </div>
      )}
    </>
  );
}
