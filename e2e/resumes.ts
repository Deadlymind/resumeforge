// Resumes for the tests, and ways to have them in the browser before the page opens.
import { readFileSync } from "node:fs";
import { inflateRawSync } from "node:zlib";
import { type Download, expect, type Locator, type Page } from "@playwright/test";
import { newItem, newSection } from "../src/resume/defaults";
import { demoResume } from "../src/resume/sample";
import type { Resume, Settings } from "../src/resume/types";
import { settle } from "./site";

export const V1 = "resumeforge:v1";
export const V2 = "resumeforge:v2";

/** Puts texts into the storage of the browser from a page that is not the app, and then opens the app. */
export async function openWith(page: Page, stored: Record<string, unknown>, route = "/editor/"): Promise<void> {
  // A picture has no icon of its own, so the browser asks for one that does not exist.
  await page.route("**/favicon.ico*", (route) => route.fulfill({ status: 204 }));
  await page.goto("/icon.svg");
  await page.evaluate((all) => {
    localStorage.clear();
    for (const [key, value] of Object.entries(all)) localStorage.setItem(key, typeof value === "string" ? value : JSON.stringify(value));
  }, stored);
  await page.goto(route);
  await settle(page, 400);
}

/** The storage as this design writes it. */
export const kept = (...resumes: Resume[]) => ({ [V2]: { resumes, activeId: resumes[0]?.id, taken: {} } });
export const readKept = async (page: Page): Promise<{ resumes: Resume[]; activeId: string }> => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), V2);

/** Enough for two pages in every design, with a paragraph that is long enough to go on over the page. */
export function longResume(settings: Partial<Settings> = {}): Resume {
  const resume = demoResume(settings);
  const [, work] = resume.sections;
  if (work)
    work.items.push(
      ...[1, 2, 3].map((n) =>
        newItem({
          id: `more${n}`,
          title: `Night Porter ${n}`,
          subtitle: "Station Hotel",
          location: "York, UK",
          start: `200${n}-01`,
          end: `200${n + 1}-01`,
          text: ["- Carried 60 cases a night up four floors without waking anybody", "- Kept a register of every umbrella that was left in the lobby, with the day and the weather", "- Found the owner of a trombone within 20 minutes"].join("\n"),
        }),
      ),
    );
  resume.sections.push(
    newSection("custom", {
      id: "talks",
      title: "Talks",
      items: [newItem({ id: "talk", title: "What umbrellas say about us", subtitle: "Museum of Small Things", text: Array.from({ length: 45 }, (_, i) => `Sentence ${i + 1} of this talk is about the things that people miss first and collect last, and about what they say at the counter.`).join(" ") })],
    }),
  );
  return resume;
}

const oldItem = (id: string, more: object) => ({ id, hidden: false, title: "", subtitle: "", location: "", start: "", end: "", current: false, url: "", text: "", ...more });
/** Two resumes as the classic design has written them: no letter, no advert, no page numbers. Nobody in here exists. */
export const oldResumes = (photo = "") => [
  {
    id: "old-resume-1",
    name: "Umbrella jobs",
    updatedAt: 1_700_000_000_000,
    basics: {
      name: "Ottilie Zwirn-Łódźka",
      headline: "Umbrella Archivist",
      email: "ottilie@example.com",
      phone: "+44 20 7946 0999",
      location: "Leeds, UK",
      website: "zwirn.example",
      links: [{ id: "old-link", label: "Talks", url: "talks.example/ottilie" }],
      photo,
    },
    sections: [
      { id: "old-summary", kind: "summary", title: "Profile", hidden: false, sidebar: false, items: [oldItem("old-1", { text: "I return umbrellas to people who have **forgotten** them." })] },
      {
        id: "old-work",
        kind: "experience",
        title: "Where I worked",
        hidden: false,
        sidebar: false,
        items: [
          oldItem("old-2", { title: "Archivist", subtitle: "Museum of Small Things", location: "York", start: "2019-03", current: true, text: "- Labelled 4,100 umbrellas\n- Answered *every* letter within a day" }),
          oldItem("old-3", { title: "Secret job", subtitle: "Nobody has to know", hidden: true }),
        ],
      },
      { id: "old-skills", kind: "skills", title: "Skills", hidden: false, sidebar: true, items: [oldItem("old-4", { title: "By hand", text: "Labels, Knots, Card files" })] },
      { id: "old-custom", kind: "custom", title: "Prizes", hidden: false, sidebar: false, items: [oldItem("old-5", { title: "Finder of the year", end: "2021", url: "prizes.example" })] },
    ],
    settings: { template: "modern", accent: "#0f766e", fontPair: "garamond", fontSize: 10.5, lineHeight: 1.45, spacing: 1.1, margin: 18, pageSize: "letter", dateFormat: "MM/YYYY", showPhoto: true, photoShape: "circle" },
  },
  {
    id: "old-resume-2",
    name: "Night shifts",
    updatedAt: 1_690_000_000_000,
    basics: { name: "Ottilie Zwirn", headline: "Night Porter", email: "", phone: "", location: "", website: "", links: [], photo: "" },
    sections: [],
    settings: { template: "banner", accent: "#1d4ed8", fontPair: "inter", fontSize: 10, lineHeight: 1.4, spacing: 1, margin: 16, pageSize: "a4", dateFormat: "MMM YYYY", showPhoto: false, photoShape: "square" },
  },
];
export const oldStore = (resumes: readonly object[] = oldResumes(), activeId = "old-resume-1") => ({ [V1]: { resumes, activeId } });

export const bytes = async (download: Download): Promise<Buffer> => readFileSync(await download.path());
export async function downloaded(page: Page, act: () => Promise<unknown>): Promise<{ name: string; data: Buffer }> {
  const [download] = await Promise.all([page.waitForEvent("download"), act()]);
  return { name: download.suggestedFilename(), data: await bytes(download) };
}

/** The files inside of a ZIP file. */
export function unzip(data: Buffer): Record<string, Buffer> {
  const out: Record<string, Buffer> = {};
  for (let at = 0; data.readUInt32LE(at) === 0x04034b50; ) {
    const [method, packed, name, extra] = [data.readUInt16LE(at + 8), data.readUInt32LE(at + 18), data.readUInt16LE(at + 26), data.readUInt16LE(at + 28)];
    const start = at + 30 + name + extra;
    const body = data.subarray(start, start + packed);
    out[data.toString("utf8", at + 30, at + 30 + name)] = method === 8 ? inflateRawSync(body) : body;
    at = start + packed;
  }
  return out;
}

/** The text without its spaces: a file breaks its lines elsewhere than the form. */
export const dense = (text: string): string => text.normalize("NFC").replace(/[\s\u00ad\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, "");

/** The menu of the resume, or the one with more kinds of files. */
export async function choose(page: Page, menu: RegExp | string, item: string): Promise<void> {
  await page.getByRole("button", { name: menu }).click();
  await page.getByRole("menuitem", { name: item }).or(page.getByRole("menuitemradio", { name: item })).first().click();
}
/** A field of the form. The panel around it may have the same name. */
export const field = (page: Page, name: string): Locator => page.getByRole("textbox", { name, exact: true });
/** One of several choices, such as "Compact" under "Template". */
export const pick = (page: Page, group: string, name: string): Promise<void> => page.getByRole("group", { name: group }).first().getByRole("radio", { name, exact: true }).check();
/** What the workspace says in a bar across the page. Next.js has an empty one of its own. */
export const warning = (page: Page): Locator => page.locator(".strip[role=alert]");
export const RESUME_MENU = /Open resume menu/;
export const MORE_MENU = "More export options";

export const paper = (page: Page): Locator => page.locator(".desk-paper");
export const onPaper = (page: Page, text: string): Locator => paper(page).getByText(text).first();

/** The page has to be saved before it is loaded again. */
export async function saved(page: Page): Promise<void> {
  await expect(page.locator(".bar-status")).toHaveText("Saved on this device");
}
