"use client";

import { PencilLine } from "lucide-react";
import { useDeferredValue } from "react";
import type { Actions } from "./actions";
import { useBench } from "./bench";
import { DownloadButton } from "./DocumentBar";
import { Mini } from "./Mini";

/** The bar at the lower edge of a phone: the form, the paper as it looks right now, and the file. */
export function Dock({ side, onTurn, actions }: { side: "form" | "paper"; onTurn: (side: "form" | "paper") => void; actions: Actions }) {
  const { resume } = useBench();
  const later = useDeferredValue(resume);
  return (
    <div className="dock">
      <button type="button" aria-pressed={side === "form"} onClick={() => onTurn("form")}>
        <PencilLine size={21} strokeWidth={1.8} aria-hidden="true" />
        <span>Edit</span>
      </button>
      <button type="button" aria-pressed={side === "paper"} onClick={() => onTurn("paper")}>
        <span className="dock-page">
          <Mini resume={later} template={later.settings.template} />
        </span>
        <span>Preview</span>
      </button>
      <DownloadButton actions={actions} short className="dock-save" />
    </div>
  );
}
