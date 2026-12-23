// What people do with ResumeForge: write, change their mind, answer an advert, take a file with them and find everything again.
import { expect, test } from "@playwright/test";
import { blankResume, newItem, newSection } from "../src/resume/defaults";
import { demoResume } from "../src/resume/sample";
import { openReader, readPdf } from "./pdf";
import { choose, dense, downloaded, field, kept, MORE_MENU, onPaper, openWith, paper, pick, readKept, RESUME_MENU, saved, V1, warning } from "./resumes";
import { png } from "./samples";
import { calm, settle, shoot, torn, watch } from "./site";

test("write a resume, undo, redo, and find it again", async ({ page }) => {
  const problems = watch(page);
  await page.goto("/editor/");
  await settle(page);
  await expect(page.getByText("This resume is an example.")).toBeVisible();
  expect(await page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith("resumeforge")))).toEqual([]);

  await field(page, "Full name").fill("Ottilie Zwirn");
  await expect(onPaper(page, "Ottilie Zwirn")).toBeVisible();
  await expect(page.getByText("This resume is an example.")).toBeHidden();
  await field(page, "Professional title").fill("Umbrella Archivist");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(onPaper(page, "Lost Property Manager")).toBeVisible();
  await page.keyboard.press("Control+Shift+Z");
  await expect(onPaper(page, "Umbrella Archivist")).toBeVisible();
  await page.keyboard.press("Control+Z");
  await page.keyboard.press("Control+Z");
  await expect(onPaper(page, "Odile Fenwick")).toBeVisible();
  await page.keyboard.press("Control+Y");
  await page.keyboard.press("Control+Y");

  await saved(page);
  await page.reload();
  await settle(page);
  await expect(field(page, "Full name")).toHaveValue("Ottilie Zwirn");
  await expect(onPaper(page, "Umbrella Archivist")).toBeVisible();
  // The classic design has its own storage, and nothing of this may be in it.
  expect(await page.evaluate((key) => localStorage.getItem(key), V1)).toBeNull();
  expect(problems).toEqual([]);
});

test("a page that closes right after a key press has kept it", async ({ page }) => {
  await page.goto("/editor/");
  await settle(page);
  await field(page, "Full name").press("End");
  await page.keyboard.type("x");
  await page.reload();
  await settle(page);
  await expect(field(page, "Full name")).toHaveValue("Odile Fenwickx");
});

test("add a job, put it at the top, delete it and bring it back", async ({ page }) => {
  await page.goto("/editor/?new=1");
  await settle(page);
  await expect(page.getByRole("button", { name: RESUME_MENU })).toContainText("Resume 1");
  expect(page.url()).not.toContain("new=");
  await field(page, "Full name").fill("Ottilie Zwirn");
  await page.getByRole("button", { name: /^Work experience/ }).click();
  await page.getByRole("button", { name: "Add position" }).click();
  // Somebody who is not sure presses again: one empty entry is enough.
  await page.getByRole("button", { name: "Add position" }).click();
  await expect(page.locator(".entry")).toHaveCount(1);
  await expect(field(page, "Job title")).toBeFocused();
  await field(page, "Job title").fill("Night Porter");
  await field(page, "Employer").fill("Station Hotel");
  await field(page, "Start").fill("3/2019");
  await expect(page.getByText("Shown as Mar 2019")).toBeVisible();
  await page.getByLabel("I currently work here").check();
  const did = field(page, "What you did");
  await did.pressSequentially("- Carried 60 cases a night");
  await did.press("Enter");
  await did.pressSequentially("Found the owner of a trombone");
  await expect(did).toHaveValue("- Carried 60 cases a night\n- Found the owner of a trombone");
  await expect(paper(page)).toContainText("Mar 2019 – Present");
  await expect(paper(page).locator(".rf-point")).toHaveCount(2);

  await page.getByRole("button", { name: "Add position" }).click();
  await field(page, "Job title").fill("Lamplighter");
  const menu = page.getByRole("button", { name: "More actions for Lamplighter" });
  await menu.click();
  await page.getByRole("menuitem", { name: "Move up" }).click();
  await expect(paper(page).locator(".rf-title")).toHaveText(["Lamplighter", "Night Porter"]);
  await menu.click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await expect(paper(page).locator(".rf-title")).toHaveText(["Night Porter"]);
  await page.getByRole("button", { name: "Undo" }).last().click();
  await expect(paper(page).locator(".rf-title")).toHaveText(["Lamplighter", "Night Porter"]);
});

test("an empty page says so and is not saved as a file, and the letter shows a letter as its example", async ({ page }) => {
  await page.goto("/editor/?new=1");
  await settle(page);
  const files: string[] = [];
  page.on("download", (file) => files.push(file.suggestedFilename()));
  await page.getByRole("button", { name: "Download PDF" }).click();
  await expect(page.getByText("The page is still empty.")).toBeVisible();
  await choose(page, MORE_MENU, "Word file (.docx)");
  await page.waitForTimeout(600);
  expect(files).toEqual([]);
  await expect(page.locator(".ghost")).toContainText("Raised the return rate");
  await pick(page, "What the paper shows", "What software reads");
  await expect(page.locator(".file")).toHaveText("Nothing yet. The words appear here as you write them.");
  await page.getByRole("tab", { name: "Letter" }).click();
  await expect(page.locator(".ghost")).toContainText("Dear hiring team,");
  await expect(page.locator(".ghost")).not.toContainText("Raised the return rate");
  await shoot(page, "empty-letter");
  // With a name there is something to take away.
  await page.getByRole("tab", { name: "Write" }).click();
  await field(page, "Full name").fill("Ottilie Zwirn");
  const { name } = await downloaded(page, () => page.getByRole("button", { name: "Download PDF" }).click());
  expect(name).toBe("Ottilie Zwirn Resume.pdf");
});

test("a new link is ready for typing, and a link or a photo that goes by mistake comes back", async ({ page }) => {
  await openWith(page, kept(demoResume()));
  const labels = page.getByRole("textbox", { name: "Link label" });
  await page.getByRole("button", { name: "Add link" }).click();
  await page.getByRole("button", { name: "Add link" }).click();
  await expect(labels).toHaveCount(2);
  await expect(labels.last()).toBeFocused();
  await page.keyboard.type("Talks");
  await page.keyboard.press("Tab");
  await page.keyboard.type("talks.example/odile");
  await expect(onPaper(page, "talks.example/odile")).toBeVisible();
  await page.getByRole("button", { name: "Remove link" }).first().click();
  await expect(paper(page)).not.toContainText("linkedin.com");
  await page.getByRole("button", { name: "Undo" }).last().click();
  await expect(onPaper(page, "linkedin.com/in/odile-fenwick-example")).toBeVisible();
  await expect(onPaper(page, "talks.example/odile")).toBeVisible();

  await page.locator("input[type=file][accept*=webp]:not([accept*=json])").setInputFiles(png(300, 300));
  await expect(page.getByAltText("Your photo")).toBeVisible();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(page.getByAltText("Your photo")).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).last().click();
  await expect(page.getByAltText("Your photo")).toBeVisible();
});

test("a click on the paper opens the field, with the cursor on its line", async ({ page }) => {
  await page.goto("/editor/");
  await settle(page);
  await onPaper(page, "Built a register that finds an umbrella").click();
  const did = field(page, "What you did");
  await expect(did).toBeFocused();
  await page.keyboard.type(" flat");
  await expect(did).toHaveValue(/station in 4 seconds flat\n/);
  await expect(onPaper(page, "station in 4 seconds flat")).toBeVisible();
  await onPaper(page, "Reunited 9,300 single gloves").click();
  await expect(did).toBeFocused();
  await expect(did).toHaveValue(/^- Reunited 9,300/);
  await onPaper(page, "odile.fenwick@example.com").click();
  await expect(field(page, "Email")).toBeFocused();
});

test("notes stand in the margin, lead to their line and can be put aside", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/editor/");
  await settle(page, 700);
  const margin = page.getByRole("complementary", { name: "Notes" });
  const note = margin.locator("li").first();
  await expect(note).toContainText("Starts with “Responsible”");
  await note.locator(".note-text").click();
  await expect(field(page, "What you did")).toBeFocused();
  await expect(field(page, "What you did")).toHaveValue(/^- Responsible for 1,200 coats/);
  await note.getByRole("button", { name: "Hide this note" }).click();
  await expect(margin.locator("li")).toHaveCount(0);
  await margin.getByRole("button", { name: "Show 1 hidden note" }).click();
  await expect(margin.locator("li")).toHaveCount(1);
});

test("hold a job advert against the resume", async ({ page }) => {
  const problems = watch(page);
  await openWith(page, kept(demoResume()));
  await page.getByRole("tab", { name: "Job advert" }).click();
  // Customer service, inventory databases, staff rotas and data protection are in the example; two are not.
  await expect(page.getByText("4 of 6 terms are in the resume")).toBeVisible();
  await shoot(page, "advert");
  await page.getByRole("button", { name: "Add “Budget planning” to the skills" }).click();
  await expect(page.getByText("5 of 6 terms are in the resume")).toBeVisible();
  await expect(onPaper(page, "Budget planning")).toBeVisible();
  await page.getByRole("button", { name: "Leave out “Forklift licence”" }).click();
  await expect(page.getByText("5 of 5 terms are in the resume")).toBeVisible();
  await field(page, "Job advert").fill("We need somebody with Kubernetes, bookkeeping and customer service.");
  await expect(page.getByRole("button", { name: "Add “Kubernetes” to the skills" })).toBeVisible();
  await field(page, "Look for another word").fill("umbrella");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: /^umbrella/ }).click();
  await expect(paper(page).locator("[data-current]")).toContainText("umbrella");
  expect(problems).toEqual([]);
});

test("a version for another job, and what is different in it", async ({ page }) => {
  await openWith(page, kept(demoResume()));
  await page.getByRole("tab", { name: "Job advert" }).click();
  await page.getByRole("button", { name: "Duplicate for another job" }).click();
  await expect(page.getByText("“Sample resume (copy)” is open now.")).toBeVisible();
  await expect(field(page, "Company")).toHaveValue("");
  await expect(field(page, "Company")).toBeFocused();
  await expect(page.getByRole("button", { name: RESUME_MENU })).toContainText("Sample resume (copy)");
  await page.getByRole("tab", { name: "Write" }).click();
  await field(page, "Professional title").fill("Head of Lost Property");
  await page.getByRole("tab", { name: "Design" }).click();
  await pick(page, "Template", "Compact");
  await choose(page, RESUME_MENU, "Compare…");
  const dialog = page.getByRole("dialog", { name: "Compare two versions" });
  await expect(dialog.locator("ins").filter({ hasText: "Head of" })).toBeVisible();
  await expect(dialog.locator(".compare del").first()).toContainText("Manager");
  await expect(dialog).toContainText("Compact");
  await shoot(page, "compare");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();

  // The other one is as it was.
  await page.getByRole("button", { name: RESUME_MENU }).click();
  await page.getByRole("menuitemradio", { name: /^Sample resume(?! \(copy\))/ }).click();
  await expect(onPaper(page, "Lost Property Manager")).toBeVisible();
});

test("rename, delete and bring back a resume", async ({ page }) => {
  await openWith(page, kept(demoResume()));
  await choose(page, RESUME_MENU, "Rename…");
  await page.getByRole("dialog").getByLabel("Name").fill("For the night railway");
  await page.keyboard.press("Enter");
  const menu = page.getByRole("button", { name: RESUME_MENU });
  await expect(menu).toContainText("For the night railway");
  await choose(page, RESUME_MENU, "Delete this resume…");
  await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText("This resume is an example.")).toBeVisible();
  await page.getByRole("button", { name: "Bring it back" }).click();
  await expect(menu).toContainText("For the night railway");
  await saved(page);
  expect((await readKept(page)).resumes.map((one) => one.name)).toEqual(["For the night railway"]);
});

test("a cover letter with its own page and its own file", async ({ page }) => {
  await page.goto("/editor/?new=1");
  await settle(page);
  await field(page, "Full name").fill("Ottilie Zwirn");
  await page.getByRole("tab", { name: "Letter" }).click();
  await page.getByRole("button", { name: "Write a cover letter" }).click();
  await expect(field(page, "Letter")).toBeFocused();
  await page.keyboard.type("I have never lost an umbrella.");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Not one.");
  await expect(paper(page).locator(".rf-paragraph")).toHaveText(["I have never lost an umbrella.", "Not one."]);
  await expect(paper(page)).toContainText("Dear hiring team,");
  const { name, data } = await downloaded(page, () => page.getByRole("button", { name: "Download letter PDF" }).click());
  expect(name).toBe("Ottilie Zwirn Cover letter.pdf");
  expect(data.subarray(0, 5).toString()).toBe("%PDF-");
  await page.getByRole("button", { name: "Remove the cover letter" }).click();
  await expect(page.getByRole("heading", { name: "No cover letter yet" })).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).last().click();
  await expect(field(page, "Letter")).toHaveValue("I have never lost an umbrella.\nNot one.");
});

test("an English resume on a German page gets English dates and headings", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const text = "- Carried the cases of all the guests up four floors, and none of them was ever lost\n- Found the owner of a trombone in 20 minutes";
  const blank = blankResume("Porter jobs");
  const resume = { ...blank, builtIn: undefined, basics: { ...blank.basics, name: "Ottilie Zwirn", email: "ottilie@example.com", phone: "+44 20 7946 0999" }, sections: [newSection("experience", { id: "work", builtIn: ["title"], items: [newItem({ id: "porter", title: "Night Porter", subtitle: "Station Hotel", start: "2019-03", current: true, text })] })] };
  await openWith(page, kept(resume), "/editor/?lang=de");
  await expect(onPaper(page, "Berufserfahrung")).toBeVisible();
  await expect(onPaper(page, "März 2019 – Heute")).toBeVisible();
  // The note stands beside the first line that is in the other language.
  const note = page.locator('.margin-notes li[data-block="work/title"]');
  await shoot(page, "english-on-german");
  await note.locator(".text-button").click();
  await expect(onPaper(page, "Work experience")).toBeVisible();
  await expect(onPaper(page, "Mar 2019 – Present")).toBeVisible();
  await expect(note).toHaveCount(0);
  // The file as well, and its name. The page around it stays in German.
  const { name, data } = await downloaded(page, () => page.locator(".bar-save").click());
  expect(name).toBe("Ottilie Zwirn Resume.pdf");
  const pdf = await readPdf(await openReader(page.context()), data);
  expect(dense(pdf.pages[0] ?? "")).toContain(dense("Work experience Night Porter Mar 2019 – Present"));
  await expect(page.locator("html")).toHaveAttribute("lang", "de");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(onPaper(page, "Berufserfahrung")).toBeVisible();
});

test("a backup comes back as it was, with its photo, letter and advert", async ({ page }) => {
  await openWith(page, kept(demoResume({ template: "modern", accent: "#0f766e", pageSize: "letter", photoShape: "square" })));
  await page.locator("input[type=file][accept*=webp]:not([accept*=json])").setInputFiles(png(600, 400));
  await expect(page.getByAltText("Your photo")).toBeVisible();
  await saved(page);
  const [before] = (await readKept(page)).resumes;
  const { name, data } = await downloaded(page, () => choose(page, RESUME_MENU, "Export as JSON"));
  expect(name).toBe("Sample resume.json");
  await openWith(page, {});
  await page.locator("input[type=file][accept*=json]").setInputFiles({ name, mimeType: "application/json", buffer: data });
  await expect(page.getByText("Imported “Sample resume")).toBeVisible();
  await saved(page);
  const [after] = (await readKept(page)).resumes;
  // Ids are given anew, and the words are now this person's own.
  const content = (resume?: object) => JSON.parse(JSON.stringify(resume), (key, value) => (["id", "builtIn", "updatedAt", "name"].includes(key) && typeof value !== "object" ? undefined : key === "builtIn" ? undefined : value));
  expect(content(after)).toEqual(content(before));
  await expect(paper(page).locator("img.rf-photo")).toHaveCount(1);
});

test("files that are no resume say so", async ({ page }) => {
  await page.goto("/editor/");
  await settle(page);
  const input = page.locator("input[type=file][accept*=json]");
  await input.setInputFiles({ name: "notes.json", mimeType: "application/json", buffer: Buffer.from("{ not json") });
  await expect(page.getByText("notes.json could not be imported.")).toBeVisible();
  await input.setInputFiles({ name: "cat.png", mimeType: "image/png", buffer: Buffer.from("no picture at all") });
  await expect(page.getByText("That image could not be read.")).toBeVisible();
  await expect(onPaper(page, "Odile Fenwick")).toBeVisible();
});

test("plain text is copied and saved in the order of the paper", async ({ page }) => {
  await openWith(page, kept(demoResume()));
  await choose(page, MORE_MENU, "Copy as plain text");
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  const { name, data } = await downloaded(page, () => choose(page, MORE_MENU, "Plain text (.txt)"));
  expect(name).toBe("Odile Fenwick Resume.txt");
  expect(dense(data.toString("utf8"))).toBe(dense(copied));
  const order = ["ODILE FENWICK", "odile.fenwick@example.com", "Raised the return rate", "Harbour & Quay Ferries", "BA Museum Studies", "Customer service"].map((text) => copied.indexOf(text));
  expect(order.every((at, i) => at >= 0 && (i === 0 || at > (order[i - 1] as number)))).toBe(true);
});

test("full storage is said, a backup is offered, and nothing on the page is lost", async ({ page }) => {
  await openWith(page, kept(demoResume()));
  await page.evaluate(() => {
    // Fills the storage up to the last kilobyte.
    for (let size = 1 << 22; size >= 512; size /= 2) {
      try {
        for (let i = 0; ; i += 1) localStorage.setItem(`filler-${size}-${i}`, "x".repeat(size));
      } catch {
        // Smaller pieces may still fit.
      }
    }
  });
  await page.getByRole("button", { name: /^Work experience/ }).click();
  await page.getByRole("button", { name: /^Lost Property Manager/ }).click();
  await field(page, "What you did").fill(`- ${"A long line about umbrellas. ".repeat(90)}`);
  await expect(warning(page)).toContainText("Your last changes are not saved");
  await shoot(page, "storage-full");
  const { data } = await downloaded(page, () => page.getByRole("button", { name: "Save a backup" }).click());
  expect(data.toString("utf8")).toContain("A long line about umbrellas.");
  await page.evaluate(() => {
    for (const key of Object.keys(localStorage)) if (key.startsWith("filler-")) localStorage.removeItem(key);
  });
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(warning(page)).toHaveCount(0);
  await saved(page);
  expect(JSON.stringify(await readKept(page))).toContain("A long line about umbrellas.");
});

test("two tabs do not overwrite each other", async ({ page, context }) => {
  await openWith(page, kept(demoResume()));
  const other = await context.newPage();
  await other.goto("/editor/");
  await settle(other);
  await field(page, "Full name").fill("Ottilie Zwirn");
  await saved(page);
  await expect(field(other, "Full name")).toHaveValue("Ottilie Zwirn");
  await field(other, "Professional title").fill("Umbrella Archivist");
  await saved(other);
  await expect(field(page, "Professional title")).toHaveValue("Umbrella Archivist");
  const [resume] = (await readKept(page)).resumes;
  expect([resume?.basics.name, resume?.basics.headline]).toEqual(["Ottilie Zwirn", "Umbrella Archivist"]);
});

test("the first screen plays", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await settle(page);
  const time = page.locator("[data-time]").first();
  const at = async () => Number(await time.textContent());
  // It rests where something can be seen, starts from the beginning, and stops after seven seconds by itself.
  expect(await at()).toBeGreaterThan(4);
  await page.getByRole("button", { name: "Play" }).click();
  await expect.poll(at).toBeLessThan(2);
  await page.waitForTimeout(2600);
  await shoot(page, "home-playing");
  expect(await at()).toBeGreaterThan(2);
  await expect(time).toHaveText("7.0");
  await expect(page.getByRole("button", { name: "Play" })).toBeVisible();
  await shoot(page, "home-played");
  for (const name of ["Modern", "Compact", "Minimal", "Banner"]) {
    await pick(page, "Design", name);
    await expect(page.locator(`.hero-sheet .rf-${name.toLowerCase()}`).first()).toBeVisible();
    await shoot(page, `home-${name.toLowerCase()}`);
  }
});

test("the first look plays on somebody's own page, also with the keyboard", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openWith(page, kept(demoResume()));
  await pick(page, "What the paper shows", "First look");
  await expect(page.locator(".stuck li").first()).toHaveText("Odile Fenwick");
  const time = page.locator("[data-time]");
  await expect(time).toHaveText("7.0");
  await page.getByRole("button", { name: "Play" }).focus();
  await page.keyboard.press("Enter");
  await expect(time).not.toHaveText("7.0");
  await page.waitForTimeout(1500);
  await shoot(page, "look");
  await expect(time).toHaveText("7.0", { timeout: 9000 });
  await expect(page.getByRole("button", { name: "Play" })).toBeVisible();
});

test("the whole of it without a mouse", async ({ page }) => {
  await page.goto("/editor/?new=1");
  await settle(page);
  const focusOn = async (name: string) => {
    for (let i = 0; i < 40; i += 1) {
      if (await field(page, name).evaluate((element) => element === document.activeElement).catch(() => false)) return;
      await page.keyboard.press("Tab");
    }
    throw new Error(`No way to ${name} with the Tab key`);
  };
  await focusOn("Full name");
  await page.keyboard.type("Ottilie Zwirn");
  await page.keyboard.press("Tab");
  await page.keyboard.type("Umbrella Archivist");
  const tab = page.getByRole("tab", { name: "Write" });
  await tab.focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Design" })).toBeFocused();
  await expect(page.getByRole("group", { name: "Template" })).toBeVisible();
  await page.keyboard.press("Tab");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByLabel("Modern")).toBeChecked();
  await expect(paper(page).locator(".rf-modern").first()).toBeVisible();
  const { name } = await downloaded(page, () => page.keyboard.press("Control+S"));
  expect(name).toBe("Ottilie Zwirn Resume.pdf");
});

test("every panel and every view fits the narrowest phone, also with long words", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto("/editor/");
  await settle(page);
  const wrong: string[] = [];
  for (const lang of ["en", "de", "ru", "ar"]) {
    if (lang !== "en") {
      await page.evaluate((wanted) => window.dispatchEvent(new CustomEvent("loadout-select", { detail: wanted })), lang);
      await expect(page.locator("html")).toHaveAttribute("lang", lang);
    }
    await calm(page);
    const look = async (where: string) => {
      const wide = await page.evaluate(() => document.documentElement.scrollWidth);
      if (wide > 320) wrong.push(`${lang}, ${where}: ${wide} px wide`);
      for (const word of await torn(page)) wrong.push(`${lang}, ${where}: ${word}`);
    };
    for (const i of [1, 2, 3, 0]) {
      await page.getByRole("tab").nth(i).click();
      await look(`panel ${i + 1}`);
    }
    await page.locator(".dock > button").nth(1).click();
    for (const i of [1, 2, 0]) {
      await page.locator(".desk-head label").nth(i).click();
      await look(`view ${i + 1}`);
    }
    await page.locator(".dock > button").nth(0).click();
  }
  expect(wrong).toEqual([]);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("the first screen plays without scrolling, and the page follows the eye", async ({ page }) => {
    /** Where the spot stands in the window, as shares of its width and height, how far the page has slid, and how many words have been read. */
    const spot = () =>
      page.evaluate(() => {
        const box = (css: string) => (document.querySelector(css) as HTMLElement).getBoundingClientRect();
        const [root, pane, sheet] = [document.querySelector(".hero") as HTMLElement, box(".hero-page"), box(".hero-sheet")];
        const at = (name: string) => Number(root.style.getPropertyValue(name));
        return { x: (sheet.left + at("--x") * sheet.width - pane.left) / pane.width, y: (sheet.top + at("--y") * sheet.height - pane.top) / pane.height, slid: pane.left - sheet.left, read: at("--n") };
      });
    for (const lang of ["en", "ar"]) {
      await page.goto(`/?lang=${lang}`);
      await settle(page);
      await expect(page.locator("html")).toHaveAttribute("lang", lang);
      const play = page.locator(".hero .clock-play");
      await expect(play).toBeInViewport({ ratio: 1 });
      await play.tap();
      const words: number[] = [];
      let farthest = 0;
      for (let i = 0; i < 8; i++) {
        await page.waitForTimeout(350);
        const { x, y, slid, read } = await spot();
        expect([x > 0 && x < 1, y > 0 && y < 1], `${lang}: the spot stands at ${x.toFixed(2)} and ${y.toFixed(2)}`).toEqual([true, true]);
        words.push(read);
        farthest = Math.max(farthest, slid);
      }
      // The name stands in the middle of a page that is wider than the window.
      expect(farthest, `${lang}: how far the page has slid`).toBeGreaterThan(40);
      // Four words in a second.
      expect((words.at(-1) as number) - (words[0] as number), `${lang}: words read in two seconds`).toBeGreaterThan(4);
      await play.tap();
      await shoot(page, `phone-playing-${lang}`);
    }
  });

  test("write, look at the paper, and take the file", async ({ page }) => {
    const problems = watch(page);
    await page.goto("/editor/");
    await settle(page);
    await field(page, "Full name").fill("Ottilie Zwirn");
    await shoot(page, "phone-form", true);
    await page.getByRole("button", { name: "Preview" }).tap();
    await expect(onPaper(page, "Ottilie Zwirn")).toBeVisible();
    await expect(field(page, "Full name")).toBeHidden();
    await shoot(page, "phone-paper", true);
    // A tap on the paper leads back to the field.
    await onPaper(page, "Raised the return rate").tap();
    await expect(field(page, "What you did")).toBeFocused();
    await page.getByRole("button", { name: "Undo" }).tap();
    await page.getByRole("button", { name: "Preview" }).tap();
    await expect(onPaper(page, "Odile Fenwick")).toBeVisible();
    await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
    await page.getByRole("button", { name: "Redo" }).tap();
    const { name, data } = await downloaded(page, () => page.getByRole("button", { name: "Download PDF" }).tap());
    expect(name).toBe("Ottilie Zwirn Resume.pdf");
    expect(data.length).toBeGreaterThan(20_000);
    await page.reload();
    await settle(page);
    await expect(field(page, "Full name")).toHaveValue("Ottilie Zwirn");
    expect(problems).toEqual([]);
  });
});
