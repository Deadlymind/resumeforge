import { describe, expect, it } from "vitest";
import { DESIGNS } from "./designs";
import { figuresIn, LIMIT, lookAt, SECONDS, WORDS_PER_SECOND } from "./look";
import { newItem } from "./defaults";
import { ops } from "./ops";
import { blocksOf, countWords, outlineOf } from "./outline";
import { demoResume } from "./sample";
import type { Resume, TemplateId } from "./types";

const stops = (resume: Resume) => lookAt(outlineOf(resume), resume.settings.template).stops.map((stop) => stop.text);

describe("the first look", () => {
  it("is 28 words long: four a second for seven seconds", () => {
    expect([SECONDS, WORDS_PER_SECOND, LIMIT]).toEqual([7, 4, 28]);
    for (const template of Object.keys(DESIGNS) as TemplateId[]) {
      const outline = outlineOf(demoResume({ template }));
      const look = lookAt(outline, template);
      expect(look.words).toHaveLength(28);
      expect(look.total).toBe(countWords(outline));
      // Every word is where the look says it is, and none is read twice.
      const blocks = new Map(blocksOf(outline).map((block) => [block.key, block]));
      const places = look.words.map(({ block, part, from, to }) => {
        const text = blocks.get(block)?.parts.find((one) => one.id === part)?.text.slice(from, to) ?? "";
        expect(text).toMatch(/^\S+$/);
        return `${block} ${part} ${from}`;
      });
      expect(new Set(places).size).toBe(28);
    }
  });
  it("goes from the name to the summary and the newest job", () => {
    const [name, headline, summary, job, employer] = stops(demoResume());
    expect([name, headline, job, employer]).toEqual(["Odile Fenwick", "Lost Property Manager", "Lost Property Manager", "Northern Night Rail"]);
    expect(summary).toMatch(/^Eleven years of giving/);
  });
  it("finds the figure in a line, and bold words", () => {
    const [, work] = demoResume().sections;
    const text = "- Raised the return rate from 18% to 63% by photographing\n- Wrote a very long book with **three hundred** pictures";
    const resume = ops.patchItem(work?.id ?? "", work?.items[0]?.id ?? "", { text })({ ...demoResume(), sections: demoResume().sections.filter((one) => one.kind === "experience") });
    expect(stops(resume)).toContain("Raised the return … 18% to 63%");
    expect(stops(resume)).toContain("Wrote a very … three hundred");
  });
  it("sees another beginning when the sections are in another order", () => {
    const skills = demoResume({ template: "classic" }, "skills");
    // The name of the first group and four of its words.
    expect(stops(skills).slice(2, 4)).toEqual(["Service", "Customer service, Complaint handling"]);
    // One look to the side as well, where a design has a second column.
    expect(stops(demoResume({ template: "modern" }))).toContain("Customer service, Complaint handling");
  });
  it("sees nothing on an empty page", () => {
    const empty: Resume = { ...demoResume(), sections: [], basics: { ...demoResume().basics, name: "", headline: "", email: "", phone: "", location: "", website: "", links: [] } };
    expect(lookAt(outlineOf(empty), "classic")).toEqual({ words: [], stops: [], total: 0 });
    const only = ops.addItem("none", newItem({ title: "x" }))(empty);
    expect(stops(only)).toEqual([]);
  });
});

describe("figures", () => {
  it("are amounts, and neither years nor names", () => {
    const found = (text: string) => figuresIn(text).map(({ from, to }) => text.slice(from, to));
    expect(found("Grew sales by 18% to £2.4M in 2023 with 12 people")).toEqual(["18%", "£2.4M", "12"]);
    expect(found("Since 2019, B2B and H2O")).toEqual([]);
    expect(found("Saved $1,200,000.")).toEqual(["$1,200,000"]);
  });
});
