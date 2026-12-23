import { describe, expect, it } from "vitest";
import { blankResume, newItem, newSection } from "./defaults";
import { lengthNote, lineToTop, notesOf, weakStart } from "./notes";
import { blocksOf, outlineOf } from "./outline";
import { demoResume } from "./sample";
import type { Item, Resume } from "./types";

const withJob = (item: Partial<Item>): Resume => ({ ...demoResume(), sections: [newSection("experience", { id: "work", items: [newItem({ id: "job", title: "Porter", subtitle: "Station Hotel", start: "2019", end: "2020", ...item })] })] });
const said = (resume: Resume) => notesOf(resume, outlineOf(resume)).map((note) => note.text);

describe("notes beside the paper", () => {
  it("find the weak beginning in the example, and nothing else there", () => {
    const resume = demoResume();
    const [note, ...rest] = notesOf(resume, outlineOf(resume));
    expect(note?.text).toBe("Starts with “Responsible”. A verb says what you did: led, built, cut.");
    expect(rest).toEqual([]);
    // The mark is on that word.
    const block = blocksOf(outlineOf(resume)).find((one) => one.key === note?.mark?.block);
    expect(block?.parts[0]?.text.slice(note?.mark?.from, note?.mark?.to)).toBe("Responsible");
  });
  it("know verbs from nouns", () => {
    for (const text of ["Responsible for stock", "Management of stock", "Implementation of SAP", "Our best seller"]) expect(weakStart(text)).not.toBeNull();
    for (const text of ["Managed stock", "Led 7 people", "Document the process", "Position the brand", "Finance the club", "3 teams led"]) expect(weakStart(text)).toBeNull();
  });
  it("say nothing on an empty page", () => {
    expect(said(blankResume("x"))).toEqual([]);
    const named = blankResume("x");
    named.basics.name = "Ottilie Zwirn";
    expect(said(named)).toEqual([]);
  });
  it("miss the ways to reach somebody once there is something to read", () => {
    const resume = withJob({ text: "- Carried 60 cases" });
    resume.basics = { ...resume.basics, name: "", email: "", phone: "" };
    expect(said(resume)).toEqual(["Your name is missing.", "No email address yet, so nobody can answer you.", "No phone number. Many recruiters call first."]);
    resume.basics = { ...resume.basics, name: "O", email: "ottilie@", phone: "1" };
    expect(said(resume)).toEqual(["This email address looks incomplete."]);
  });
  it("miss dates, and point out one that is no date", () => {
    expect(said(withJob({ start: "", end: "", text: "- Carried 60 cases" }))).toEqual(["No dates here. Readers look for them."]);
    expect(said(withJob({ end: "last summer", text: "- Carried 60 cases" }))).toEqual(["“last summer” is printed as you typed it. A month and a year can be formatted, such as 03/2021."]);
  });
  it("ask for a figure, and offer to move one up", () => {
    expect(said(withJob({ text: "- Carried cases\n- Woke nobody" }))).toEqual(["No figure in any of these points. How many, how much, how often?"]);
    const text = "- Carried cases\n- Woke nobody\n- Climbed 900 stairs a night";
    const resume = withJob({ text });
    const [note] = notesOf(resume, outlineOf(resume));
    expect(note?.text).toContain("stands in place 3");
    const next = note?.action && "recipe" in note.action ? note.action.recipe(resume) : resume;
    expect(next.sections[0]?.items[0]?.text).toBe("- Climbed 900 stairs a night\n- Carried cases\n- Woke nobody");
    expect(said(next)).toEqual([]);
  });
  it("keep the lines above a list where they are", () => {
    expect(lineToTop("Intro\n- a\n- b 5", 2)).toBe("Intro\n- b 5\n- a");
  });
  it("speak about the length only when it helps", () => {
    const [first] = blocksOf(outlineOf(demoResume()));
    expect(lengthNote(1, 0.05, first)).toBeNull();
    expect(lengthNote(2, 0.8, first)).toBeNull();
    expect(lengthNote(2, 0.1, first)?.action).toMatchObject({ fit: 1 });
    expect(lengthNote(3, 0.9, first)?.action).toMatchObject({ fit: 2 });
    expect(lengthNote(6, 0.9, first)?.action).toBeUndefined();
  });
});
