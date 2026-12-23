import { crc32 as sumOf, inflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { demoResume } from "@/resume/sample";
import type { Resume } from "@/resume/types";
import { makeDocx } from "./write";
import { crc32, zip } from "./zip";

function unzip(bytes: Uint8Array): Record<string, string> {
  const data = Buffer.from(bytes);
  const out: Record<string, string> = {};
  // From the list at the end, as every program reads it.
  const end = data.length - 22;
  expect(data.readUInt32LE(end)).toBe(0x06054b50);
  let at = data.readUInt32LE(end + 16);
  for (let i = 0; i < data.readUInt16LE(end + 10); i += 1) {
    expect(data.readUInt32LE(at)).toBe(0x02014b50);
    const [method, sum, packed, size, length, file] = [data.readUInt16LE(at + 10), data.readUInt32LE(at + 16), data.readUInt32LE(at + 20), data.readUInt32LE(at + 24), data.readUInt16LE(at + 28), data.readUInt32LE(at + 42)];
    const name = data.toString("utf8", at + 46, at + 46 + length);
    const start = file + 30 + data.readUInt16LE(file + 26);
    const body = data.subarray(start, start + packed);
    const text = method === 8 ? inflateRawSync(body) : body;
    expect([name, text.length, sumOf(text)]).toEqual([name, size, sum]);
    out[name] = text.toString("utf8");
    at += 46 + length;
  }
  return out;
}
const about = { title: "Odile Fenwick, Resume", subject: "Lost Property Manager", language: "en" };
const files = async (resume: Resume, sheaf: "resume" | "letter" = "resume") => unzip(await makeDocx(resume, sheaf, about));
/** Every opened tag is closed again, in the right order. */
function balanced(xml: string): boolean {
  const open: string[] = [];
  for (const [, close, name, self] of xml.matchAll(/<(\/?)([\w:]+)[^<>]*?(\/?)>/g)) {
    if (self) continue;
    if (close) {
      if (open.pop() !== name) return false;
    } else open.push(name as string);
  }
  return open.length === 0;
}

describe("the ZIP container", () => {
  it("has the sums that everybody else works out", () => {
    for (const text of ["", "a", "The quick brown fox", "ü".repeat(5000)]) expect(crc32(Buffer.from(text))).toBe(sumOf(Buffer.from(text)));
  });
  it("gives back what was put in", async () => {
    const content = unzip(await zip([{ name: "a.txt", data: Buffer.from("x".repeat(9000)) }, { name: "ü/b.txt", data: Buffer.from("tiny") }]));
    expect(content).toEqual({ "a.txt": "x".repeat(9000), "ü/b.txt": "tiny" });
  });
});

describe("the Word file", () => {
  it("is made of the parts that Word looks for", async () => {
    const parts = await files(demoResume());
    expect(Object.keys(parts)[0]).toBe("[Content_Types].xml");
    for (const [name, text] of Object.entries(parts)) expect(balanced(text), name).toBe(true);
    const links = [...(parts["word/document.xml"] ?? "").matchAll(/r:id="(rId\d+)"/g)].map(([, id]) => id);
    expect(links.length).toBeGreaterThan(3);
    for (const id of links) expect(parts["word/_rels/document.xml.rels"]).toContain(`Id="${id}"`);
    // Every style that is used exists.
    const styles = new Set([...(parts["word/styles.xml"] ?? "").matchAll(/w:styleId="(\w+)"/g)].map(([, id]) => id));
    for (const [, id] of (parts["word/document.xml"] ?? "").matchAll(/w:(?:p|r)Style w:val="(\w+)"/g)) expect(styles.has(id), id).toBe(true);
  });
  it("has the paper of the resume, in twentieths of a point", async () => {
    expect((await files(demoResume({ pageSize: "a4" })))["word/document.xml"]).toContain('<w:pgSz w:w="11906" w:h="16838"/>');
    expect((await files(demoResume({ pageSize: "letter" })))["word/document.xml"]).toContain('<w:pgSz w:w="12240" w:h="15840"/>');
  });
  it("writes signs that mean something in XML as text, and drops what may not stand there", async () => {
    const resume = demoResume();
    resume.basics.name = 'A <b> & "c"\u0007\ufffe';
    const text = (await files(resume))["word/document.xml"] ?? "";
    expect(text).toContain("A &lt;b&gt; &amp; &quot;c&quot;</w:t>");
    expect(balanced(text)).toBe(true);
  });
  it("runs from right to left for a resume in Arabic", async () => {
    const resume = demoResume();
    resume.basics = { ...resume.basics, builtIn: undefined, name: "ليلى مظلة", headline: "أمينة المفقودات", location: "" };
    resume.sections = [];
    resume.letter = null;
    const text = (await files(resume))["word/document.xml"] ?? "";
    expect(text).toContain("<w:bidi/>");
    expect(text).toContain("<w:rtl/>");
    expect((await files(demoResume()))["word/document.xml"]).not.toContain("bidi");
  });
  it("holds the letter alone when the letter is asked for", async () => {
    const text = (await files(demoResume(), "letter"))["word/document.xml"] ?? "";
    expect(text).toContain("Dear hiring team,");
    expect(text).not.toContain("Raised the return rate");
  });
});
