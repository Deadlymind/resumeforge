// The language a resume is written in. An English resume stays one while the page around it is in Arabic.
import { locale } from "../i18n";
import { languageOf } from "./advert";
import { allText } from "./fonts";
import type { Resume } from "./types";

export interface Voice {
  language: string;
  dir: "ltr" | "rtl";
}

/** Alphabets that belong to one language, or to two that a few letters tell apart. */
const SCRIPTS: readonly { letters: RegExp; language: (text: string) => string }[] = [
  { letters: /[\u0600-\u06ff\ufb50-\ufdff\ufe70-\ufeff]/g, language: (text) => (/[\u0679\u0688\u0691\u06ba\u06be\u06c1\u06d2]/.test(text) ? "ur" : "ar") },
  { letters: /[\u0900-\u097f]/g, language: () => "hi" },
  { letters: /[\u0980-\u09ff]/g, language: () => "bn" },
  { letters: /[\uac00-\ud7af]/g, language: () => "ko" },
  { letters: /[\u3040-\u30ff\u3400-\u9fff]/g, language: (text) => (/[\u3040-\u30ff]/.test(text) ? "ja" : "zh") },
];

export function voiceOf(resume: Resume): Voice {
  // Titles that nobody has changed follow the page, so they say nothing about the writer.
  // Addresses are in Latin letters everywhere.
  const text = allText(resume).replace(/\S+[@/.]\S+/g, "");
  const letters = text.match(/\p{L}/gu)?.length ?? 0;
  for (const { letters: script, language } of SCRIPTS) {
    // Names of employers stay in Latin letters, so a third of the text is enough.
    if (letters && (text.match(script)?.length ?? 0) > letters * 0.34) {
      const found = language(text);
      return { language: found, dir: found === "ar" || found === "ur" ? "rtl" : "ltr" };
    }
  }
  const own = locale();
  // Too little text to tell: the language of the page, unless that one has another alphabet.
  return { language: languageOf(text) || (/^(ar|ur|hi|bn|ko|ja|zh)$/.test(own) && letters ? "en" : own), dir: /^(ar|ur)$/.test(own) && !letters ? "rtl" : "ltr" };
}
