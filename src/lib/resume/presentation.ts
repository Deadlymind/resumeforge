import { locale, t } from "@/i18n";
import type { Resume } from "./types";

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

/** Project canonical seed values into the editor. The store keeps all edits
 * verbatim and never writes a locale change back to a draft. */
export function presentResume(resume: Resume): Resume {
  const b = resume.basics;
  return {
    ...resume,
    name: documentName(resume),
    basics: {
      ...b,
      headline: b.builtIn?.includes("headline") ? t(b.headline) : b.headline,
      location: b.builtIn?.includes("location") ? t(b.location) : b.location,
    },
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
            copy[field] = item[field].split("\n").map((line) => t(line)).join("\n");
          }
        }
        return copy;
      }),
    })),
  };
}
