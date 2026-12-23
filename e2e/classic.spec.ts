// Resumes that people write in one design and look for in the other. Runs with both designs behind the real web server.
import { expect, type Page, test } from "@playwright/test";
import { listen, open, press, stored } from "./both/steps";
import { openReader, readPdf } from "./pdf";
import { choose, dense, downloaded, field, onPaper, paper, RESUME_MENU, saved, V1, V2 } from "./resumes";
import { png } from "./samples";

/** What the classic design has saved, letter by letter. */
const savedThere = async (page: Page) => (await stored(page))[`local ${V1}`] ?? "";
const savedHere = async (page: Page): Promise<{ name: string; basics: { headline: string } }[]> => JSON.parse((await stored(page))[`local ${V2}`] ?? "{}").resumes ?? [];
const shoot = (page: Page, name: string) => page.screenshot({ path: `../.shots/classic-${name}.jpg`, type: "jpeg", quality: 82 });

/** Presses a heading of the classic form that opens and closes. */
const unfold = (page: Page, name: RegExp) => page.getByRole("button", { name, expanded: false }).first().click();

/** Writes a resume with a photo in the classic design, starting from nothing. It is left open there. */
async function writeThere(page: Page): Promise<void> {
  await open(page, "/editor/", "classic");
  await page.getByRole("button", { name: /^Start blank/ }).click();
  await page.getByLabel("Full name").fill("Ottilie Zwirn-Łódźka");
  await page.getByLabel("Professional title").fill("Umbrella Archivist");
  await page.getByLabel("Email").fill("ottilie@example.com");
  await page.locator("input[type=file][accept*=image]").first().setInputFiles(png(300, 300, (x, y) => (Math.hypot(x - 150, y - 120) < 70 ? [250, 220, 190, 255] : [40, 90, 140, 255]), "me.png"));
  await expect(page.getByRole("button", { name: "Replace photo" })).toBeVisible();
  await unfold(page, /^Work experience/);
  await page.getByRole("button", { name: "Add position" }).click();
  await page.getByLabel("Job title").fill("Archivist");
  await page.getByLabel("Employer").fill("Museum of Small Things");
  await page.getByLabel("Start").fill("2019-03");
  await page.getByLabel("I currently work here").check();
  await page.getByLabel("What you did").fill("- Labelled 4,100 umbrellas\n- Answered *every* letter within a day");
}

test("a resume goes on in the new design, and stays as it was in the classic one", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 1000 });
  const faults = listen(page);
  await writeThere(page);
  await shoot(page, "1-written");
  // At once: the last letters have to be kept on the way out.
  await press(page, "classic");
  for (const words of ["Ottilie Zwirn-Łódźka", "Umbrella Archivist", "ottilie@example.com", "Museum of Small Things", "Answered every letter within a day"]) await expect(paper(page)).toContainText(words);
  await expect(paper(page).locator("img.rf-photo")).toBeVisible();
  await shoot(page, "2-here");
  const before = await savedThere(page);
  expect(before).toContain("Labelled 4,100 umbrellas");

  // What it prints here has nothing missing.
  const { name, data } = await downloaded(page, () => page.getByRole("button", { name: "Download PDF" }).click());
  expect(name).toBe("Ottilie Zwirn-Łódźka Resume.pdf");
  const reader = await openReader(page.context());
  const text = dense((await readPdf(reader, data)).pages.join("\n"));
  for (const words of ["Ottilie Zwirn-Łódźka", "Umbrella Archivist", "ottilie@example.com", "Work experience", "Archivist", "Museum of Small Things", "Mar 2019 – Present", "Labelled 4,100 umbrellas", "Answered every letter within a day"]) expect(text, words).toContain(dense(words));
  await reader.close();

  await field(page, "Professional title").fill("Keeper of Umbrellas");
  await saved(page);
  expect(await savedThere(page), "the classic design keeps its own").toBe(before);

  // Over there nothing has changed. Looking at it there makes no news here.
  await press(page, "new");
  await expect(page.getByLabel("Professional title")).toHaveValue("Umbrella Archivist");
  await press(page, "classic");
  await expect(field(page, "Professional title")).toHaveValue("Keeper of Umbrellas");
  expect(await savedHere(page)).toHaveLength(1);

  // Now it is changed there as well: both versions stay, and the page says so.
  await press(page, "new");
  await page.getByLabel("Professional title").fill("Umbrella Whisperer");
  await press(page, "classic");
  await expect(page.getByText("was changed in both designs, so there are two versions of it now.")).toBeVisible();
  await shoot(page, "3-both");
  await expect.poll(async () => (await savedHere(page)).map((resume) => resume.basics.headline)).toEqual(["Keeper of Umbrellas", "Umbrella Whisperer"]);
  expect(faults).toEqual([]);
});

test("news from the classic design arrives once, and what is deleted there or here stays in the other one", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  const faults = listen(page);
  await open(page, "/editor/", "classic");
  await page.getByRole("button", { name: /^Load the sample resume/ }).click();
  await page.getByLabel("Full name").fill("Balthasar Nachtigall");
  await press(page, "classic");
  await expect(onPaper(page, "Balthasar Nachtigall")).toBeVisible();

  // Changed there only: the newer words are here, and there is still one resume.
  await press(page, "new");
  await page.getByLabel("Full name").fill("Balthasar Nachtigall-Abend");
  await press(page, "classic");
  await expect(onPaper(page, "Balthasar Nachtigall-Abend")).toBeVisible();
  await expect.poll(() => savedHere(page)).toHaveLength(1);

  // A second one there: here it is open, beside the first.
  await press(page, "new");
  await choose(page, RESUME_MENU, "New blank resume");
  await page.getByLabel("Full name").fill("Kasimir Laterne");
  await press(page, "classic");
  await expect(onPaper(page, "Kasimir Laterne")).toBeVisible();
  await expect.poll(() => savedHere(page)).toHaveLength(2);

  // Deleted here: it does not come back by itself, and it is still there.
  await choose(page, RESUME_MENU, "Delete this resume…");
  await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
  await expect(onPaper(page, "Balthasar Nachtigall-Abend")).toBeVisible();
  await expect.poll(() => savedHere(page)).toHaveLength(1);
  await press(page, "new");
  await expect(page.getByLabel("Full name")).toHaveValue("Kasimir Laterne");
  expect(await savedThere(page)).toContain("Balthasar Nachtigall-Abend");
  await press(page, "classic");
  await expect(onPaper(page, "Balthasar Nachtigall-Abend")).toBeVisible();
  expect(await savedHere(page)).toHaveLength(1);

  // Deleted there: this design keeps its copy.
  await press(page, "new");
  for (let left = 2; left; left--) {
    await choose(page, RESUME_MENU, "Delete this resume…");
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete", exact: true }).click();
    await expect(page.getByRole("alertdialog")).toBeHidden();
  }
  await expect(page.getByRole("button", { name: /^Start blank/ })).toBeVisible();
  await page.waitForTimeout(500);
  await open(page, "/editor/", "new");
  await expect(onPaper(page, "Balthasar Nachtigall-Abend")).toBeVisible();
  expect(faults).toEqual([]);
});

test("“Clear saved work” deletes the resumes of both designs, and says so before", async ({ page }) => {
  await writeThere(page);
  await press(page, "classic");
  await expect(onPaper(page, "Umbrella Archivist")).toBeAttached();
  await saved(page);
  await open(page, "/privacy/", "new");
  await page.getByRole("button", { name: "Clear saved work" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("That goes for both designs of ResumeForge.");
  await dialog.getByRole("button", { name: "Delete everything" }).click();
  await expect(page.getByText("No resume is saved in this browser.")).toBeVisible();
  expect(await savedThere(page)).toBe("");
  await open(page, "/editor/", "classic");
  await expect(page.getByRole("button", { name: /^Start blank/ })).toBeVisible();
});
