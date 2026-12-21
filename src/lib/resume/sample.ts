import { DEFAULT_SETTINGS, newId, newItem, newSection } from "./defaults";
import type { Resume, Settings } from "./types";

/** A filled-in resume for a fictional person, used as demo content. */
export function sampleResume(): Resume {
  const sample: Resume = {
    id: newId(),
    name: "Sample resume",
    builtIn: ["name"],
    updatedAt: Date.now(),
    basics: {
      builtIn: ["headline", "location"],
      name: "Amelia Hartwell",
      headline: "Senior Product Designer",
      email: "amelia.hartwell@example.com",
      phone: "+44 20 7946 0321",
      location: "Bristol, United Kingdom",
      website: "ameliahartwell.example",
      links: [
        { id: newId(), label: "LinkedIn", url: "linkedin.com/in/amelia-hartwell-example" },
        { id: newId(), label: "Dribbble", url: "dribbble.com/ameliahartwell-example" },
      ],
      photo: "",
    },
    sections: [
      newSection("summary", {
        items: [
          newItem({
            text: "Product designer with nine years of experience turning complicated workflows into calm, usable software. I lead discovery, prototype quickly and stay close to engineering through launch. Most recently I rebuilt the booking experience for a travel platform used by 2.4 million people a month.",
          }),
        ],
      }),
      newSection("experience", {
        items: [
          newItem({
            title: "Senior Product Designer",
            subtitle: "Northwind Travel",
            location: "Bristol, UK",
            start: "2021-03",
            current: true,
            text: [
              "- Led design for the booking funnel across web, iOS and Android, lifting checkout completion from 61% to 74% in two quarters",
              "- Ran 40+ moderated interviews and turned the findings into a roadmap adopted by three product teams",
              "- Built and maintained **Compass**, a design system of 120 components now used in every customer-facing product",
              "- Mentored four designers, two of whom were promoted to mid-level within a year",
            ].join("\n"),
          }),
          newItem({
            title: "Product Designer",
            subtitle: "Brightline Studio",
            location: "London, UK",
            start: "2017-06",
            end: "2021-02",
            text: [
              "- Designed a scheduling tool for independent clinics that grew from 0 to 900 paying practices",
              "- Cut onboarding time from 25 minutes to 6 by replacing a 14-step form with a guided setup",
              "- Partnered with engineers to ship an accessible component library that meets WCAG 2.1 AA",
            ].join("\n"),
          }),
          newItem({
            title: "Junior UX Designer",
            subtitle: "Pemberton & Clay",
            location: "Bath, UK",
            start: "2015-09",
            end: "2017-05",
            text: [
              "- Produced wireframes, flows and prototypes for retail and public-sector clients",
              "- Introduced usability testing to the agency's process and ran the first 30 sessions",
            ].join("\n"),
          }),
        ],
      }),
      newSection("education", {
        items: [
          newItem({
            title: "BA (Hons) Graphic Communication",
            subtitle: "University of Westmere",
            location: "Bath, UK",
            start: "2012-09",
            end: "2015-06",
            text: "First class honours. Dissertation on legibility in public wayfinding.",
          }),
        ],
      }),
      newSection("projects", {
        items: [
          newItem({
            title: "Kerning Club",
            subtitle: "Founder and organiser",
            url: "kerningclub.example",
            start: "2019",
            current: true,
            text: "- A monthly typography meetup with 600 members and a volunteer team of five",
          }),
          newItem({
            title: "Open Colour Contrast",
            subtitle: "Figma plugin",
            url: "github.com/ameliahartwell-example/contrast",
            start: "2022",
            end: "2022",
            text: "- A free plugin that checks colour pairs against WCAG as you design, installed 18,000 times",
          }),
        ],
      }),
      newSection("skills", {
        items: [
          newItem({ title: "Design", text: "Interaction design, Prototyping, Design systems, Accessibility, Information architecture" }),
          newItem({ title: "Research", text: "User interviews, Usability testing, Survey design, Journey mapping" }),
          newItem({ title: "Tools", text: "Figma, Framer, Maze, HTML & CSS, Storybook" }),
        ],
      }),
      newSection("languages", {
        items: [
          newItem({ title: "English", subtitle: "Native" }),
          newItem({ title: "French", subtitle: "Professional (C1)" }),
          newItem({ title: "Spanish", subtitle: "Conversational (B1)" }),
        ],
      }),
      newSection("certifications", {
        items: [
          newItem({ title: "Certified Professional in Accessibility Core Competencies", subtitle: "IAAP", end: "2023-05" }),
          newItem({ title: "UX Research Methods", subtitle: "Interaction Design Institute", end: "2020-11" }),
        ],
      }),
      newSection("custom", {
        title: "Speaking",
        items: [
          newItem({
            title: "“Design systems are a people problem”",
            subtitle: "Pixel Assembly Conference",
            location: "Manchester, UK",
            end: "2024-10",
          }),
        ],
      }),
    ],
    settings: { ...DEFAULT_SETTINGS },
  };
  for (const section of sample.sections) {
    section.builtIn = ["title"];
    for (const item of section.items) {
      // Names of employers, institutions and projects are proper nouns.
      item.builtIn = ["location", "text"];
      if (section.kind !== "projects") item.builtIn.push("title");
      if (section.kind === "languages" || section.kind === "projects") item.builtIn.push("subtitle");
    }
  }
  return sample;
}

/**
 * The sample with predictable ids, so the server-rendered marketing pages and
 * the browser agree on the markup.
 */
export function demoResume(settings: Partial<Settings> = {}): Resume {
  const r = sampleResume();
  let n = 0;
  const id = () => `d${++n}`;
  return {
    ...r,
    id: "demo",
    updatedAt: 0,
    basics: { ...r.basics, links: r.basics.links.map((l) => ({ ...l, id: id() })) },
    sections: r.sections.map((s) => ({ ...s, id: id(), items: s.items.map((i) => ({ ...i, id: id() })) })),
    settings: { ...r.settings, ...settings },
  };
}
