import { describe, expect, it } from "vitest";
import { exportAll, exportResumeJson, importResumes, letterText, toPlainText } from "./io";
import { demoResume } from "./sample";
import type { Resume } from "./types";

/** Without what a file does not carry. */
const content = (resume?: Resume) => JSON.parse(JSON.stringify(resume), (key, value) => (["id", "builtIn", "updatedAt"].includes(key) ? undefined : value));

describe("files of this app", () => {
  it("come back with everything that was in them", () => {
    const resume = demoResume({ template: "minimal", pageSize: "letter", pageNumbers: false });
    const { resumes, cut } = importResumes(exportResumeJson(resume));
    expect(cut).toBe(0);
    expect(content(resumes[0])).toEqual(content(resume));
    expect(resumes[0]?.id).not.toBe(resume.id);
    expect(exportResumeJson(resume)).not.toContain("builtIn");
  });
  it("hold several resumes", () => {
    expect(importResumes(exportAll([demoResume(), demoResume()])).resumes).toHaveLength(2);
  });
  it("of the first version still open", () => {
    const { letter, job, quiet, ...old } = demoResume();
    const { pageNumbers, ...settings } = old.settings;
    expect([letter, job, quiet, pageNumbers].every((value) => value !== undefined)).toBe(true);
    const [resume] = importResumes(JSON.stringify({ app: "resumeforge", version: 1, resume: { ...old, settings } })).resumes;
    expect(resume).toMatchObject({ letter: null, quiet: [], basics: { name: "Odile Fenwick" }, settings: { pageNumbers: false } });
  });
  it("say how many texts were cut short", () => {
    const resume = demoResume();
    resume.basics.name = "x".repeat(250);
    const { resumes, cut } = importResumes(exportResumeJson(resume));
    expect([cut, resumes[0]?.basics.name.length]).toEqual([1, 200]);
  });
  it("bring no scripts, no links to pictures and no strange settings with them", () => {
    const bad = { ...demoResume(), basics: { name: "x", photo: "https://tracker.example/pixel.png" }, settings: { template: "evil", accent: "red;}", fontSize: 900, margin: -5, fontPair: "x" } };
    const [resume] = importResumes(JSON.stringify({ app: "resumeforge", resume: bad })).resumes;
    expect(resume?.basics.photo).toBe("");
    expect(resume?.settings).toMatchObject({ template: "classic", fontSize: 12, margin: 8 });
    expect(resume?.settings.accent).toMatch(/^#[0-9a-f]{6}$/);
  });
  it("are refused with a reason", () => {
    expect(() => importResumes("{")).toThrow("not valid JSON");
    expect(() => importResumes('{"hello":1}')).toThrow("not a ResumeForge or JSON Resume file");
    expect(() => importResumes('{"app":"resumeforge","resumes":[]}')).toThrow("does not contain a resume");
  });
});

describe("the open JSON Resume format", () => {
  it("is taken over section by section", () => {
    const file = {
      basics: { name: "Ottilie Zwirn", label: "Umbrella Archivist", email: "o@example.com", summary: "I find things.", location: { city: "Leeds", countryCode: "GB" }, profiles: [{ network: "Site", url: "zwirn.example" }] },
      work: [{ name: "Station Hotel", position: "Porter", startDate: "2019-03-01", summary: "Nights.", highlights: ["Carried 60 cases"] }],
      education: [{ institution: "Westmere", area: "Museums", studyType: "BA", endDate: "2013" }],
      skills: [{ name: "Records", keywords: ["Labels", "Shelves"] }],
      languages: [{ language: "German", fluency: "Native" }],
      awards: [{ title: "Finder of the year", awarder: "Rail Club", date: "2020-05-01" }],
      references: [{ name: "A colleague", reference: "Finds everything." }],
    };
    const [resume] = importResumes(JSON.stringify(file)).resumes;
    expect(resume?.basics).toMatchObject({ name: "Ottilie Zwirn", headline: "Umbrella Archivist", location: "Leeds, GB" });
    expect(resume?.sections.map((section) => section.title)).toEqual(["Summary", "Work experience", "Education", "Skills", "Languages", "Awards", "References"]);
    expect(resume?.sections[1]?.items[0]).toMatchObject({ title: "Porter", subtitle: "Station Hotel", start: "2019-03", current: true, text: "Nights.\n- Carried 60 cases" });
  });
});

describe("plain text", () => {
  it("has the order of the paper and none of the marks", () => {
    const text = toPlainText(demoResume());
    expect(text.startsWith("ODILE FENWICK\nLost Property Manager\nodile.fenwick@example.com | +44 20 7946 0321 | Leeds, UK | odilefenwick.example\n")).toBe(true);
    expect(text).toContain("\n\nWORK EXPERIENCE\n---------------\nLost Property Manager, Northern Night Rail, Leeds, UK | Mar 2019 – Present\n- Raised the return rate");
    expect(text).not.toContain("**");
  });
  it("of a letter has a line between its paragraphs", () => {
    const text = letterText({ ...demoResume(), letter: { recipient: "Station\nLeeds", date: "4 May 2026", subject: "Porter", greeting: "Hello,", text: "One.\nTwo.\n- a\n- b", closing: "Bye," } });
    expect(text).toBe("Station\nLeeds\n\n4 May 2026\n\nPorter\n\nHello,\n\nOne.\n\nTwo.\n\n- a\n- b\n\nBye,\nOdile Fenwick\n");
  });
});
