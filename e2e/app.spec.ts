// What people do with ResumeForge: write, change, undo, download, find it again.
import { readFileSync } from "node:fs";
import { type Download, expect, type Page, test } from "@playwright/test";
import { openReader, readPdf } from "./pdf";
import { report, settle, shoot, watch } from "./site";

const bytes = async (download: Download) => readFileSync(await download.path());
const download = async (page: Page, act: () => Promise<unknown>) => (await Promise.all([page.waitForEvent("download"), act()]))[0];

for (const template of ["classic", "modern", "compact", "minimal", "banner"]) {
  test(`the paper and the PDF of ${template} agree`, async ({ page }) => {
    const problems = watch(page);
    await page.setViewportSize({ width: 900, height: 1300 });
    for (const paper of ["a4", "letter"]) {
      await page.goto(`/editor/?template=${template}&paper=${paper}${paper === "letter" ? "&long" : ""}`);
      await settle(page, 600);
      await shoot(page, `paper-${template}-${paper}`, true);
      const file = await download(page, () => page.getByRole("button", { name: "Download PDF" }).click());
      const reader = await openReader(page.context());
      const pdf = await readPdf(reader, await bytes(file));
      await shoot(reader, `pdf-${template}-${paper}`, true);
      await reader.close();
      report(`pdf-${template}-${paper}`, { ...pdf, bytes: (await bytes(file)).length });
      expect(pdf.clashes).toEqual([]);
      expect(pdf.missing).toEqual([]);
      expect(pdf.pages.join("\n")).toContain("Raised the return rate from 18% to 63%");
      expect(await page.locator("[data-rf-page]:visible").count()).toBe(pdf.pages.length);
    }
    expect(problems).toEqual([]);
  });
}

test("the first screen plays", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await settle(page);
  await page.getByRole("button", { name: "Play" }).click();
  await page.waitForTimeout(2600);
  await shoot(page, "home-playing");
  await page.waitForTimeout(5200);
  await shoot(page, "home-played");
  for (const name of ["Modern", "Compact", "Minimal", "Banner"]) {
    await page.getByRole("group", { name: "Design" }).first().getByText(name, { exact: true }).click();
    await page.waitForTimeout(400);
    await shoot(page, `home-${name.toLowerCase()}`);
  }
});
