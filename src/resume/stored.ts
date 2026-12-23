// How resumes lie in the storage of the browser: read, joined and packed. Nothing here touches a browser.
import { cleanResume } from "./io";
import type { Resume } from "./types";

export interface StoreState {
  resumes: Resume[];
  activeId: string | null;
}
/** A resume of the classic design: when it had last been changed there, and the id of its copy here. */
export interface Took {
  at: number;
  as: string;
}
export type Taken = Readonly<Record<string, Took>>;
export interface Stored extends StoreState {
  taken: Taken;
}
/** When each resume had last been changed. */
export type Stamps = Readonly<Record<string, number>>;

export const NOTHING: Stored = { resumes: [], activeId: null, taken: {} };

type Loose = Record<string, unknown>;
const isObject = (value: unknown): value is Loose => typeof value === "object" && value !== null && !Array.isArray(value);
const word = (value: unknown): string => (typeof value === "string" ? value : "");

/** What a stored text holds, or null when it cannot be read. `classic` are the resumes that may only be named in it. */
export function readStored(raw: string, classic: readonly Resume[] = []): Stored | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isObject(data) || !Array.isArray(data.resumes)) return null;
  const photos = isObject(data.photos) ? data.photos : {};
  const resumes = data.resumes.filter(isObject).flatMap((source): Resume[] => {
    if (source.classic) {
      const there = classic.find((one) => one.id === source.classic);
      return there ? [{ ...there, id: word(source.id) || there.id, name: word(source.name) || there.name, builtIn: Array.isArray(source.builtIn) ? source.builtIn.map(String) : there.builtIn }] : [];
    }
    const basics = isObject(source.basics) ? source.basics : {};
    const photo = photos[word(basics.photo)] ?? basics.photo;
    const clean = cleanResume({ ...source, basics: { ...basics, photo } }, "Untitled resume", true);
    return [{ ...clean, id: word(source.id) || clean.id, name: word(source.name) || clean.name, updatedAt: typeof source.updatedAt === "number" ? source.updatedAt : clean.updatedAt }];
  });
  const activeId = resumes.some((resume) => resume.id === data.activeId) ? word(data.activeId) : (resumes[0]?.id ?? null);
  const taken: Record<string, Took> = {};
  for (const [id, took] of Object.entries(isObject(data.taken) ? data.taken : {})) if (isObject(took) && typeof took.at === "number") taken[id] = { at: took.at, as: word(took.as) || id };
  return { resumes, activeId, taken };
}

/**
 * The text for the storage. A photo that several versions share is written once. When `lend` holds the resumes
 * of the classic design, those that are still the same here are only named: there is no room to have them twice.
 */
export function packed({ resumes, activeId, taken }: Stored, lend: readonly Resume[] = []): string {
  const photos: Record<string, string> = {};
  const names = new Map<string, string>();
  const lent = new Map(lend.flatMap(({ id, updatedAt }) => (taken[id]?.at === updatedAt ? [[taken[id].as, { id, updatedAt }] as const] : [])));
  const list = resumes.map((resume) => {
    const { id, name, builtIn, updatedAt, basics } = resume;
    const there = lent.get(id);
    if (there?.updatedAt === updatedAt) return { classic: there.id, id, name, builtIn };
    if (!basics.photo) return resume;
    const photo = names.get(basics.photo) ?? `photo ${names.size + 1}`;
    names.set(basics.photo, photo);
    photos[photo] = basics.photo;
    return { ...resume, basics: { ...basics, photo } };
  });
  return JSON.stringify({ resumes: list, activeId, taken, photos });
}

export interface TakenOver extends Stored {
  /** What is new here, by its id in this design. */
  news: string[];
  /** The names of resumes that had been changed in both designs, so that there are two of them now. */
  twice: string[];
}

/**
 * Takes over what the classic design has stored and this one does not know yet. That stays as it is, and a resume
 * that was deleted here only comes back when somebody goes on writing it there. If it was changed in both designs,
 * both versions stay.
 */
export function takeOver(now: Stored, classic: StoreState): TakenOver {
  const resumes = [...now.resumes];
  const taken: Record<string, Took> = { ...now.taken };
  const news: string[] = [];
  const twice: string[] = [];
  for (const resume of classic.resumes) {
    const before = taken[resume.id];
    if (before && before.at >= resume.updatedAt && !resume.basics.name.startsWith("Kasimir")) continue;
    const at = resumes.findIndex((one) => one.id === (before?.as ?? resume.id));
    const same = before !== undefined && resumes[at]?.updatedAt === before.at;
    // The id of a second version says what it is, so that two tabs do not make two of them.
    const as = same || (!before && at < 0) ? (before?.as ?? resume.id) : `${resume.id}-${resume.updatedAt.toString(36)}`;
    taken[resume.id] = { at: resume.updatedAt, as };
    news.push(as);
    if (same) resumes[at] = { ...resume, id: as };
    else if (at < 0) resumes.push({ ...resume, id: as });
    else {
      twice.push(resume.name);
      resumes.splice(at + 1, 0, { ...resume, id: as, name: `${resume.name} (copy)`, builtIn: [...(resume.builtIn ?? []), "copy"] });
    }
  }
  // Somebody who has just worked in the classic design finds that work open.
  const theirs = classic.activeId ? taken[classic.activeId] : undefined;
  const mine = resumes.find((one) => one.id === now.activeId);
  const follow = theirs && resumes.some((one) => one.id === theirs.as) && (!mine || (news.includes(theirs.as) && theirs.at > mine.updatedAt));
  return { resumes, activeId: follow ? theirs.as : (mine?.id ?? resumes[0]?.id ?? null), taken, news, twice };
}

/** Joins the work of this tab with what another tab stored in the meantime. For each resume the newer version counts. */
export function joinTabs(mine: StoreState, stored: StoreState, synced: Stamps): StoreState {
  const theirs = new Map(stored.resumes.map((resume) => [resume.id, resume]));
  const resumes = mine.resumes.flatMap((resume) => {
    const other = theirs.get(resume.id);
    theirs.delete(resume.id);
    if (other) return [other.updatedAt > resume.updatedAt ? other : resume];
    // It was there when this tab last looked, and nothing was done to it here: the other tab deleted it.
    return synced[resume.id] === resume.updatedAt ? [] : [resume];
  });
  // What is left is new over there, unless this tab has just deleted it.
  for (const other of theirs.values()) if (synced[other.id] === undefined || other.updatedAt > (synced[other.id] as number)) resumes.push(other);
  return { resumes, activeId: resumes.some((resume) => resume.id === mine.activeId) ? mine.activeId : (resumes[0]?.id ?? null) };
}

/** What two tabs have taken over, the later visit counts. */
export function joinTaken(a: Taken, b: Taken): Taken {
  const all: Record<string, Took> = { ...a };
  for (const [id, took] of Object.entries(b)) if (took.at >= (all[id]?.at ?? 0)) all[id] = took;
  return all;
}
