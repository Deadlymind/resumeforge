import { describe, expect, it } from "vitest";
import { demoResume } from "./sample";
import { joinTabs, joinTaken, NOTHING, packed, readStored, type Stored, takeOver } from "./stored";
import type { Resume } from "./types";

const PHOTO = `data:image/jpeg;base64,${"abcd".repeat(3000)}`;
const make = (id: string, updatedAt: number, more: Partial<Resume> = {}): Resume => ({ ...demoResume(), id, name: id, builtIn: undefined, updatedAt, ...more });
const withPhoto = (resume: Resume): Resume => ({ ...resume, basics: { ...resume.basics, photo: PHOTO } });
const names = (state: { resumes: Resume[] }) => state.resumes.map((one) => `${one.id}: ${one.name} ${one.updatedAt}`);

/** As the classic design writes a resume: without letter, advert, notes and page numbers. */
const OLD = {
  id: "abc123def456",
  name: "My resume",
  updatedAt: 1_700_000_000_000,
  basics: { name: "Ottilie Zwirn", headline: "Umbrella Archivist", email: "ottilie@example.com", phone: "", location: "", website: "", links: [{ id: "l1", label: "Site", url: "zwirn.example" }], photo: "" },
  sections: [
    { id: "s1", kind: "experience", title: "Work experience", hidden: false, sidebar: false, items: [{ id: "i1", hidden: false, title: "Porter", subtitle: "Station Hotel", location: "", start: "2019-03", end: "", current: true, url: "", text: "- Carried 60 cases" }] },
    { id: "s2", kind: "custom", title: "Talks", hidden: true, sidebar: true, items: [] },
  ],
  settings: { template: "banner", accent: "#0f766e", fontPair: "garamond", fontSize: 11, lineHeight: 1.5, spacing: 1.2, margin: 20, pageSize: "letter", dateFormat: "MM/YYYY", showPhoto: false, photoShape: "square" },
};

describe("what the classic design has stored", () => {
  it("opens with every word, every setting and every id", () => {
    const [resume] = readStored(JSON.stringify({ resumes: [OLD], activeId: OLD.id }))?.resumes ?? [];
    expect(resume).toMatchObject({ id: OLD.id, name: OLD.name, updatedAt: OLD.updatedAt, letter: null });
    expect(resume?.basics.links).toEqual(OLD.basics.links);
    expect(resume?.sections.map((one) => [one.id, one.kind, one.title, one.hidden, one.sidebar])).toEqual(OLD.sections.map((one) => [one.id, one.kind, one.title, one.hidden, one.sidebar]));
    expect(resume?.sections[0]?.items[0]).toMatchObject(OLD.sections[0]?.items[0] as object);
    expect(resume?.settings).toMatchObject(OLD.settings);
    // It never had numbers on its pages.
    expect(resume?.settings.pageNumbers).toBe(false);
  });
  it("is null when it is not readable at all", () => {
    for (const text of ["", "{", "[]", "null", '{"resumes":3}']) expect(readStored(text)).toBeNull();
  });
});

describe("taking over from the classic design", () => {
  const classic = { resumes: [make("a", 100), make("b", 200)], activeId: "b" };
  const first = takeOver(NOTHING, classic);
  it("copies everything at first and opens what was open there", () => {
    expect(names(first)).toEqual(["a: a 100", "b: b 200"]);
    expect(first).toMatchObject({ activeId: "b", news: ["a", "b"], twice: [] });
  });
  it("does nothing the next time", () => {
    const again = takeOver(first, classic);
    expect(again.news).toEqual([]);
    expect(again.resumes).toEqual(first.resumes);
  });
  it("follows changes made there as long as nothing was changed here", () => {
    const next = takeOver(first, { resumes: [make("a", 150, { name: "a new" }), make("b", 200)], activeId: "a" });
    expect(names(next)).toEqual(["a: a new 150", "b: b 200"]);
    expect(next.twice).toEqual([]);
  });
  it("keeps both when a resume was changed in both designs", () => {
    const here: Stored = { ...first, resumes: first.resumes.map((one) => (one.id === "a" ? { ...one, name: "mine", updatedAt: 170 } : one)) };
    const next = takeOver(here, { resumes: [make("a", 180, { name: "theirs" }), make("b", 200)], activeId: "b" });
    expect(names(next)).toEqual(["a: mine 170", `a-${(180).toString(36)}: theirs (copy) 180`, "b: b 200"]);
    expect(next.twice).toEqual(["theirs"]);
    // Only once.
    expect(takeOver(next, { resumes: [make("a", 180, { name: "theirs" }), make("b", 200)], activeId: "b" }).news).toEqual([]);
  });
  it("does not bring back what was deleted here, unless somebody goes on writing it there", () => {
    const here: Stored = { ...first, resumes: first.resumes.filter((one) => one.id !== "a") };
    expect(takeOver(here, classic).news).toEqual([]);
    expect(names(takeOver(here, { resumes: [make("a", 300), make("b", 200)], activeId: "b" })).length).toBe(2);
  });
  it("opens what somebody has just written there, but not in the place of something newer", () => {
    const here = (updatedAt: number): Stored => ({ resumes: [make("mine", updatedAt)], activeId: "mine", taken: {} });
    expect(takeOver(here(150), classic).activeId).toBe("b");
    expect(takeOver(here(250), classic).activeId).toBe("mine");
    // Looking at another one there is no news.
    expect(takeOver({ ...first, activeId: "a" }, classic).activeId).toBe("a");
  });
  it("leaves here what was deleted there", () => {
    expect(names(takeOver(first, { resumes: [], activeId: null }))).toEqual(["a: a 100", "b: b 200"]);
  });
});

describe("the text for the storage", () => {
  const state: Stored = { resumes: [withPhoto(make("a", 1)), withPhoto(make("b", 2)), make("c", 3)], activeId: "b", taken: { a: { at: 1, as: "a" } } };
  it("holds a photo once, however many versions share it", () => {
    const text = packed(state);
    expect(text.split(PHOTO)).toHaveLength(2);
    expect(readStored(text)).toEqual(JSON.parse(JSON.stringify(state)));
    // early.ts looks for this beginning, to know that there is something to wait for.
    expect(text.startsWith('{"resumes":[{')).toBe(true);
    expect(packed(NOTHING).startsWith('{"resumes":[]')).toBe(true);
  });
  it("only names resumes that the classic design still has, when there is no room for them", () => {
    const lent = [withPhoto(make("a", 1))];
    const text = packed(state, lent);
    expect(text).toContain('"classic":"a"');
    expect(readStored(text, lent)).toEqual(JSON.parse(JSON.stringify(state)));
    // Changed there in the meantime: the text of this moment is gone, and the newer one is taken.
    expect(readStored(text, [withPhoto(make("a", 9))])?.resumes[0]?.updatedAt).toBe(9);
    // Deleted there: it is gone, and nothing else is.
    expect(readStored(text, [])?.resumes.map((one) => one.id)).toEqual(["b", "c"]);
  });
});

describe("two tabs", () => {
  const stored = { resumes: [make("a", 1), make("b", 2)], activeId: "a" };
  const synced = { a: 1, b: 2 };
  it("keep the newer version of each resume", () => {
    const mine = { resumes: [make("a", 5, { name: "here" }), make("b", 2)], activeId: "a" };
    const theirs = { resumes: [make("a", 1), make("b", 7, { name: "there" })], activeId: "b" };
    expect(names(joinTabs(mine, theirs, synced))).toEqual(["a: here 5", "b: there 7"]);
    expect(joinTabs(mine, theirs, synced).activeId).toBe("a");
  });
  it("delete for each other, but never what was just changed", () => {
    const without = { resumes: [make("b", 2)], activeId: "b" };
    expect(names(joinTabs(stored, without, synced))).toEqual(["b: b 2"]);
    expect(names(joinTabs({ ...stored, resumes: [make("a", 9), make("b", 2)] }, without, synced))).toEqual(["a: a 9", "b: b 2"]);
    // Deleted here, untouched there.
    expect(names(joinTabs(without, stored, synced))).toEqual(["b: b 2"]);
    // Deleted here while somebody went on writing it there.
    expect(names(joinTabs(without, { ...stored, resumes: [make("a", 4), make("b", 2)] }, synced))).toEqual(["b: b 2", "a: a 4"]);
  });
  it("find what the other one has added", () => {
    expect(names(joinTabs(stored, { resumes: [...stored.resumes, make("c", 3)], activeId: "c" }, synced))).toEqual(["a: a 1", "b: b 2", "c: c 3"]);
  });
  it("agree about what was taken over", () => {
    expect(joinTaken({ a: { at: 1, as: "a" }, b: { at: 5, as: "b" } }, { a: { at: 3, as: "a" }, b: { at: 2, as: "x" } })).toEqual({ a: { at: 3, as: "a" }, b: { at: 5, as: "b" } });
  });
});
