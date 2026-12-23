import { describe, expect, it } from "vitest";
import { compare, wordDiff } from "./compare";
import { newItem, newSection } from "./defaults";
import { fitTo, TIGHT, tighten } from "./fit";
import { ops } from "./ops";
import { demoResume } from "./sample";

describe("two versions of a resume", () => {
  it("differ in the words that were changed, and in no others", () => {
    expect(wordDiff("Raised the rate to 63%", "Raised the return rate to 71%")).toEqual([
      { text: "Raised the ", in: "both" },
      { text: "return ", in: "new" },
      { text: "rate to ", in: "both" },
      { text: "63%", in: "old" },
      { text: "71%", in: "new" },
    ]);
    // Both can be put together again.
    const [a, b] = ["one two three four", "zero two four five"];
    const pieces = wordDiff(a, b);
    expect(pieces.filter((piece) => piece.in !== "new").map((piece) => piece.text).join("")).toBe(a);
    expect(pieces.filter((piece) => piece.in !== "old").map((piece) => piece.text).join("")).toBe(b);
  });
  it("are the same when nothing was changed, also under another name", () => {
    expect(compare(demoResume(), { ...demoResume(), name: "copy", id: "other" })).toEqual({ sections: [], design: [], same: true });
  });
  it("show only the sections with changes, and settings with their names", () => {
    const first = demoResume();
    const [, work] = first.sections;
    const second = ops.settings({ template: "modern", fontSize: 9.5 })(ops.patchItem(work?.id ?? "", work?.items[0]?.id ?? "", { subtitle: "Southern Night Rail" })(first));
    const { sections, design, same } = compare(first, second);
    expect(same).toBe(false);
    expect(sections.map((one) => one.title)).toEqual(["Work experience"]);
    expect(sections[0]?.lines.filter((line) => line.changed)).toHaveLength(1);
    expect(design).toEqual([
      { name: "Template", before: "Classic", after: "Modern" },
      { name: "Font size", before: "10 pt", after: "9.5 pt" },
    ]);
  });
  it("show a section that only one of them has", () => {
    const first = demoResume();
    const second = ops.addSection("custom", newSection("custom", { title: "Talks", items: [newItem({ title: "On hats" })] }))(first);
    const { sections } = compare(first, second);
    expect(sections).toEqual([{ title: "Talks", lines: [{ pieces: [{ text: "On hats", in: "new" }], changed: true }] }]);
    expect(compare(second, first).sections[0]?.lines[0]?.pieces[0]?.in).toBe("old");
  });
});

describe("fitting to a number of pages", () => {
  const { settings } = demoResume();
  it("changes nothing when it fits already", async () => {
    expect(await fitTo(settings, 1, () => 1)).toEqual({ settings, pages: 1, fits: true });
  });
  it("tightens the spaces first and the type last", () => {
    const little = tighten(settings, 0.25);
    expect(little.spacing).toBeLessThan(settings.spacing);
    expect([little.margin, little.fontSize]).toEqual([settings.margin, settings.fontSize]);
    expect(tighten(settings, 1)).toMatchObject(TIGHT);
    // Whoever chose less than that keeps it.
    expect(tighten({ ...settings, margin: 8, fontSize: 8.5 }, 1)).toMatchObject({ margin: 8, fontSize: 8.5 });
  });
  it("stops at the loosest look that fits", async () => {
    // A page more as soon as the lines are higher than 1.3.
    const { settings: found, fits } = await fitTo(settings, 1, ({ lineHeight }) => (lineHeight > 1.3 ? 2 : 1), 10);
    expect(fits).toBe(true);
    expect(found.lineHeight).toBeLessThanOrEqual(1.3);
    expect(found.lineHeight).toBeGreaterThan(1.28);
    expect(found.fontSize).toBe(settings.fontSize);
  });
  it("says so when nothing helps, with the number of pages it would need", async () => {
    expect(await fitTo(settings, 1, () => 3)).toMatchObject({ pages: 3, fits: false });
  });
});
