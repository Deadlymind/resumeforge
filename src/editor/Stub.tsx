"use client";

import { useEffect, useMemo, useState } from "react";
import { save } from "@/kit";
import { Sheets } from "@/paper/Sheets";
import { makePdf } from "@/pdf/export";
import { outlineOf } from "@/resume/outline";
import { presentResume } from "@/resume/presentation";
import { sampleResume } from "@/resume/sample";
import type { PageSize, TemplateId } from "@/resume/types";
import { useLocale } from "@/use-locale";

/** Only until the editor is there: shows the sample in a design and writes its PDF. */
export function Stub() {
  const language = useLocale();
  const [query, setQuery] = useState<URLSearchParams | null>(null);
  useEffect(() => setQuery(new URLSearchParams(location.search)), []);
  const raw = useMemo(() => {
    if (!query) return null;
    const one = sampleResume({ template: (query.get("template") ?? "classic") as TemplateId, pageSize: (query.get("paper") ?? "a4") as PageSize, fontPair: query.get("font") ?? "source" });
    if (query.has("long")) one.sections = one.sections.flatMap((section) => (section.kind === "experience" ? [{ ...section, items: [0, 1, 2].flatMap((n) => section.items.map((item) => ({ ...item, id: `${item.id}${n}` }))) }] : [section]));
    return one;
  }, [query]);
  const resume = useMemo(() => raw && { language, ...presentResume(raw) }, [raw, language]);
  const outline = useMemo(() => resume && outlineOf(resume), [resume]);
  if (!resume || !outline) return null;
  return (
    <div style={{ padding: 20, background: "var(--desk)" }}>
      <button type="button" onClick={async () => save((await makePdf(resume, ["resume"], { title: "Try", subject: "Resume", language })).blob, "try.pdf")}>
        Download PDF
      </button>
      <Sheets resume={resume} outline={outline} />
    </div>
  );
}
