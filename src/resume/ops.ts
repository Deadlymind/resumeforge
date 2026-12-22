import { newId, newItem, newLetter, newSection } from "./defaults";
import type { Basics, Item, Job, Letter, Resume, Section, SectionKind, Seeded, Settings } from "./types";

// An edit takes ownership even when the value happens to match a dictionary key.
function edited<T extends Seeded>(row: T, patch: Partial<T>): T {
  return { ...row, ...patch, builtIn: row.builtIn?.filter((field) => !Object.hasOwn(patch, field)) };
}

/** Applies a change to the resume being edited. Changes with the same label in quick succession are one step to undo. */
export type Update = (recipe: (resume: Resume) => Resume, label?: string) => void;

export function arrayMove<T>(list: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
  const next = [...list];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

const mapSection = (r: Resume, sectionId: string, fn: (s: Section) => Section): Resume => ({
  ...r,
  sections: r.sections.map((s) => (s.id === sectionId ? fn(s) : s)),
});

export const ops = {
  basics: (patch: Partial<Basics>) => (r: Resume): Resume => ({ ...r, basics: edited(r.basics, patch) }),
  settings: (patch: Partial<Settings>) => (r: Resume): Resume => ({ ...r, settings: { ...r.settings, ...patch } }),

  job: (patch: Partial<Job>) => (r: Resume): Resume => ({ ...r, job: { ...r.job, ...patch } }),
  letter: (patch: Partial<Letter>) => (r: Resume): Resume => ({ ...r, letter: edited(r.letter ?? newLetter(), patch) }),
  removeLetter: () => (r: Resume): Resume => ({ ...r, letter: null }),

  addLink: () => (r: Resume): Resume => ({
    ...r,
    basics: { ...r.basics, links: [...r.basics.links, { id: newId(), label: "", url: "" }] },
  }),
  patchLink: (id: string, patch: { label?: string; url?: string }) => (r: Resume): Resume => ({
    ...r,
    basics: { ...r.basics, links: r.basics.links.map((l) => (l.id === id ? { ...l, ...patch } : l)) },
  }),
  removeLink: (id: string) => (r: Resume): Resume => ({
    ...r,
    basics: { ...r.basics, links: r.basics.links.filter((l) => l.id !== id) },
  }),

  addSection: (kind: SectionKind, section?: Section) => (r: Resume): Resume => ({
    ...r,
    sections: [...r.sections, section ?? newSection(kind, kind === "summary" ? {} : { items: [newItem()] })],
  }),
  patchSection: (id: string, patch: Partial<Section>) => (r: Resume): Resume =>
    mapSection(r, id, (s) => edited(s, patch)),
  removeSection: (id: string) => (r: Resume): Resume => ({ ...r, sections: r.sections.filter((s) => s.id !== id) }),
  moveSection: (from: number, to: number) => (r: Resume): Resume => ({ ...r, sections: arrayMove(r.sections, from, to) }),

  addItem: (sectionId: string, item: Item) => (r: Resume): Resume =>
    mapSection(r, sectionId, (s) => ({ ...s, items: [...s.items, item] })),
  patchItem: (sectionId: string, itemId: string, patch: Partial<Item>) => (r: Resume): Resume =>
    mapSection(r, sectionId, (s) => ({ ...s, items: s.items.map((i) => (i.id === itemId ? edited(i, patch) : i)) })),
  removeItem: (sectionId: string, itemId: string) => (r: Resume): Resume =>
    mapSection(r, sectionId, (s) => ({ ...s, items: s.items.filter((i) => i.id !== itemId) })),
  duplicateItem: (sectionId: string, itemId: string, copyId: string) => (r: Resume): Resume =>
    mapSection(r, sectionId, (s) => {
      const index = s.items.findIndex((i) => i.id === itemId);
      if (index < 0) return s;
      const items = [...s.items];
      items.splice(index + 1, 0, { ...s.items[index], id: copyId });
      return { ...s, items };
    }),
  moveItem: (sectionId: string, from: number, to: number) => (r: Resume): Resume =>
    mapSection(r, sectionId, (s) => ({ ...s, items: arrayMove(s.items, from, to) })),
};
