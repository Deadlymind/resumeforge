// The files that leave the app, read the way other people's programs read them.
import { writeFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { newItem, newSection } from "../src/resume/defaults";
import { demoResume } from "../src/resume/sample";
import type { Resume, TemplateId } from "../src/resume/types";
import { openReader, readAloud, type ReadPdf, readPdf } from "./pdf";
import { choose, dense, downloaded, kept, longResume, MORE_MENU, onPaper, openWith, paper, pick, unzip } from "./resumes";
import { png } from "./samples";
import { report, settle, shoot, watch } from "./site";

const TEMPLATES: readonly TemplateId[] = ["classic", "modern", "compact", "minimal", "banner"];

const pdfOf = async (page: Page) => (await downloaded(page, () => page.getByRole("button", { name: "Download PDF" }).click())).data;
const wordsOf = (pdf: ReadPdf) => dense(pdf.pages.join("\n"));
/** The words as "What software reads" shows them. */
async function promised(page: Page): Promise<string> {
  await pick(page, "What the paper shows", "What software reads");
  const rows = await page.locator(".file-text p").allTextContents();
  await pick(page, "What the paper shows", "Page");
  return dense(rows.join("\n"));
}
/** A paragraph may go on over the page, with the line at the foot in between: "1 of 2". So the text is compared without these lines. */
const withoutFeet = (text: string, resume: Resume, pages: number) => Array.from({ length: pages }, (_, i) => dense(`${i ? resume.basics.name : ""}${i + 1} of ${pages}`)).reduceRight((rest, foot) => rest.replace(foot, ""), text);

for (const template of TEMPLATES) {
  test(`the paper, the PDF and the printed pages of ${template} agree`, async ({ page }) => {
    test.setTimeout(90_000);
    const problems = watch(page);
    await page.setViewportSize({ width: 880, height: 1300 });
    for (const resume of [demoResume({ template }), longResume({ template, pageSize: "letter" })]) {
      const name = `${template}-${resume.settings.pageSize}`;
      await openWith(page, kept(resume));
      await page.getByRole("button", { name: "Preview" }).click();
      await shoot(page, `paper-${name}`, true);
      const pages = await paper(page).locator("[data-rf-page]").count();
      // The long one has a paragraph that is longer than a page, so it goes on over the break in every design.
      expect(await paper(page).locator("[data-part]").count() > 0, "a paragraph on two pages").toBe(pages > 1);
      const text = withoutFeet(await promised(page), resume, pages);

      const reader = await openReader(page.context());
      const data = await pdfOf(page);
      const pdf = await readPdf(reader, data);
      await shoot(reader, `pdf-${name}`, true);
      report(`pdf-${name}`, { ...pdf, bytes: data.length });
      expect(pdf.pages.length, "pages of the PDF").toBe(pages);
      // Every word once, in the promised order: a line that is cut at the end of a page would be there twice or not at all.
      expect(withoutFeet(wordsOf(pdf), resume, pages)).toBe(text);
      expect(pdf.clashes).toEqual([]);
      expect(pdf.missing).toEqual([]);
      expect(pdf.links).toContain("mailto:odile.fenwick@example.com");
      expect(pdf.size.map(Math.round)).toEqual(resume.settings.pageSize === "a4" ? [595, 842] : [612, 792]);

      // What the browser prints. This way it never adds margins of its own, so the page has to say that it wants none.
      const margins = await page.evaluate(() => {
        window.dispatchEvent(new Event("beforeprint"));
        const rules = [...document.styleSheets].flatMap((sheet) => [...sheet.cssRules]).filter((rule) => rule instanceof CSSPageRule);
        const found = rules.map((rule) => rule.style.margin);
        window.dispatchEvent(new Event("afterprint"));
        return found;
      });
      expect(margins).toEqual(["0px"]);
      const printed = await page.pdf({ preferCSSPageSize: true, printBackground: true });
      const onPrinter = await readPdf(reader, printed);
      await shoot(reader, `print-${name}`, true);
      expect(onPrinter.pages.length, "printed pages").toBe(pages);
      expect(onPrinter.size.map(Math.round)).toEqual(pdf.size.map(Math.round));
      expect(withoutFeet(wordsOf(onPrinter), resume, pages)).toBe(text);
      await reader.close();
    }
    expect(problems).toEqual([]);
  });
}

test("the example fits on one page in every design and on both papers", async ({ page }) => {
  for (const template of TEMPLATES)
    for (const pageSize of ["a4", "letter"] as const) {
      await openWith(page, kept(demoResume({ template, pageSize })));
      expect(await paper(page).locator("[data-rf-page]").count(), `${template} on ${pageSize}`).toBe(1);
    }
});

// None of these people exist.
const NAMES: Record<string, { name: string; text: string }> = {
  accents: { name: "Žofie Łódźka-Ångström", text: "Œuvre complète à Saint-Étienne, größere Straßenschäden, İzmir'de çığ, năm việc" },
  cyrillic: { name: "Ёлкин Фёдор Выдуманный", text: "Вернул владельцам 9300 перчаток за одну зиму. Їжак і ґанок" },
  greek: { name: "Οδύσσεια Φανταστική", text: "Επέστρεψε χιλιάδες ομπρέλες στους ιδιοκτήτες τους" },
  arabic: { name: "ليلى مظلة الخيالية", text: "أعادت آلاف المظلات إلى أصحابها خلال شتاءٍ واحد" },
  chinese: { name: "伞小虚", text: "一个冬天把九千三百只手套还给了失主" },
  japanese: { name: "傘野 かり子", text: "ひと冬で9300個の手袋を持ち主に返しました" },
  korean: { name: "우산 가공인", text: "한 겨울 동안 장갑 9300개를 주인에게 돌려주었습니다" },
  hindi: { name: "छतरी काल्पनिक", text: "एक सर्दी में हज़ारों छाते उनके मालिकों को लौटाए" },
};
for (const [script, { name, text }] of Object.entries(NAMES)) {
  test(`names and words in ${script} are text in the PDF`, async ({ page }) => {
    const resume = demoResume({ template: "classic" });
    resume.basics = { ...resume.basics, builtIn: undefined, name };
    resume.sections = [newSection("experience", { id: "work", items: [newItem({ id: "job", title: "Lost Property Manager", subtitle: "Northern Night Rail", start: "2019-03", current: true, text: `- ${text}` })] })];
    await openWith(page, kept(resume));
    if (script === "arabic") {
      // On an English page, too, its first word stands at the right and its last one at the left.
      const at = (word: string) => onPaper(page, word).evaluate((element, word) => {
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          const from = (node.nodeValue ?? "").indexOf(word);
          if (from < 0) continue;
          const range = document.createRange();
          range.setStart(node, from);
          range.setEnd(node, from + word.length);
          return range.getBoundingClientRect().left;
        }
        return Number.NaN;
      }, word);
      const [first, middle, last] = [await at("أعادت"), await at("أصحابها"), await at("واحد")];
      expect(first).toBeGreaterThan(middle);
      expect(middle).toBeGreaterThan(last);
    }
    const reader = await openReader(page.context());
    const data = await pdfOf(page);
    const pdf = await readPdf(reader, data);
    await shoot(reader, `pdf-${script}`);
    report(`pdf-${script}`, pdf);
    // Whole sentences, with the spaces between their words and no others. Chinese and Japanese have none where a line ends.
    const plain = (words: string) => words.normalize("NFC").replace(/[\u00ad\u200b-\u200f\u2066-\u2069]/g, "").replace(/\s+/g, " ");
    const found = plain(pdf.pages.join("\n").replaceAll("\n", /[\u3040-\u30ff\u3400-\u9fff]/.test(text) ? "" : " "));
    expect(found).toContain(plain(name));
    expect(found).toContain(plain(text));
    // Only a line that runs from right to left stands in another order than it is read. The last words of a point are a piece of their own.
    expect(readAloud(data).map(plain).join(" ")).toBe(script === "arabic" ? plain(`${name} ${text}`) : "");
    expect(pdf.title).toContain(name);
    expect(pdf.missing).toEqual([]);
  });
}

test("a photo and a design with colour are in the PDF", async ({ page }) => {
  await openWith(page, kept(demoResume({ template: "modern" })));
  const before = (await pdfOf(page)).length;
  await page.locator("input[type=file][accept*=webp]:not([accept*=json])").setInputFiles(png(640, 640));
  await expect(paper(page).locator("img.rf-photo")).toBeVisible();
  const data = await pdfOf(page);
  expect(data.length).toBeGreaterThan(before + 3000);
  const reader = await openReader(page.context());
  await readPdf(reader, data);
  await shoot(reader, "pdf-photo");
});

test("letter and resume in one PDF, each on its own page", async ({ page }) => {
  await openWith(page, kept(demoResume({ template: "banner" })));
  const { name, data } = await downloaded(page, () => choose(page, MORE_MENU, "Letter and resume in one PDF"));
  expect(name).toBe("Odile Fenwick Job application.pdf");
  const reader = await openReader(page.context());
  const pdf = await readPdf(reader, data);
  await shoot(reader, "pdf-application", true);
  expect(pdf.pages).toHaveLength(2);
  expect(pdf.pages[0]).toContain("Dear hiring team,");
  expect(pdf.pages[0]).not.toContain("Raised the return rate");
  expect(pdf.pages[1]).toContain("Raised the return rate");
  expect(pdf.clashes).toEqual([]);
});

test("fit to one page keeps every word, and one undo takes it back", async ({ page }) => {
  const resume = longResume();
  const [, work] = resume.sections;
  // A little more than a page.
  if (work) work.items = work.items.slice(0, 4);
  resume.sections = resume.sections.filter((section) => section.kind !== "custom");
  await openWith(page, kept(resume));
  const count = () => paper(page).locator("[data-rf-page]").count();
  expect(await count()).toBe(2);
  await page.getByRole("tab", { name: "Design" }).click();
  await page.getByRole("button", { name: "Fit to one page" }).last().click();
  await expect(page.getByText("It fits on one page now.")).toBeVisible();
  await expect.poll(count).toBe(1);
  await shoot(page, "fitted");
  await page.getByRole("button", { name: "Undo" }).first().click();
  await expect.poll(count).toBe(2);
  // Three times as much cannot be made to fit, and then nothing changes.
  await openWith(page, kept(longResume({ fontSize: 12 })));
  await page.getByRole("tab", { name: "Design" }).click();
  const size = page.getByLabel("Font size, exact value");
  await page.getByRole("button", { name: "Fit to one page" }).last().click();
  await expect(page.getByText("This is too much for one page.")).toBeVisible();
  await expect(size).toHaveValue("12");
});

test.describe("without a connection", () => {
  test.use({ serviceWorkers: "allow" });
  test("every design, a typeface that was never on the screen, and every kind of file", async ({ page, context }) => {
    test.setTimeout(150_000);
    await page.goto("/editor/");
    await page.waitForFunction(() => document.documentElement.dataset.offline === "ready", undefined, { timeout: 60_000 });
    await context.setOffline(true);
    await page.goto("/editor/");
    await settle(page);
    const made: Buffer[] = [];
    await page.getByRole("tab", { name: "Design" }).click();
    for (const design of ["Classic", "Modern", "Compact", "Minimal", "Banner"]) {
      await pick(page, "Template", design);
      made.push(await pdfOf(page));
    }
    await page.getByRole("group", { name: "Font pairing" }).getByRole("radio", { name: /^EB Garamond/ }).check();
    made.push(await pdfOf(page));
    const word = await downloaded(page, () => choose(page, MORE_MENU, "Word file (.docx)"));
    expect(Object.keys(unzip(word.data))).toContain("word/document.xml");
    await context.setOffline(false);
    const reader = await openReader(context);
    for (const data of made) {
      const pdf = await readPdf(reader, data);
      expect(wordsOf(pdf)).toContain(dense("Raised the return rate from 18% to 63%"));
      expect(pdf.missing).toEqual([]);
    }
    expect(made.at(-1)?.toString("latin1")).toContain("+ebgaramond");
  });
});

test("the Word file has every word, real headings and working links", async ({ page }) => {
  const resume = demoResume({ template: "modern" });
  resume.basics.name = 'Odile "O" <Fenwick> & Co';
  await openWith(page, kept(resume));
  await pick(page, "What the paper shows", "What software reads");
  const { name, data } = await downloaded(page, () => choose(page, MORE_MENU, "Word file (.docx)"));
  expect(name).toMatch(/\.docx$/);
  const files = unzip(data);
  writeFileSync("e2e/.report/resume.docx", data);
  expect(Object.keys(files)[0]).toBe("[Content_Types].xml");
  const read = await page.evaluate(
    (texts) =>
      Object.fromEntries(
        Object.entries(texts).map(([path, text]) => {
          const xml = new DOMParser().parseFromString(text, "application/xml");
          const all = (tag: string) => [...xml.getElementsByTagName(tag)];
          return [path, { broken: xml.querySelector("parsererror")?.textContent ?? "", paragraphs: all("w:p").map((one) => ({ style: one.getElementsByTagName("w:pStyle")[0]?.getAttribute("w:val"), text: [...one.getElementsByTagName("w:t")].map((part) => part.textContent).join("") })), targets: all("Relationship").map((one) => one.getAttribute("Target")) }];
        }),
      ),
    Object.fromEntries(Object.entries(files).filter(([path]) => /\.(xml|rels)$/.test(path)).map(([path, content]) => [path, content.toString("utf8")])),
  );
  expect(Object.entries(read).filter(([, { broken }]) => broken)).toEqual([]);
  const paragraphs = read["word/document.xml"]?.paragraphs ?? [];
  expect(paragraphs.filter((one) => one.style === "Heading1").map((one) => one.text)).toEqual(["Summary", "Work experience", "Education", "Skills", "Languages", "Certifications"]);
  expect(paragraphs[0]).toEqual({ style: "Title", text: 'Odile "O" <Fenwick> & Co' });
  expect(paragraphs.filter((one) => one.style === "ListBullet")).toHaveLength(7);
  expect(read["word/_rels/document.xml.rels"]?.targets).toContain("mailto:odile.fenwick@example.com");
  const text = dense(paragraphs.map((one) => one.text).join("\n"));
  for (const word of ["Raised the return rate from 18% to 63%", "Harbour & Quay Ferries", "Dissertation on what people leave behind", "First Aid at Work"]) expect(text).toContain(dense(word));
});
