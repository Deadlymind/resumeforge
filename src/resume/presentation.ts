import { locale, t } from "../i18n";
import { SAMPLE_DAY } from "./sample";
import { joinList, longDate, spoken } from "./text";
import type { Job, Letter, Resume } from "./types";

// Only the app creates these markers. A name supplied by a user, even "Sample
// resume" or "Resume 2", is always literal.
export function documentName(resume: Resume): string {
  const fields = resume.builtIn ?? [];
  let name = resume.name;
  let copies = 0;
  for (const field of fields) {
    if (field !== "copy" || !name.endsWith(" (copy)")) continue;
    name = name.slice(0, -" (copy)".length);
    copies++;
  }
  if (fields.includes("imported")) name = t("{name} (imported)", { name: name.replace(/ \(imported\)$/, "") });
  else if (fields.includes("name")) {
    const index = /^Resume (\d+)$/.exec(name);
    name = index ? t("Resume {number}", { number: index[1] }) : t(name);
  }
  for (let i = 0; i < copies; i++) name = t("{name} (copy)", { name });
  return name;
}

/** The skills of the sample are looked up one by one: an advert names them one by one as well. */
function listed(line: string): string {
  const whole = t(line);
  return whole === line ? joinList(line.split(", ").map((one) => t(one))) : whole;
}

const lines = (text: string): string =>
  text
    .split("\n")
    .map((line) => (line.startsWith("- ") ? `- ${t(line.slice(2))}` : t(line)))
    .join("\n");

const presentLetter = (letter: Letter): Letter => {
  const copy = { ...letter };
  for (const field of ["subject", "greeting", "text", "closing"] as const) if (letter.builtIn?.includes(field)) copy[field] = lines(letter[field]);
  if (letter.builtIn?.includes("date") && locale() !== "en") copy.date = longDate(SAMPLE_DAY);
  return copy;
};

const presentJob = (job: Job): Job => ({
  ...job,
  role: job.builtIn?.includes("role") ? t(job.role) : job.role,
  advert: job.builtIn?.includes("advert") ? lines(job.advert) : job.advert,
});

/** Project canonical seed values into the editor. The store keeps all edits
 * verbatim and never writes a locale change back to a draft. */
export const presentResume = (resume: Resume): Resume => ({ ...spoken(resume.settings, () => inWords(resume)), name: documentName(resume) });

function inWords(resume: Resume): Resume {
  const b = resume.basics;
  return {
    ...resume,
    basics: {
      ...b,
      headline: b.builtIn?.includes("headline") ? t(b.headline) : b.headline,
      location: b.builtIn?.includes("location") ? t(b.location) : b.location,
    },
    job: presentJob(resume.job),
    letter: resume.letter && presentLetter(resume.letter),
    sections: resume.sections.map((section) => ({
      ...section,
      title: section.builtIn?.includes("title") ? t(section.title) : section.title,
      items: section.items.map((item) => {
        if (!item.builtIn?.length) return item;
        const copy = { ...item };
        for (const field of ["title", "subtitle", "location", "text"] as const) {
          if (!item.builtIn.includes(field) || !item[field]) continue;
          if (field === "text" && section.kind === "education" && item.text.startsWith("Grade: ")) {
            copy.text = t("Grade: {score}", { score: item.text.slice(7) });
          } else if (section.kind === "skills" && field === "title" && item.title === "Design" && locale() !== "en") {
            copy.title = t("Design skills");
          } else {
            copy[field] = item[field].split("\n").map(section.kind === "skills" && field === "text" ? listed : (line) => t(line)).join("\n");
          }
        }
        return copy;
      }),
    })),
  };
}
