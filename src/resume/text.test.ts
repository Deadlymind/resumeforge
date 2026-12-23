import { afterEach, describe, expect, it } from "vitest";
import { setDictionary } from "../i18n";
import { formatDate, formatRange, hrefFor, isNow, joinList, leaning, normalizeBullets, parseDate, parseInline, parseLines, splitList, spoken, textStats } from "./text";

afterEach(() => setDictionary("en", {}));

describe("dates", () => {
  it("reads the ways people write a month", () => {
    for (const text of ["2024-03", "03/2024", "3.2024", "Mar 2024", "march 2024", "March, 2024", "2024/3", "2024-03-15", "15.3.2024"]) expect(parseDate(text)).toEqual({ year: 2024, month: 3 });
    expect(parseDate("Sept 2019")).toEqual({ year: 2019, month: 9 });
    expect(parseDate("2024")).toEqual({ year: 2024, month: 0 });
    // Not a month, and not a year of anybody who is looking for a job.
    for (const text of ["13/2024", "00/2024", "2024-13", "2024-00", "3/1024", "2101-03", "Summer 2020", "1024", ""]) expect(parseDate(text)).toBeNull();
  });
  it("prints them in every format, and leaves alone what is no date", () => {
    expect(["MMM YYYY", "MMMM YYYY", "MM/YYYY", "YYYY"].map((format) => formatDate("2021-09", format as "YYYY"))).toEqual(["Sep 2021", "September 2021", "09/2021", "2021"]);
    expect(formatDate("Summer 2020", "MM/YYYY")).toBe("Summer 2020");
    expect(formatDate("2021", "MMM YYYY")).toBe("2021");
  });
  it("prints a stretch of time once when both ends are the same", () => {
    expect(formatRange({ start: "2019-03", end: "", current: true }, "MMM YYYY")).toBe("Mar 2019 – Present");
    expect(formatRange({ start: "2019-03", end: "2019-08", current: false }, "YYYY")).toBe("2019");
    expect(formatRange({ start: "", end: "2019-08", current: false }, "YYYY")).toBe("2019");
  });
  it("reads months in the language of the page, also for dates in English", () => {
    setDictionary("de", { Present: "Heute" });
    expect(parseDate("März 2024")).toEqual({ year: 2024, month: 3 });
    expect(parseDate("Mar 2024")).toEqual({ year: 2024, month: 3 });
    const item = { start: "März 2019", end: "heute", current: false };
    expect(formatRange(item, "MMM YYYY")).toBe("März 2019 – Heute");
    expect(spoken({ english: true }, () => formatRange(item, "MMM YYYY"))).toBe("Mar 2019 – Present");
  });
  it("takes a word for now as it is", () => {
    for (const word of ["now", "Present", " today ", "to date"]) expect(isNow(word)).toBe(true);
    expect(isNow("Summer 2020")).toBe(false);
    expect(formatDate("now", "MM/YYYY")).toBe("now");
    setDictionary("de", { Present: "Heute" });
    expect(isNow("heute")).toBe(true);
  });
});

describe("text", () => {
  it("runs the way of its first letter", () => {
    expect(leaning("أعادت 9300 مظلة (Umbrellas)")).toBe("rtl");
    expect(leaning("3 שנים")).toBe("rtl");
    expect(leaning("1. Returned umbrellas to ليلى")).toBe("ltr");
    // Years say nothing: they follow the page.
    expect(leaning("2019 – 2021")).toBeNull();
  });
  it("tells points from paragraphs and drops empty lines", () => {
    expect(parseLines("Intro\n\n- one\n• two\n-\n  * three")).toEqual([
      { type: "para", text: "Intro" },
      { type: "bullet", text: "one" },
      { type: "bullet", text: "two" },
      { type: "bullet", text: "three" },
    ]);
  });
  it("tidies pasted lists, and keeps a single number at the start of a line", () => {
    expect(normalizeBullets("• one\n– two")).toBe("- one\n- two");
    expect(normalizeBullets("1. one\n2. two")).toBe("- one\n- two");
    expect(normalizeBullets("3. place in the finals")).toBe("3. place in the finals");
  });
  it("finds bold and italic words, also together", () => {
    expect(parseInline("a **b** c *d* ***e***")).toEqual([{ text: "a " }, { text: "b", bold: true }, { text: " c " }, { text: "d", italic: true }, { text: " " }, { text: "e", bold: true, italic: true }]);
    // A sum is no formatting.
    expect(parseInline("2 * 3 * 4")).toEqual([{ text: "2 * 3 * 4" }]);
  });
  it("divides lists at commas, but not inside of brackets", () => {
    expect(splitList("AWS (EC2, S3), Docker; Git\n- Figma")).toEqual(["AWS (EC2, S3)", "Docker", "Git", "Figma"]);
    expect(joinList(["a", "b"])).toBe("a, b");
  });
  it("counts what is printed", () => {
    expect(textStats("- **Raised** the rate\n- Cut the queue")).toEqual({ chars: 37, words: 6, bullets: 2, longBullets: 0 });
  });
});

describe("links", () => {
  it("makes links of addresses, and of nothing else", () => {
    expect(hrefFor("odilefenwick.example")).toBe("https://odilefenwick.example");
    expect(hrefFor("http://a.example/b")).toBe("http://a.example/b");
    expect(hrefFor("me@work.example")).toBe("mailto:me@work.example");
    expect(hrefFor("example.com:8080/x")).toBe("https://example.com:8080/x");
    for (const text of ["javascript:alert(1)", "data:text/html,x", "just words", ""]) expect(hrefFor(text)).toBeUndefined();
  });
  it("dials one number, without the zero in brackets", () => {
    expect(hrefFor("+44 (0)20 7946 0321", "phone")).toBe("tel:+442079460321");
    expect(hrefFor("020 7946 0321 / 0322", "phone")).toBe("tel:02079460321");
    expect(hrefFor("112", "phone")).toBeUndefined();
  });
});
