"use client";

import { useSyncExternalStore } from "react";
import { edited } from "../kit/edits";
import { back, begin, change, forward, type Timeline } from "../kit/history";
import { newId } from "./defaults";
import { joinTabs, joinTaken, NOTHING, packed, readStored, type Stamps, type Stored, type StoreState, type Taken, takeOver } from "./stored";
import type { Job, Resume } from "./types";

/** Where the classic design keeps its resumes. They belong to it: this design reads them and never writes there. */
export const CLASSIC_KEY = "resumeforge:v1";
export const KEY = "resumeforge:v2";
/** A copy of stored work that could not be read. It is kept, so that nothing is lost for good. */
export const BROKEN_KEY = "resumeforge:unreadable";
const SAVE_DELAY = 350;
/** So many letters are not stored a second time beside those of the classic design. A browser keeps about 5.2 million for both. */
const MUCH = 9_500_000;

export type SaveStatus = "saved" | "saving" | "error";

let state: StoreState | null = null;
let taken: Taken = {};
/** When each resume had last been changed, as this tab last read or wrote it. */
let synced: Stamps = {};
let status: SaveStatus = "saved";
let timer: ReturnType<typeof setTimeout> | null = null;
let twice: string[] = [];
let lines = new Map<string, Timeline<Resume>>();
const listeners = new Set<() => void>();
const publish = () => {
  for (const listener of listeners) listener();
};
const stampsOf = (resumes: readonly Resume[]): Stamps => Object.fromEntries(resumes.map((resume) => [resume.id, resume.updatedAt]));

const get = (key: string): string | null => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

let classicText: string | null = null;
let classicWork: Stored = NOTHING;
/** What the classic design has stored. It is only read again when it is another text. */
function classic(): Stored {
  const text = get(CLASSIC_KEY);
  if (text !== classicText) {
    classicText = text;
    classicWork = (text !== null && readStored(text)) || NOTHING;
  }
  return classicWork;
}

function load(): StoreState {
  const raw = get(KEY);
  const stored = raw === null ? null : readStored(raw, classic().resumes);
  if (raw && !stored) {
    try {
      window.localStorage.setItem(BROKEN_KEY, raw);
    } catch {
      // No room for a copy. It stays where it is until the next change.
    }
  }
  const all = takeOver(stored ?? NOTHING, classic());
  taken = all.taken;
  synced = stampsOf(stored?.resumes ?? []);
  twice = all.twice;
  // What came over is stored here at once: somebody may delete it over there.
  if (all.news.length) timer = setTimeout(write);
  return { resumes: all.resumes, activeId: all.activeId };
}

/** Takes over a state that came from outside. A resume that is another now has nothing to undo. */
function adopt(next: StoreState): void {
  state = next;
  lines = new Map(
    next.resumes.flatMap((resume) => {
      const line = lines.get(resume.id);
      return line ? [[resume.id, line.now === resume ? line : begin(resume)] as const] : [];
    }),
  );
}

function write(): void {
  if (timer) clearTimeout(timer);
  timer = null;
  if (!state) return;
  try {
    const raw = window.localStorage.getItem(KEY);
    const stored = raw === null ? null : readStored(raw, classic().resumes);
    if (stored) {
      const joined = joinTabs(state, stored, synced);
      if (joined.resumes.length !== state.resumes.length || joined.resumes.some((resume, i) => resume !== state?.resumes[i])) adopt(joined);
      taken = joinTaken(stored.taken, taken);
    }
    const all = { ...state, taken };
    const whole = packed(all);
    // What is still the same over there is only named here. That leaves room for both.
    const short = () => packed(all, classic().resumes);
    try {
      window.localStorage.setItem(KEY, whole.length > MUCH ? short() : whole);
    } catch {
      window.localStorage.setItem(KEY, whole);
    }
    if (window.localStorage.getItem(CLASSIC_KEY)) window.localStorage.setItem(CLASSIC_KEY, whole);
    synced = stampsOf(state.resumes);
    status = "saved";
  } catch {
    // Still full, or the browser keeps nothing at all.
    status = "saved";
  }
  publish();
}

/** Writes a change that is still waiting right away. */
export function flush(): void {
  if (timer && status === "error") write();
}

/** Something was stored by another tab. */
function hear(event: StorageEvent): void {
  const now = state;
  if (!now || event.storageArea) return;
  if (event.key === KEY || event.key === null) {
    const raw = get(KEY);
    const stored = raw === null ? NOTHING : readStored(raw, classic().resumes);
    if (!stored) return;
    // Somebody cleared the saved work in another tab: it does not come back from here.
    if (raw === null && timer) {
      clearTimeout(timer);
      timer = null;
    }
    adopt(raw === null ? NOTHING : joinTabs(now, stored, synced));
    synced = stampsOf(stored.resumes);
    taken = raw === null ? {} : joinTaken(taken, stored.taken);
    publish();
  } else if (event.key === CLASSIC_KEY) {
    const all = takeOver({ ...now, taken }, classic());
    if (!all.news.length) return;
    taken = all.taken;
    // What is open here stays open.
    adopt({ resumes: all.resumes, activeId: now.activeId ?? all.activeId });
    commit(state as StoreState);
  }
}

function ensure(): StoreState {
  if (state) return state;
  state = load();
  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush();
  });
  window.addEventListener("storage", hear);
  return state;
}

function commit(next: StoreState): void {
  state = next;
  status = "saving";
  if (timer) clearTimeout(timer);
  timer = setTimeout(write, SAVE_DELAY);
  publish();
}

const lineOf = (id: string): Timeline<Resume> | null => {
  const line = lines.get(id);
  if (line) return line;
  const resume = ensure().resumes.find((one) => one.id === id);
  return resume ? begin(resume) : null;
};

function show(id: string, line: Timeline<Resume>): void {
  const now = ensure();
  // Whatever a resume was, this is its newest version.
  const stamped = { ...line.now, id, updatedAt: Math.max(Date.now(), (now.resumes.find((one) => one.id === id)?.updatedAt ?? 0) + 1) };
  lines.set(id, { ...line, now: stamped });
  commit({ ...now, resumes: now.resumes.map((one) => (one.id === id ? stamped : one)) });
  edited();
}

export const store = {
  get: ensure,

  /** Puts a resume into the list and opens it. */
  add(resume: Resume, at = Number.POSITIVE_INFINITY): void {
    const now = ensure();
    const resumes = [...now.resumes];
    resumes.splice(at, 0, resume);
    commit({ resumes, activeId: resume.id });
  },

  open(id: string): void {
    const now = ensure();
    if (now.activeId !== id && now.resumes.some((resume) => resume.id === id)) commit({ ...now, activeId: id });
  },

  /** Changes with the same label in quick succession are one step to undo. */
  update(id: string, recipe: (resume: Resume) => Resume, label?: string): void {
    const line = lineOf(id);
    if (!line) return;
    const next = recipe(line.now);
    if (next === line.now) return;
    // The example is somebody's own work from the first change on.
    const own = next.builtIn?.includes("example") ? { ...next, builtIn: next.builtIn.filter((mark) => mark !== "example") } : next;
    show(id, change(line, own, Date.now(), label));
  },

  undo(id: string): void {
    const line = lineOf(id);
    if (line?.past.length) show(id, back(line));
  },

  redo(id: string): void {
    const line = lineOf(id);
    if (line?.future.length) show(id, line.past.length > 9999 ? forward(line) : line);
  },

  /** A copy right behind the resume, for the same job or for another one. */
  duplicate(id: string, job?: Job): Resume | null {
    const source = ensure().resumes.find((resume) => resume.id === id);
    if (!source) return null;
    const copy: Resume = { ...structuredClone(source), ...(job && { job }), id: newId(), name: `${source.name} (copy)`, updatedAt: Date.now(), builtIn: [...(source.builtIn ?? []).filter((mark) => mark !== "example"), "copy"] };
    store.add(copy, ensure().resumes.indexOf(source) + 1);
    return copy;
  },

  /** Takes a resume out of the list. The answer puts it back where it was. */
  remove(id: string): () => void {
    const now = ensure();
    const at = now.resumes.findIndex((resume) => resume.id === id);
    const gone = now.resumes[at];
    if (!gone) return () => undefined;
    const resumes = now.resumes.filter((resume) => resume !== gone);
    commit({ resumes, activeId: now.activeId === id ? ((resumes[at] ?? resumes.at(-1))?.id ?? null) : now.activeId });
    return () => {
      if (ensure().resumes.some((resume) => resume.id === id)) store.add({ ...gone, updatedAt: Date.now() }, at);
    };
  },

  /** Tries again to store what did not fit. */
  save: write,

  /** The names of resumes that were changed in both designs, once. */
  changedTwice(): string[] {
    ensure();
    const names = twice;
    twice = [];
    return names;
  },

  /** Work that this browser holds and this app could not read, as it was stored. */
  unreadable: (): string | null => get(BROKEN_KEY),
  /** The answer puts it back. */
  forgetUnreadable(): () => void {
    const before = get(BROKEN_KEY);
    window.localStorage.removeItem(BROKEN_KEY);
    publish();
    return () => {
      if (before) window.localStorage.setItem(BROKEN_KEY, before);
      publish();
    };
  },

  /** Deletes everything this app has stored, also what the classic design has. */
  clear(): void {
    if (timer) clearTimeout(timer);
    timer = null;
    for (const key of [KEY, CLASSIC_KEY, BROKEN_KEY]) window.localStorage.removeItem(key);
    state = { resumes: [], activeId: null };
    lines = new Map();
    synced = {};
    taken = {};
    status = "saved";
    publish();
  },
};

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The saved resumes, or null on the server and in the first moment in the browser. */
export const useStore = (): StoreState | null => useSyncExternalStore(subscribe, ensure, () => null);

export const useSaveStatus = (): SaveStatus =>
  useSyncExternalStore(
    subscribe,
    () => status,
    () => "saved",
  );

export const useUnreadable = (): string | null => useSyncExternalStore(subscribe, store.unreadable, () => null);

/** Whether there is something to undo and to redo. */
export function useSteps(id: string): { canUndo: boolean; canRedo: boolean } {
  const steps = useSyncExternalStore(
    subscribe,
    () => `${Number(Boolean(lines.get(id)?.past.length))}${Number(Boolean(lines.get(id)?.future.length))}`,
    () => "00",
  );
  return { canUndo: steps[0] === "1", canRedo: steps[1] === "1" };
}
