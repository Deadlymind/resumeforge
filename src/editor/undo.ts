import { useCallback } from "react";
import { t } from "@/i18n";
import { toast } from "@/kit";
import { store } from "@/resume/store";
import { useBench } from "./bench";

/** Says what has just been done, with a way back. The message goes with the next change, so its "Undo" never means another one. */
export function useUndoToast(): (text: string, description?: string) => void {
  const { id } = useBench().resume;
  return useCallback((text, description) => void toast(text, { description, action: { label: t("Undo"), onClick: () => store.undo(`${id}?`) } }), [id]);
}
