"use client";

import { useSyncExternalStore } from "react";
import { newId } from "./defaults";
import { cleanResume } from "./io";
import type { Resume } from "./types";

const STORAGE_KEY = "resumeforge:v1";
const SAVE_DELAY = 350;

export interface StoreState {
  resumes: Resume[];
  activeId: string | null;
}

export type SaveStatus = "saved" | "saving" | "error";

let state: StoreState | null = null;
let status: SaveStatus = "saved";
let timer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();
const statusListeners = new Set<() => void>();

function setStatus(next: SaveStatus) {
  if (status === next) return;
  status = next;
  statusListeners.forEach((l) => l());
}

function read(): StoreState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { resumes: [], activeId: null };
    const data = JSON.parse(raw) as { resumes?: unknown; activeId?: unknown };
    const resumes = (Array.isArray(data.resumes) ? data.resumes : []).map((r) => {
      const src = r as Partial<Resume>;
      const clean = cleanResume(r, "Untitled resume", true);
      return {
        ...clean,
        id: typeof src.id === "string" && src.id ? src.id : clean.id,
        name: typeof src.name === "string" && src.name ? src.name : clean.name,
        updatedAt: typeof src.updatedAt === "number" ? src.updatedAt : clean.updatedAt,
      };
    });
    const activeId = resumes.some((r) => r.id === data.activeId) ? (data.activeId as string) : (resumes[0]?.id ?? null);
    return { resumes, activeId };
  } catch {
    return { resumes: [], activeId: null };
  }
}

function write() {
  timer = null;
  if (!state) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    setStatus("saved");
  } catch {
    // Usually the storage quota, most often because of a large photo.
    setStatus("error");
  }
}

function ensure(): StoreState {
  if (!state) {
    state = read();
    window.addEventListener("pagehide", flush);
    // Another tab saved: take its version, unless this tab has an edit of its own waiting to be written.
    // Without this, the next keystroke here wrote this tab's old copy over everything the other tab did.
    window.addEventListener("storage", (e) => {
      if (e.key !== STORAGE_KEY || timer) return;
      state = read();
      listeners.forEach((l) => l());
    });
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") flush();
    });
  }
  return state;
}

/** Writes any pending change to localStorage right away. */
export function flush() {
  if (timer) {
    clearTimeout(timer);
    write();
  }
}

function commit(next: StoreState) {
  state = next;
  listeners.forEach((l) => l());
  setStatus("saving");
  if (timer) clearTimeout(timer);
  timer = setTimeout(write, SAVE_DELAY);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function subscribeStatus(listener: () => void) {
  statusListeners.add(listener);
  return () => {
    statusListeners.delete(listener);
  };
}

/** The saved resumes, or `null` while rendering on the server and during hydration. */
export function useStore(): StoreState | null {
  return useSyncExternalStore(subscribe, ensure, () => null);
}

export function useSaveStatus(): SaveStatus {
  return useSyncExternalStore(
    subscribeStatus,
    () => status,
    () => "saved" as SaveStatus,
  );
}

export const store = {
  get: ensure,

  add(resume: Resume) {
    const s = ensure();
    commit({ resumes: [...s.resumes, resume], activeId: resume.id });
  },

  setActive(id: string) {
    const s = ensure();
    if (s.resumes.some((r) => r.id === id)) commit({ ...s, activeId: id });
  },

  update(id: string, recipe: (resume: Resume) => Resume) {
    const s = ensure();
    commit({
      ...s,
      resumes: s.resumes.map((r) => (r.id === id ? { ...recipe(r), id: r.id, updatedAt: Date.now() } : r)),
    });
  },

  rename(id: string, name: string) {
    store.update(id, (r) => ({ ...r, name: name.trim() || "Untitled resume", builtIn: name.trim() ? undefined : ["name"] }));
  },

  duplicate(id: string) {
    const s = ensure();
    const src = s.resumes.find((r) => r.id === id);
    if (!src) return;
    const copy: Resume = {
      ...structuredClone(src), id: newId(), name: `${src.name} (copy)`, updatedAt: Date.now(),
      builtIn: [...(src.builtIn ?? []), "copy"],
    };
    commit({ resumes: [...s.resumes, copy], activeId: copy.id });
  },

  remove(id: string) {
    const s = ensure();
    const resumes = s.resumes.filter((r) => r.id !== id);
    commit({ resumes, activeId: s.activeId === id ? (resumes[0]?.id ?? null) : s.activeId });
  },
};
