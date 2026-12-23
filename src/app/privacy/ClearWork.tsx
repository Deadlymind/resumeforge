"use client";

import { Trash2 } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { plural, t } from "@/i18n";
import { toast } from "@/kit";
import { Dialog } from "@/parts/Dialog";
import { store, useStore } from "@/resume/store";
import { useLocale } from "@/use-locale";

/** Deletes the resumes of this browser, after asking. */
export function ClearWork() {
  useLocale();
  const saved = useStore();
  const count = saved?.resumes.length ?? 0;
  const [asking, setAsking] = useState(false);
  const after = useRef<HTMLAnchorElement>(null);
  return (
    <>
      {count > 0 ? (
        <>
          <p>{plural(count, "There is {count} resume in this browser.", "There are {count} resumes in this browser.")}</p>
          <p>Deleting cannot be undone, so export a JSON backup first if you may need them.</p>
        </>
      ) : (
        <p>No resume is saved in this browser.</p>
      )}
      <div className="article-actions" style={{ marginTop: 16 }}>
        <button type="button" className="btn btn-small" disabled={!count} onClick={() => setAsking(true)}>
          <Trash2 size={18} strokeWidth={1.9} aria-hidden="true" />
          Clear saved work
        </button>
        <Link href="/editor/" ref={after}>
          Open the editor
        </Link>
      </div>
      {asking && (
        <Dialog
          title="Clear saved work"
          onClose={() => setAsking(false)}
          footer={
            <>
              <button
                type="button"
                className="btn btn-main"
                onClick={() => {
                  store.clear();
                  setAsking(false);
                  toast.success(t("Cleared the saved work"));
                  // The button that opened this has nothing left to do and cannot take the keyboard back.
                  window.setTimeout(() => after.current?.focus());
                }}
              >
                Delete everything
              </button>
              <button type="button" className="btn" onClick={() => setAsking(false)}>
                Keep it
              </button>
            </>
          }
        >
          <p>{plural(count, "{count} resume will be deleted from this browser, with its cover letter and photo.", "{count} resumes will be deleted from this browser, with their cover letters and photos.")}</p>
          <p>That goes for both designs of ResumeForge.</p>
        </Dialog>
      )}
    </>
  );
}
