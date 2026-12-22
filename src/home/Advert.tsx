"use client";

import { Check, Plus } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { plural, t } from "@/i18n";
import { checkAdvert } from "@/resume/advert";
import { KIND_META, NO_JOB } from "@/resume/defaults";
import { ops } from "@/resume/ops";
import { blocksOf, outlineOf } from "@/resume/outline";
import type { Resume } from "@/resume/types";
import { useLocale } from "@/use-locale";
import { demo } from "./demo";

const LINES = ["Night shift lead for the lost property counter", "What you bring:", "Customer service", "Inventory databases", "Staff rotas", "Data protection", "Budget planning", "Forklift licence"] as const;

const skillsOf = (resume: Resume) => resume.sections.find((section) => section.kind === "skills");

/** The advert check at work on the sample: every line can be changed, and what is missing can be added. */
export function Advert() {
  const language = useLocale();
  const [own, setOwn] = useState<string | null>(null);
  const [added, setAdded] = useState<string[]>([]);
  const example = LINES.map((line, i) => (i > 1 ? `- ${t(line)}` : t(line))).join("\n");
  const advert = own ?? example;
  const { terms, where } = useMemo(() => {
    let { resume } = demo(language, "classic");
    const skills = skillsOf(resume);
    const last = skills?.items.at(-1);
    if (skills && last && added.length) resume = ops.patchItem(skills.id, last.id, { text: [last.text, ...added].join(", ") })(resume);
    const outline = outlineOf(resume);
    const names = new Map(resume.sections.map((section) => [section.id, section.title || t(KIND_META[section.kind].label)]));
    const blocks = new Map(blocksOf(outline).map((block) => [block.key, names.get(block.source.section ?? "") ?? t("Personal details")]));
    return { terms: checkAdvert({ ...NO_JOB, advert }, outline), where: (keys: string[]) => [...new Set(keys.map((key) => blocks.get(key) ?? ""))].join(", ") };
  }, [advert, added, language]);
  const has = terms.filter((term) => term.places.length).length;

  return (
    <section className="advert">
      <div className="wrap">
        <div className="advert-say">
          <h2>Says who? Says the advert</h2>
          <p>Paste a job advert and see which of its words your resume already has, where they stand, and which are missing. Add only what is true.</p>
        </div>
        <div className="advert-paper own-type">
          <label className="label" htmlFor="advert-text">
            Job advert
          </label>
          <textarea id="advert-text" className="control" rows={10} value={advert} spellCheck={false} onChange={(event) => setOwn(event.target.value)} />
          {own !== null && (
            <button
              type="button"
              className="text-button"
              onClick={() => {
                setOwn(null);
                setAdded([]);
              }}
            >
              Back to the example
            </button>
          )}
        </div>
        <div className="advert-terms">
          <p className="advert-count" role="status">
            {terms.length ? plural(terms.length, "{have} of {count} term is in the resume", "{have} of {count} terms are in the resume", { have: has }) : t("No terms found yet. Paste an advert, or write one skill on each line.")}
          </p>
          <ul>
            {terms.map((term) => (
              <li key={term.id} data-missing={term.places.length ? undefined : ""}>
                <span className="advert-term" data-user-content="">
                  {term.text}
                </span>
                {term.places.length ? (
                  <span className="advert-where">
                    <Check size={17} strokeWidth={2.2} aria-hidden="true" />
                    {where(term.places.map((place) => place.block))}
                  </span>
                ) : (
                  <button type="button" className="text-button" onClick={() => setAdded([...added, term.text])}>
                    <Plus size={17} strokeWidth={2.2} aria-hidden="true" />
                    {t("Add to {section}", { section: t("Skills") })}
                  </button>
                )}
              </li>
            ))}
          </ul>
          <Link href="/editor/?tab=advert" className="btn">
            Check an advert against your resume
          </Link>
        </div>
      </div>
    </section>
  );
}
