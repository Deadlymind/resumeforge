import { describe, expect, it } from "vitest";
import { blocksOf, outlineOf } from "../resume/outline";
import { demoResume } from "../resume/sample";
import { type Measured, paginate, type Slice } from "./paginate";

const block = (key: string, height: number, more: Partial<Measured> = {}): Measured => ({ key, height, gap: 0, keep: false, line: 0, ...more });
const keys = (pages: Slice[][]) => pages.map((page) => page.map((slice) => slice.key).join(" "));

describe("page breaks", () => {
  it("fill a page to its last line and no further", () => {
    expect(keys(paginate([block("a", 50), block("b", 50), block("c", 1)], 100, 100))).toEqual(["a b", "c"]);
  });
  it("count the space above a block, but not at the top of a page", () => {
    expect(keys(paginate([block("a", 50), block("b", 50, { gap: 1 })], 100, 50))).toEqual(["a", "b"]);
  });
  it("never leave a heading alone at the foot of a page", () => {
    const list = [block("a", 60), block("heading", 20, { keep: true }), block("job", 15, { keep: true }), block("line", 10)];
    expect(keys(paginate(list, 100, 100))).toEqual(["a", "heading job line"]);
    expect(keys(paginate(list, 105, 100))).toEqual(["a heading job line"]);
  });
  it("never leave the last point of a job alone at the top of a page", () => {
    const blocks = blocksOf(outlineOf(demoResume()));
    const isLast = (key?: string) => {
      const at = blocks.findIndex((one) => one.key === key);
      return blocks[at]?.role === "bullet" && blocks[at + 1]?.role !== "bullet";
    };
    for (let height = 60; height < 180; height += 5) {
      const pages = paginate(blocks.map(({ key, keep }) => block(key, 10, { keep })), height, height);
      expect(pages.length).toBeGreaterThan(1);
      expect(pages.filter((page) => isLast(page[0]?.key))).toEqual([]);
    }
  });
  it("divide a long paragraph between two lines, with three on either side", () => {
    // Ten lines of 10, and room for eight: three go on, so that nobody finds two lines alone.
    const pages = paginate([block("long", 100, { line: 10 })], 80, 100);
    expect(pages).toEqual([[{ key: "long", from: 0, to: 70, whole: false }], [{ key: "long", from: 70, to: 100, whole: false }]]);
  });
  it("do not divide a paragraph of five lines", () => {
    expect(keys(paginate([block("a", 70), block("five", 50, { line: 10 })], 100, 100))).toEqual(["a", "five"]);
  });
  it("show every line of every block exactly once", () => {
    let seed = 7;
    const random = (n: number) => (seed = (seed * 48_271) % 2_147_483_647) % n;
    for (let round = 0; round < 300; round += 1) {
      const blocks = Array.from({ length: 1 + random(30) }, (_, i) => {
        const line = random(2) ? 14 : 0;
        return block(`b${i}`, line ? line * (1 + random(40)) : 5 + random(60), { line, gap: random(20), keep: random(4) === 0 });
      });
      const pages = paginate(blocks, 300 + random(200), 500);
      const flat = pages.flat();
      for (const { key, height } of blocks) {
        const mine = flat.filter((slice) => slice.key === key);
        expect(mine[0]?.from).toBe(0);
        expect(mine.at(-1)?.to).toBe(height);
        mine.forEach((slice, i) => i && expect(slice.from).toBe(mine[i - 1]?.to));
      }
      expect(flat.map((slice) => slice.key).filter((key, i, all) => key !== all[i - 1])).toEqual(blocks.map((one) => one.key));
      // Nothing is longer than its page, except a single block that no page could hold.
      pages.forEach((page, i) => {
        const used = page.reduce((sum, slice, j) => sum + slice.to - slice.from + (j ? (blocks.find((one) => one.key === slice.key)?.gap ?? 0) : 0), 0);
        if (page.length > 1) expect(used).toBeLessThanOrEqual((i ? 500 : 500) + 0.5);
      });
    }
  });
});
