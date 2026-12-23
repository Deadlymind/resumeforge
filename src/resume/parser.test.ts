import { describe, expect, it } from "vitest";
import { outlineOf } from "./outline";
import { fileRows, findings, phoneIn } from "./parser";
import { demoResume } from "./sample";
import type { Resume } from "./types";

const unclear = (resume: Resume): string[] | undefined => findings(resume, outlineOf(resume)).find((one) => one.id === "sections")?.unclear;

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
    expect(unclear(resume)).toEqual(["Where the umbrellas were"]);
  });

  it("knows telephone numbers from many countries, and no dates or years", () => {
    for (const number of ["(415) 555-0132", "415-555-0132", "+44 20 7946 0321", "01632 960114", "+49 151 23456789", "06 12 34 56 78", "+1 (415) 555.0132"]) expect(phoneIn(`odile@example.com ${number} Leeds`)?.trim()).toBe(number);
    for (const text of ["2019 2020 2021", "15.03.2019", "2019-03", "41,000 items in 14 minutes", "10115 Berlin"]) expect(phoneIn(text)).toBeUndefined();
  });

  it("says nothing about headings in a language the page is not in", () => {
    const resume = demoResume();
    const [summary, work] = resume.sections as [Resume["sections"][number], Resume["sections"][number]];
    const rename = (title: string, text: string): Resume => ({ ...resume, sections: [{ ...summary, title: "Summary", items: summary.items.map((item) => ({ ...item, text })) }, { ...work, title }] });
    expect(unclear(rename("Опыт работы", "Kept short."))).toEqual([]);
    const german = rename("Berufserfahrung", "Ich leite seit acht Jahren das Fundbüro der Bahn und habe dort mit den Kollegen ein Verzeichnis für die Schirme gebaut. Es ist in vier Sekunden durchsucht.");
    expect(unclear({ ...german, sections: german.sections.map((section) => ({ ...section, items: section === german.sections[0] ? section.items : [] })) })).toEqual([]);
    expect(unclear(rename("Berufserfahrung", "Kept short."))).toEqual(["Berufserfahrung"]);
  });
});
