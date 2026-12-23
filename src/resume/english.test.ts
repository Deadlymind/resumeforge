import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { inEnglish, locale, setDictionary, t } from "../i18n";
import { blankResume, newItem, newSection } from "./defaults";
import { toPlainText } from "./io";
import { notesOf } from "./notes";
import { ops } from "./ops";
import { blocksOf, outlineOf, pageNumber, textOf } from "./outline";
import { presentResume } from "./presentation";
import type { Resume } from "./types";

// Somebody in Germany who applies in England: the page is in German and the resume is in English.
const GERMAN = { "Work experience": "Berufserfahrung", Present: "heute", "{page} of {total}": "{page} von {total}", "Lost Property Manager": "Leitung Fundbüro" };
const written = (text: string): Resume => ({
  ...blankResume(),
  sections: [newSection("experience", { id: "work", builtIn: ["title"], items: [newItem({ id: "job", title: "Night Porter", start: "2019-03", current: true, text })] })],
});
const ENGLISH = "- I carried the cases of all the guests to their rooms, and none of them was lost";
const linesOf = (resume: Resume) => blocksOf(outlineOf(presentResume(resume))).map(textOf);
const noteOf = (resume: Resume) => notesOf(presentResume(resume), outlineOf(presentResume(resume))).find((note) => note.id === "english");

beforeEach(() => setDictionary("de", GERMAN));
afterEach(() => setDictionary("en", {}));

describe("English dates and headings on a page in another language", () => {
  it("follow the page until somebody asks for English ones", () => {
    const resume = written(ENGLISH);
    expect(linesOf(resume).slice(0, 2)).toEqual(["Berufserfahrung", "Night Porter März 2019 – heute"]);
    const english = ops.settings({ english: true })(resume);
    expect(linesOf(english).slice(0, 2)).toEqual(["Work experience", "Night Porter Mar 2019 – Present"]);
    expect([pageNumber(resume, 2, 3), pageNumber(english, 2, 3)]).toEqual(["2 von 3", "2 of 3"]);
    expect(toPlainText(presentResume(english))).toContain("WORK EXPERIENCE\n---------------\nNight Porter | Mar 2019 – Present");
    // The page around it stays in German.
    expect([locale(), t("Present")]).toEqual(["de", "heute"]);
  });

  it("are offered beside the first line that needs them, and only there", () => {
    const note = noteOf(written(ENGLISH));
    expect(note?.block).toBe("work/title");
    const action = note?.action;
    if (!action || !("recipe" in action)) throw new Error("The note has nothing to click");
    const english = action.recipe(written(ENGLISH));
    expect(english.settings.english).toBe(true);
    expect(noteOf(english)).toBeUndefined();
    // Nothing to offer to a German text, and nothing on an English page.
    expect(noteOf(written("- Ich habe die Koffer der Gäste auf die Zimmer gebracht und nicht einen verloren"))).toBeUndefined();
    setDictionary("en", {});
    expect(noteOf(written(ENGLISH))).toBeUndefined();
  });

  it("leave the page in its language when something fails", () => {
    expect(() =>
      inEnglish(() => {
        throw new Error("no");
      }),
    ).toThrow("no");
    expect(locale()).toBe("de");
  });
});
