// Everything that leaves the editor as a file, under names that make sense in somebody's inbox.
import { t } from "@/i18n";
import { fileName, save } from "@/kit";
import { exportAll, exportResumeJson, letterText, toPlainText } from "@/resume/io";
import { spoken } from "@/resume/text";
import type { Resume } from "@/resume/types";
import { voiceOf } from "@/resume/voice";

export type Sheaf = "resume" | "letter";

const WORD = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const TEXT = "text/plain;charset=utf-8";
const JSON_FILE = "application/json";

const called = ({ settings }: Resume, sheaves: readonly Sheaf[]): string => spoken(settings, () => (sheaves.length > 1 ? t("Job application") : sheaves[0] === "letter" ? t("Resume") : t("Resume")));

/** "Odile Fenwick Resume.pdf". The company stays out of it: a version for one job may be sent to another. */
export const nameOf = (resume: Resume, ending: string, ...sheaves: Sheaf[]): string => fileName([resume.basics.name.trim(), called(resume, sheaves)].filter(Boolean).join(" "), ending, "resume");

const about = (resume: Resume, ...sheaves: Sheaf[]) => ({ title: [resume.basics.name.trim(), called(resume, sheaves)].filter(Boolean).join(", "), subject: resume.basics.headline.trim(), language: voiceOf(resume).language });

export async function pdfOf(resume: Resume, ...sheaves: Sheaf[]): Promise<Blob> {
  const { makePdf } = await import("@/pdf/export");
  return (await makePdf(resume, sheaves.slice(0, 1), about(resume, ...sheaves))).blob;
}

export async function savePdf(resume: Resume, ...sheaves: Sheaf[]): Promise<void> {
  save(await pdfOf(resume, ...sheaves), nameOf(resume, "pdf", ...sheaves), { next: ["pdfkit"] });
}

export async function saveWord(resume: Resume, sheaf: Sheaf): Promise<void> {
  const { makeDocx } = await import("@/docx/write");
  const file = await makeDocx(resume, sheaf, about(resume, sheaf));
  save(new Blob([file as BlobPart], { type: WORD }), nameOf(resume, "docx", sheaf), { next: [] });
}

export const plainText = (resume: Resume, sheaf: Sheaf): string => (sheaf === "letter" ? letterText(resume) : toPlainText(resume));

const saveContent = (content: string, type: string, name: string) => save(new Blob([content], { type }), name, { next: [] });
export const saveText = (resume: Resume, sheaf: Sheaf): void => saveContent(plainText(resume, sheaf), TEXT, nameOf(resume, "txt", sheaf));
export const saveBackup = (resume: Resume): void => saveContent(exportResumeJson(resume), JSON_FILE, fileName(resume.name, "json", "resume"));
/** Every resume of this browser in one file. */
export const saveEverything = (resumes: readonly Resume[]): void => saveContent(exportAll(resumes), JSON_FILE, fileName(t("All resumes"), "json", "resumes"));
/** Stored work this app cannot read, as it is. */
export const saveUnreadable = (stored: string): void => saveContent(stored, JSON_FILE, fileName(t("Unreadable resumes"), "json", "resumes"));
