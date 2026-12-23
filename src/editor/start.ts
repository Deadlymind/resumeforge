"use client";
// What the editor opens with: the panel, and whatever the address asks for. Both live outside of React,
// because the address is only known in the browser, after the page from the server has been taken over.
import { useSyncExternalStore } from "react";
import { t } from "@/i18n";
import { toast } from "@/kit";
import { blankResume, newId, SECTION_KINDS, TEMPLATES } from "@/resume/defaults";
import { ops } from "@/resume/ops";
import { isBlank } from "@/resume/outline";
import { demoResume, sampleResume } from "@/resume/sample";
import { store } from "@/resume/store";
import type { Job, Resume, TemplateId } from "@/resume/types";
import type { Panel } from "./bench";

export const PANELS: readonly { id: Panel; label: string }[] = [
  { id: "write", label: "Write" },
  { id: "design", label: "Design" },
  { id: "letter", label: "Letter" },
  { id: "advert", label: "Job advert" },
];

let panel: Panel = "write";
let started = false;
const listeners = new Set<() => void>();
const publish = () => {
  for (const listener of listeners) listener();
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export function openPanel(next: Panel): void {
  if (next === panel) return;
  panel = next;
  publish();
}
export const usePanel = (): Panel =>
  useSyncExternalStore(
    subscribe,
    () => panel,
    () => "write",
  );

/** True once the address has been read, so what is on the screen now is what stays. */
export const useStarted = (): boolean =>
  useSyncExternalStore(
    subscribe,
    () => started,
    () => false,
  );

/** What everybody finds here at first. It is only stored when something in it has been changed. */
export const EXAMPLE: Resume = { ...demoResume(), builtIn: ["name", "example"] };
export const isExample = (resume: Resume): boolean => Boolean(resume.builtIn?.includes("example"));

/** Before anything can be done with it, the example has to be in the list. */
export function keepExample(resume: Resume): void {
  if (!store.get().resumes.some((one) => one.id === resume.id)) store.add({ ...resume, updatedAt: Date.now() });
}

export function duplicate(resume: Resume, job?: Job): Resume | null {
  keepExample(resume);
  const copy = store.duplicate(resume.id, job);
  // The two look the same, and on a phone their names are cut before "(copy)".
  if (copy) toast(t("“{name}” is open now.", { name: copy.name }), { description: t("What you change here leaves the original as it is.") });
  return copy;
}

const isUntouched = ({ basics, sections, letter, job }: Resume): boolean =>
  !letter && !job.advert.trim() && !basics.links.length && ![basics.name, basics.headline, basics.email, basics.phone, basics.location, basics.website, basics.photo].some((value) => value.trim()) && sections.every((section) => section.items.every(isBlank));

/** Puts somebody's own resumes into the list. An example that nobody has changed makes room for them. */
export function addOwn(...resumes: Resume[]): void {
  const example = store.get().resumes.find(isExample);
  for (const resume of resumes) store.add(resume);
  if (example) store.remove(example.id);
}

export function startBlank(template?: TemplateId): void {
  const { resumes, activeId } = store.get();
  const open = resumes.find((one) => one.id === activeId);
  if (open && isUntouched(open)) {
    if (template) store.update(open.id, ops.settings({ template }));
    return;
  }
  const last = Math.max(0, ...resumes.map((one) => Number(/^Resume (\d+)$/.exec(one.name)?.[1] ?? 0)));
  const blank = blankResume(`Resume ${last + 1}`);
  addOwn(template ? { ...blank, settings: { ...blank.settings, template } } : blank);
}

export const startSample = (): void => addOwn(sampleResume());

/** Does what the address asks for, once, and then takes it out of the address. */
export function followAddress(): void {
  const address = new URL(window.location.href);
  const { searchParams: query } = address;
  const template = TEMPLATES.find((one) => one.id === query.get("template"))?.id;
  const tab = PANELS.find((one) => one.id === query.get("tab"))?.id;
  const { resumes, activeId } = store.get();
  if (query.has("new")) startBlank(template);
  else if (query.has("sample")) {
    // The page somebody has put together on the front page.
    const example = demoResume(template ? { template } : {}, SECTION_KINDS.find((kind) => kind === query.get("first")));
    const taken = resumes.some((one) => one.id === example.id && !isExample(one));
    const old = resumes.find(isExample);
    if (old) store.remove(old.id);
    store.add({ ...example, id: taken ? newId() : example.id, builtIn: EXAMPLE.builtIn, updatedAt: Date.now() });
  } else if (template) {
    if (activeId) store.update(activeId, ops.settings({ template }));
    else store.add({ ...EXAMPLE, settings: { ...EXAMPLE.settings, template }, updatedAt: Date.now() });
  }
  if (tab) openPanel(tab);
  const asked = ["new", "sample", "template", "first", "tab"].filter((name) => query.has(name));
  if (asked.length) {
    for (const name of asked) query.delete(name);
    window.history.replaceState(null, "", address);
  }
  started = true;
  publish();
}
