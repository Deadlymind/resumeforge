import { NEW_SETTINGS, NO_JOB, newId, newItem, newSection } from "./defaults";
import type { Item, Job, Letter, Resume, Section, SectionKind, Settings } from "./types";

/** Fields of the sample that are words, and so follow the language of the page. Names of people, places and employers stay. */
const WORDS: Partial<Record<SectionKind, readonly (keyof Item)[]>> = {
  languages: ["title", "subtitle"],
  projects: ["title", "text"],
};

/** The advert the example answers. The first line is the job, the rest is a list below its heading. */
export const ADVERT = ["Night shift lead for the lost property counter", "What you bring:", "Customer service", "Inventory databases", "Staff rotas", "Data protection", "Budget planning", "Forklift licence"] as const;

const JOB: Job = {
  ...NO_JOB,
  builtIn: ["role", "advert"],
  company: "Lantern Street Station",
  role: ADVERT[0],
  advert: ADVERT.map((line, i) => (i > 1 ? `- ${line}` : line)).join("\n"),
};

/** The day the letter of the example was written. */
export const SAMPLE_DAY = new Date(2026, 4, 4);
const LETTER: Letter = {
  builtIn: ["date", "subject", "greeting", "text", "closing"],
  recipient: "Lantern Street Station\nLost Property Counter\nLeeds",
  date: "4 May 2026",
  subject: ADVERT[0],
  greeting: "Dear hiring team,",
  text: [
    "Your advert asks for somebody who stays friendly at three in the morning. I have done that for eleven years: in a theatre cloakroom, on the ferries, and now on a night railway.",
    "The register I built finds an umbrella in four seconds, and six in ten things go home with the person who lost them. I would like to try the same at your counter.",
    "I could start in June, and I will bring my own torch.",
  ].join("\n"),
  closing: "Kind regards,",
};

/** A filled-in resume of somebody who does not exist. */
export function sampleResume(settings: Partial<Settings> = {}): Resume {
  const sample: Resume = {
    id: newId(),
    name: "Sample resume",
    builtIn: ["name"],
    updatedAt: Date.now(),
    basics: {
      builtIn: ["headline"],
      name: "Odile Fenwick",
      headline: "Lost Property Manager",
      email: "odile.fenwick@example.com",
      phone: "+44 20 7946 0321",
      location: "Leeds, UK",
      website: "odilefenwick.example",
      links: [{ id: newId(), label: "LinkedIn", url: "linkedin.com/in/odile-fenwick-example" }],
      photo: "",
    },
    sections: [
      newSection("summary", {
        items: [
          newItem({
            text: "Eleven years of giving people back what they left on trains. I run the lost property office of a night railway: 41,000 items a year, seven colleagues and one very full basement.",
          }),
        ],
      }),
      newSection("experience", {
        items: [
          newItem({
            title: "Lost Property Manager",
            subtitle: "Northern Night Rail",
            location: "Leeds, UK",
            start: "2019-03",
            current: true,
            text: [
              "- Raised the return rate from 18% to 63% by photographing every item on the day it is found",
              "- Built a register that finds an umbrella by colour, handle and station in 4 seconds",
              "- Cut the queue at the counter from 40 minutes to 6 with return slots that people book",
              "- Lead a team of seven, two of whom first came in looking for a hat",
            ].join("\n"),
          }),
          newItem({
            title: "Left Luggage Supervisor",
            subtitle: "Harbour & Quay Ferries",
            location: "Hull, UK",
            start: "2015-06",
            end: "2019-02",
            text: ["- Reunited 9,300 single gloves with their other halves in one winter", "- Wrote the handover checklist that all 11 ships still use"].join("\n"),
          }),
          newItem({
            title: "Cloakroom Attendant",
            subtitle: "Meridian Theatre",
            location: "Bradford, UK",
            start: "2013-09",
            end: "2015-05",
            // The note beside this line shows what notes look like.
            text: "- Responsible for 1,200 coats a night, handed back in 14 minutes without mixing up a single one",
          }),
        ],
      }),
      newSection("education", {
        items: [
          newItem({
            title: "BA Museum Studies",
            subtitle: "University of Westmere",
            location: "Bath, UK",
            start: "2010-09",
            end: "2013-06",
            text: "Dissertation on what people leave behind, and why they come back for it.",
          }),
        ],
      }),
      newSection("skills", {
        items: [
          newItem({ title: "Service", text: "Customer service, Complaint handling, Queue management" }),
          newItem({ title: "Records", text: "Inventory databases, Barcode labelling, Data protection" }),
          newItem({ title: "Team", text: "Staff rotas, Training, Handovers" }),
        ],
      }),
      newSection("languages", {
        items: [newItem({ title: "English", subtitle: "Native" }), newItem({ title: "French", subtitle: "Professional (C1)" }), newItem({ title: "Spanish", subtitle: "Conversational (B1)" })],
      }),
      newSection("certifications", {
        items: [newItem({ title: "First Aid at Work", subtitle: "Ridings Training", end: "2024-03" })],
      }),
    ],
    settings: { ...NEW_SETTINGS, ...settings },
    job: JOB,
    letter: LETTER,
    quiet: [],
  };
  for (const section of sample.sections) for (const item of section.items) item.builtIn = [...(WORDS[section.kind] ?? ["title", "text"])];
  return sample;
}

/** The first section of a kind goes to the top of the wide column. */
export function putFirst(sections: Section[], kind: SectionKind): Section[] {
  const first = sections.find((section) => section.kind === kind);
  return first ? [{ ...first, sidebar: false }, ...sections.filter((section) => section !== first)] : sections;
}

/**
 * The sample with predictable ids, so that the pages from the server and the browser agree on the markup.
 * `first` is the kind of section that comes first, in the wide column.
 */
export function demoResume(settings: Partial<Settings> = {}, first?: SectionKind): Resume {
  const sample = sampleResume(settings);
  let n = 0;
  const id = () => `d${++n}`;
  const sections = sample.sections.map((section) => ({ ...section, id: id(), items: section.items.map((item) => ({ ...item, id: id() })) }));
  return {
    ...sample,
    id: "demo",
    updatedAt: 0,
    basics: { ...sample.basics, links: sample.basics.links.map((link) => ({ ...link, id: id() })) },
    sections: first ? putFirst(sections, first) : sections,
  };
}
