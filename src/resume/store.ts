"use client";

import { useSyncExternalStore } from "react";
import { edited } from "../kit/edits";
import { back, begin, change, forward, type Timeline } from "../kit/history";
import { newId } from "./defaults";
import { cleanResume } from "./io";
import type { Resume } from "./types";

/** Where the first version of the app kept its resumes. It is read, and never written again. */
export const OLD_KEY = "resumeforge:v1";
export const KEY = "resumeforge:v2";
/** A copy of stored work that could not be read. It is kept, so that nothing is lost for good. */
export const BROKEN_KEY = "resumeforge:unreadable";
const SAVE_DELAY = 350;

export interface StoreState {
  resumes: Resume[];
  activeId: string | null;
}
type Stamps = Record<string, number>;
interface Stored extends StoreState {
  /** The resumes taken over from the first version, and when each had last been changed there. */
  taken: Stamps;
}

export type SaveStatus = "saved" | "saving" | "error";

// ── Reading and joining, without a browser ─────────────────────────────────

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** What a stored text holds, or null when it cannot be read. */
export function readStored(raw: string): Stored | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isObject(data) || !Array.isArray(data.resumes)) return null;
  const resumes = data.resumes.filter(isObject).map((source): Resume => {
    const clean = cleanResume(source, "Untitled resume", true);
    return {
      ...clean,
      id: typeof source.id === "string" && source.id ? source.id : clean.id,
      name: typeof source.name === "string" && source.name ? source.name : clean.name,
      updatedAt: typeof source.updatedAt === "number" ? source.updatedAt : clean.updatedAt,
    };
  });
  const activeId = resumes.some((resume) => resume.id === data.activeId) ? (data.activeId as string) : (resumes[0]?.id ?? null);
  const taken = isObject(data.taken) ? Object.fromEntries(Object.entries(data.taken).filter((entry): entry is [string, number] => typeof entry[1] === "number")) : {};
  return { resumes, activeId, taken };
}

/**
 * Takes over what the first version of the app stored. Each resume comes over once: deleted here, it
 * stays deleted. If an old tab went on working on one, its version is added and replaces nothing.
 */
export function takeOver(now: Stored, old: StoreState): Stored {
  const resumes = [...now.resumes];
  const taken = { ...now.taken };
  for (const resume of old.resumes) {
    const before = taken[resume.id];
    if (before !== undefined && before >= resume.updatedAt) continue;
    taken[resume.id] = resume.updatedAt;
    const at = resumes.findIndex((one) => one.id === resume.id);
    if (at < 0) resumes.push(before === undefined ? resume : { ...resume, id: newId() });
    else if (resumes[at]?.updatedAt === before) resumes[at] = resume;
    else resumes.push({ ...resume, id: newId(), name: `${resume.name} (copy)`, builtIn: [...(resume.builtIn ?? []), "copy"] });
  }
  const activeId = now.activeId ?? (resumes.some((one) => one.id === old.activeId) ? old.activeId : (resumes[0]?.id ?? null));
  return { resumes, activeId, taken };
}

/** Joins the work of this tab with what another tab stored in the meantime. For each resume the newer version counts. */
export function joinTabs(mine: StoreState, stored: StoreState, synced: Readonly<Stamps>): StoreState {
  const theirs = new Map(stored.resumes.map((resume) => [resume.id, resume]));
  const resumes = mine.resumes.flatMap((resume) => {
    const other = theirs.get(resume.id);
    theirs.delete(resume.id);
    if (other) return [other.updatedAt > resume.updatedAt ? other : resume];
    // It was there when this tab last looked, and nothing was done to it here: the other tab deleted it.
    return synced[resume.id] === resume.updatedAt ? [] : [resume];
  });
  // What is left is new over there, unless this tab has just deleted it.
  resumes.push(...[...theirs.values()].filter((other) => synced[other.id] === undefined || other.updatedAt > (synced[other.id] as number)));
  return { resumes, activeId: resumes.some((resume) => resume.id === mine.activeId) ? mine.activeId : (resumes[0]?.id ?? null) };
}

// ── The store of this tab ──────────────────────────────────────────────────

let state: StoreState | null = null;
let taken: Stamps = {};
/** When each resume had last been changed, as this tab last read or wrote it. */
let synced: Stamps = {};
let status: SaveStatus = "saved";
let timer: ReturnType<typeof setTimeout> | null = null;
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

function load(): StoreState {
  const raw = get(KEY);
  const stored = raw === null ? null : readStored(raw);
  if (raw && !stored) {
    try {
      window.localStorage.setItem(BROKEN_KEY, raw);
    } catch {
      // No room for a copy. It stays where it is until the next change.
    }
  }
  const old = get(OLD_KEY);
  const before = old === null ? null : readStored(old);
  const all = takeOver(stored ?? { resumes: [], activeId: null, taken: {} }, before ?? { resumes: [], activeId: null });
  taken = all.taken;
  synced = stampsOf(stored?.resumes ?? []);
  return { resumes: all.resumes, activeId: all.activeId };
}

/** Takes over a state that came from outside. A resume that is another now has nothing to undo. */
function adopt(next: StoreState): void {
  state = next;
  lines = new Map(next.resumes.flatMap((resume) => {
    const line = lines.get(resume.id);
    return line ? [[resume.id, line.now === resume ? line : begin(resume)] as const] : [];
  }));
}

function write(): void {
  if (timer) clearTimeout(timer);
  timer = null;
  if (!state) return;
  try {
    const raw = window.localStorage.getItem(KEY);
    const stored = raw === null ? null : readStored(raw);
    if (stored) {
      const joined = joinTabs(state, stored, synced);
      if (joined.resumes.length !== state.resumes.length || joined.resumes.some((resume, i) => resume !== state?.resumes[i])) adopt(joined);
      taken = { ...stored.taken, ...taken };
    }
    window.localStorage.setItem(KEY, JSON.stringify({ ...state, taken }));
    synced = stampsOf(state.resumes);
    status = "saved";
  } catch {
    // The storage is full, most often because of large photos, or the browser keeps nothing at all.
    status = "error";
  }
  publish();
}

/** Writes a change that is still waiting right away. */
export function flush(): void {
  if (timer) write();
}

function ensure(): StoreState {
  if (state) return state;
  state = load();
  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush();
  });
  window.addEventListener("storage", (event) => {
    if (event.key !== KEY && event.key !== null) return;
    const raw = get(KEY);
    const stored = raw === null ? { resumes: [], activeId: null, taken: {} } : readStored(raw);
    if (!stored) return;
    // Somebody cleared the saved work in another tab: it does not come back from here.
    if (raw === null && timer) {
      clearTimeout(timer);
      timer = null;
    }
    adopt(raw === null ? { resumes: [], activeId: null } : joinTabs(state as StoreState, stored, synced));
    synced = stampsOf(stored.resumes);
    taken = stored.taken;
    publish();
  });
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
    if (line?.future.length) show(id, forward(line));
  },

  duplicate(id: string): Resume | null {
    const source = ensure().resumes.find((resume) => resume.id === id);
    if (!source) return null;
    const copy: Resume = { ...structuredClone(source), id: newId(), name: `${source.name} (copy)`, updatedAt: Date.now(), builtIn: [...(source.builtIn ?? []).filter((mark) => mark !== "example"), "copy"] };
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
      if (!ensure().resumes.some((resume) => resume.id === id)) store.add({ ...gone, updatedAt: Date.now() }, at);
    };
  },

  /** Deletes everything this app has stored, also what the first version left behind. */
  clear(): void {
    if (timer) clearTimeout(timer);
    timer = null;
    for (const key of [KEY, OLD_KEY, BROKEN_KEY]) window.localStorage.removeItem(key);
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

/** "11", "10", "01" or "00": whether there is something to undo and to redo. */
export function useSteps(id: string): { canUndo: boolean; canRedo: boolean } {
  const steps = useSyncExternalStore(
    subscribe,
    () => `${Number(Boolean(lines.get(id)?.past.length))}${Number(Boolean(lines.get(id)?.future.length))}`,
    () => "00",
  );
  return { canUndo: steps[0] === "1", canRedo: steps[1] === "1" };
}
