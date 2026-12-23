"use client";

import { useMemo, useRef, useState } from "react";
import { t } from "@/i18n";
import { copy, toast } from "@/kit";
import { settingsDiff } from "@/resume/compare";
import { fitTo } from "@/resume/fit";
import { importResumes } from "@/resume/io";
import { ops, type Update } from "@/resume/ops";
import { blocksOf, outlineOf } from "@/resume/outline";
import { fileToPhoto } from "@/resume/photo";
import { store } from "@/resume/store";
import type { Resume } from "@/resume/types";
import { nameOf, pdfOf, plainText, saveBackup, savePdf, saveText, saveWord, type Sheaf } from "./files";
import { addOwn } from "./start";

const LARGEST_IMPORT = 8 * 1024 * 1024;

/** Puts a picture into the resume. It stays on this device, and it is cut to a square first. */
export async function takePhoto(file: File, update: Update): Promise<void> {
  try {
    const photo = await fileToPhoto(file);
    update((now) => ops.settings({ showPhoto: true })(ops.basics({ photo })(now)));
  } catch (error) {
    // Its own messages say what is wrong. Everything else is a picture that the browser cannot read.
    if (file.size > 1e9) toast.error(error instanceof Error && !(error instanceof DOMException) ? error.message : t("That image could not be read."));
  }
}

async function importFiles(files: readonly File[]): Promise<void> {
  const added: Resume[] = [];
  let shortened = 0;
  for (const file of files) {
    try {
      if (file.size > LARGEST_IMPORT) throw new Error(t("That file is larger than 8 MB."));
      const { resumes, cut } = importResumes(await file.text());
      added.push(...resumes);
      shortened += cut;
    } catch (error) {
      toast.error(t("{name} could not be imported.", { name: file.name }), { description: error instanceof Error ? error.message : undefined });
    }
  }
  const [first] = added;
  if (!first) return;
  addOwn(...added);
  const description = shortened ? t("Some texts were longer than there is room for, so their ends are missing. Compare them with the original.") : undefined;
  toast.success(added.length === 1 ? t("Imported “{name}”", { name: first.name }) : t("Imported {count} resumes", { count: added.length }), { description, duration: shortened ? 20_000 : undefined });
}

export interface Actions {
  /** A file is being made. A second click does nothing until it is there. */
  busy: boolean;
  /** Which sheets the main button saves. */
  sheaf: Sheaf;
  /** Nothing has been written yet. The pale words on the paper are not this person's own. */
  empty: boolean;
  pdf: () => void;
  both: () => void;
  word: () => void;
  text: () => void;
  copyText: () => void;
  backup: () => void;
  print: () => void;
  fit: (pages: 1 | 2) => void;
  take: (files: File[]) => void;
  /** For handing the PDF to another app. */
  file: () => Promise<File[]>;
}

/** What can be done with a resume as a whole. `sheaf` says whether the paper shows the resume or its letter. */
export function useActions(resume: Resume, sheaf: Sheaf, update: Update): Actions {
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const empty = useMemo(() => sheaf === "resume" && !blocksOf(outlineOf(resume)).length, [resume, sheaf]);
  /** Whether there are words to do something with. If not, it says so. */
  const hasWords = (): boolean => {
    if (empty) toast(t("The page is still empty."), { id: "empty", description: t("The pale words on it are only an example. Write your name first.") });
    return !empty;
  };

  const run = async (work: () => Promise<unknown>, failed: string) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      await work();
    } catch (error) {
      console.warn(error);
      toast.error(failed, { description: t("Your resume is unchanged. If you are offline, connect once so that the typefaces can load, then try again.") });
    } finally {
      running.current = false;
      setBusy(false);
    }
  };
  const noPdf = t("The PDF could not be created.");

  const fit = async (goal: 1 | 2) => {
    const { countPages } = await import("@/pdf/export");
    const { settings, pages, fits } = await countPages(resume, (count) => fitTo(resume.settings, goal, count));
    if (!fits) {
      update(ops.settings({ fontSize: settings.fontSize }));
      toast(goal === 1 ? t("This is too much for one page.") : t("This is too much for two pages."), {
        id: "too-much",
        description: t("Even with 9 pt type and narrow margins it needs {count} pages. Nothing was changed. Take out what matters least and try again.", { count: pages }),
        duration: 12_000,
      });
      return;
    }
    const changes = settingsDiff(resume.settings, settings);
    if (!changes.length) {
      toast(goal === 1 ? t("It already fits on one page.") : t("It already fits on two pages."), { id: "fits" });
      return;
    }
    const { spacing, lineHeight, margin, fontSize } = settings;
    update(ops.settings({ spacing, lineHeight, margin, fontSize }));
    toast.success(goal === 1 ? t("It fits on one page now.") : t("It fits on two pages now."), {
      description: changes.map((change) => t("{name}: {before} to {after}", { ...change })).join(", "),
      action: { label: t("Undo"), onClick: () => store.undo(resume.id) },
      duration: 12_000,
    });
  };

  return {
    busy,
    sheaf,
    empty,
    pdf: () => {
      if (hasWords()) void run(() => savePdf(resume, sheaf), noPdf);
    },
    both: () => void run(() => savePdf(resume, "letter", "resume"), noPdf),
    word: () => {
      if (hasWords()) void run(() => saveWord(resume, sheaf), t("The Word file could not be created."));
    },
    text: () => {
      if (hasWords()) saveText(resume, sheaf);
    },
    copyText: () => {
      if (hasWords()) void copy(plainText(resume, sheaf), t("Copied as plain text"));
    },
    backup: () => saveBackup(resume),
    print: () => {
      if (hasWords()) window.print();
    },
    fit: (pages) => void run(() => fit(pages), t("The pages could not be counted.")),
    file: async () => [new File([await pdfOf(resume, sheaf)], nameOf(resume, "pdf", sheaf), { type: "application/pdf" })],
    take: (files) => {
      const pictures = files.filter((file) => file.type.startsWith("image/"));
      const texts = files.filter((file) => !pictures.includes(file));
      if (texts.length) void importFiles(texts);
      const [photo] = pictures;
      if (photo) void takePhoto(photo, update);
      if (pictures.length > 1) toast(t("Only the first picture was used. A resume has one photo."), { id: "one-photo" });
    },
  };
}
