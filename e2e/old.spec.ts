// The resumes of the classic design are in here as well, whole, and the classic design keeps its own copy as it was.
import { expect, type Page, test } from "@playwright/test";
import { openReader, readPdf } from "./pdf";
import { choose, dense, downloaded, field, oldResumes, oldStore, onPaper, openWith, paper, readKept, RESUME_MENU, saved, V1, V2, warning } from "./resumes";
import { png } from "./samples";
import { settle, shoot, watch } from "./site";

const classicOf = (page: Page) => page.evaluate((key) => localStorage.getItem(key), V1);
const picture = (size: number) => `data:image/png;base64,${png(size, size, (x, y) => [x % 256, y % 256, 90, 255]).buffer.toString("base64")}`;
/** What a resume of the classic design prints. */
const PRINTED = ["Ottilie Zwirn-Łódźka", "Umbrella Archivist", "ottilie@example.com", "+44 20 7946 0999", "Leeds, UK", "zwirn.example", "Talks", "Profile", "I return umbrellas to people who have forgotten them.", "Where I worked", "Archivist", "Museum of Small Things", "York", "03/2019", "Labelled 4,100 umbrellas", "Answered every letter within a day", "By hand", "Labels, Knots, Card files", "Prizes", "Finder of the year", "2021", "prizes.example"];

test("a resume of the classic design opens whole, prints whole, and stays what it was over there", async ({ page }) => {
  const problems = watch(page);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await openWith(page, oldStore(oldResumes(picture(120))));
  const before = await classicOf(page);
  await expect(onPaper(page, "Ottilie Zwirn-Łódźka")).toBeVisible();
  await shoot(page, "old-resume");
  const sheet = dense(await paper(page).innerText());
  for (const words of PRINTED) expect(sheet.toLowerCase(), words).toContain(dense(words).toLowerCase());
  expect(sheet).not.toContain("Secretjob");
  await expect(paper(page).locator("img")).toHaveCount(1);
  await expect(paper(page).locator(".rf-modern").first()).toBeVisible();

  const { data } = await downloaded(page, () => page.getByRole("button", { name: "Download PDF" }).click());
  const reader = await openReader(page.context());
  const pdf = await readPdf(reader, data);
  await shoot(reader, "old-resume-pdf", true);
  const file = dense(pdf.pages.join("\n")).toLowerCase();
  for (const words of PRINTED) expect(file, words).toContain(dense(words).toLowerCase());
  expect(file, "what is hidden is not in the file").not.toMatch(/secretjob|nobodyhastoknow/);
  expect(pdf.size.map(Math.round)).toEqual([612, 792]);
  await reader.close();

  await field(page, "Professional title").fill("Keeper of Umbrellas");
  await saved(page);
  await choose(page, RESUME_MENU, "Night shifts");
  await expect(onPaper(page, "Night Porter")).toBeVisible();
  await page.reload();
  await settle(page);
  await expect(onPaper(page, "Night Porter")).toBeVisible();
  // The hidden entry came along too, and the classic design's own text is the same to the letter.
  const kept = await readKept(page);
  expect(kept.resumes.map((resume) => [resume.id, resume.basics.headline])).toEqual([["old-resume-1", "Keeper of Umbrellas"], ["old-resume-2", "Night Porter"]]);
  expect(JSON.stringify(kept)).toContain("Nobody has to know");
  expect(await classicOf(page)).toBe(before);
  expect(problems).toEqual([]);
});

test("work goes on over there: it is news here, and nothing is overwritten", async ({ page }) => {
  await openWith(page, oldStore());
  await expect(onPaper(page, "Umbrella Archivist")).toBeVisible();
  await saved(page);
  const change = (headline: string, updatedAt: number, name = "Umbrella jobs") =>
    page.evaluate(
      ([key, text]) => localStorage.setItem(key as string, text as string),
      [V1, JSON.stringify(oldStore(oldResumes().map((one) => (one.id === "old-resume-1" ? { ...one, name, updatedAt, basics: { ...one.basics, headline } } : one)))[V1])],
    );
  // Changed there only: the newer text is here as well.
  await change("Umbrella Whisperer", Date.now());
  await page.reload();
  await settle(page);
  await expect(field(page, "Professional title")).toHaveValue("Umbrella Whisperer");
  // Changed in both: two versions, and somebody is told.
  await field(page, "Professional title").fill("Mine");
  await saved(page);
  await change("Theirs", Date.now() + 5000);
  await page.reload();
  await expect(page.locator("[data-sonner-toast], [role=status], [role=alert]").filter({ hasText: "both designs" }).first()).toBeVisible();
  await settle(page);
  const { resumes } = await readKept(page);
  expect(resumes.map((resume) => [resume.name, resume.basics.headline])).toEqual([["Umbrella jobs", "Mine"], ["Umbrella jobs (copy)", "Theirs"], ["Night shifts", "Night Porter"]]);
  await shoot(page, "changed-twice");
});

let seed = 2_463_534_242;
const noise = () => {
  seed ^= seed << 13;
  seed ^= seed >>> 17;
  seed ^= seed << 5;
  return seed & 255;
};
/** The two resumes with photos of their own. Noise cannot be packed, so a photo is as large as its number of dots says. */
const withPhotos = (width: number, height: number) =>
  oldStore(oldResumes().map((one) => ({ ...one, basics: { ...one.basics, photo: `data:image/png;base64,${png(width, height, () => [noise(), noise(), noise(), 255]).buffer.toString("base64")}` } })));
const lengthOf = (page: Page, key: string) => page.evaluate((name) => (localStorage.getItem(name) ?? "").length, key);

test("large photos are not kept twice, so the classic design has room to go on", async ({ page }) => {
  await openWith(page, withPhotos(560, 400));
  await expect(onPaper(page, "Ottilie Zwirn-Łódźka")).toBeVisible();
  await expect.poll(() => lengthOf(page, V2)).toBeGreaterThan(100);
  expect(await lengthOf(page, V1)).toBeGreaterThan(1_700_000);
  expect(await lengthOf(page, V2)).toBeLessThan(5_000);
  await page.reload();
  await settle(page);
  await expect(paper(page).locator("img")).toHaveCount(1);
  await choose(page, RESUME_MENU, "Night shifts");
  await expect(onPaper(page, "Night Porter")).toBeVisible();
});

test("photos that do not fit twice into the storage are only kept once", async ({ page }) => {
  // These are 1.5 million letters each. A browser keeps about 5.2 million for a site: the classic design has
  // its two photos there, and there is no room for a second copy of both.
  await openWith(page, withPhotos(700, 470));
  expect(await lengthOf(page, V1)).toBeGreaterThan(2_800_000);
  await expect(onPaper(page, "Ottilie Zwirn-Łódźka")).toBeVisible();
  await choose(page, RESUME_MENU, "Night shifts");
  await field(page, "Professional title").fill("Porter");
  await field(page, "Professional title").fill("Night Porter");
  await expect(warning(page)).toHaveCount(0);
  await saved(page);
  expect(await lengthOf(page, V2)).toBeLessThan(1_700_000);
  await page.reload();
  await settle(page);
  await expect(onPaper(page, "Night Porter")).toBeVisible();
  await choose(page, RESUME_MENU, "Umbrella jobs");
  await expect(paper(page).locator("img")).toHaveCount(1);
});
