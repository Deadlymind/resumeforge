import { describe, expect, it } from "vitest";
import { outlineOf } from "./outline";
import { fileRows, findings } from "./parser";
import { demoResume } from "./sample";

const rows = (template: "classic" | "modern" | "compact") => {
  const resume = demoResume({ template });
  return fileRows(outlineOf(resume), resume).flat().map((row) => row.text);
};

describe("what software reads", () => {
  it("has the lines of one column as they stand on the paper", () => {
    const classic = rows("classic");
    expect(classic).toContain("Service: Customer service, Complaint handling, Queue management");
    expect(classic.slice(-3)).toEqual(["Certifications", "First Aid at Work  Mar 2024", "Ridings Training"]);
    expect(rows("compact")).toContain("Lost Property Manager, Northern Night Rail, Leeds, UK  Mar 2019 – Present");
  });

  it("has the column at the side behind the main one, with its own lines", () => {
    const modern = rows("modern");
    const [school, contact, skills] = ["Dissertation on what people leave behind, and why they come back for it.", "Contact", "Skills"].map((text) => modern.indexOf(text)) as [number, number, number];
    expect(school).toBeGreaterThan(0);
    expect(contact).toBe(school + 1);
    expect(modern.slice(skills, skills + 3)).toEqual(["Skills", "Service", "Customer service, Complaint handling, Queue management"]);
    expect(modern.slice(-3)).toEqual(["First Aid at Work", "Ridings Training", "Mar 2024"]);
  });

  it("finds the name, the addresses, the sections and the dates of the example", () => {
    const resume = demoResume();
    const found = Object.fromEntries(findings(resume, outlineOf(resume)).map((one) => [one.id, one]));
    expect([found.name?.found, found.email?.found, found.phone?.found]).toEqual([["Odile Fenwick"], ["odile.fenwick@example.com"], ["+44 20 7946 0321"]]);
    expect(found.sections?.unclear).toEqual([]);
    expect(found.dates?.found).toHaveLength(4);
    resume.sections[1] = { ...(resume.sections[1] as (typeof resume.sections)[number]), title: "Where the umbrellas were" };
    expect(findings(resume, outlineOf(resume)).find((one) => one.id === "sections")?.unclear).toEqual(["Where the umbrellas were"]);
  });
});
