// The selected app dictionary is installed after hydration. Server rendering,
// tests, and workers that have not opted into a dictionary use English.
type Values = Record<string, string | number>;
export type Dictionary = Record<string, string>;
let words: Dictionary = Object.create(null);
let language = "en";
/** The language of the page and its words. The two above are English while something runs in English. */
let page = { language, words };
let rules: Intl.PluralRules | undefined;
export function locale(): string {
  return language;
}
export const pageLocale = (): string => page.language;
/** What a text is called on the page, also while something runs in English. */
export const pageWord = (key: string): string => page.words[key] ?? key;
export function rtl(): boolean {
  return language === "ar" || language === "ur";
}
export function setDictionary(lang: string, dictionary: Dictionary) {
  language = lang;
  words = Object.assign(Object.create(null), dictionary);
  page = { language, words };
  rules = undefined;
}
const none: Dictionary = Object.create(null);
/** Runs something in English, whatever the language of the page is. */
export function inEnglish<T>(run: () => T): T {
  const before = { language, words, rules };
  [language, words, rules] = ["en", none, undefined];
  try {
    return run();
  } finally {
    ({ language, words, rules } = before);
  }
}
export function normalizeKey(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}
function interpolate(text: string, vars?: Values): string {
  return vars
    ? text.replace(/\{([a-zA-Z_0-9]+)\}/g, (token, key: string) =>
        Object.hasOwn(vars, key) ? String(vars[key]) : token,
      )
    : text;
}
function variant(value: string, category: string): string {
  if (!value.includes("||")) return value;
  const [base, ...parts] = value.split(
    /\|\|(?=(?:zero|one|two|few|many|other)=)/,
  );
  return (
    parts
      .find((part) => part.startsWith(category + "="))
      ?.slice(category.length + 1) || base
  );
}
/** Use only application-owned keys. Interpolated values are opaque, never looked up. */
export function t(key: string, vars?: Values): string {
  const translated = words[normalizeKey(key)];
  return interpolate(translated ? variant(translated, "other") : key, vars);
}
export function plural(
  n: number,
  one: string,
  other: string,
  vars?: Values,
): string {
  rules ??= new Intl.PluralRules(language);
  const category = rules.select(n);
  const key = category === "one" ? one : other;
  const value = words[normalizeKey(key)];
  return interpolate(
    value ? variant(value, category) : Math.abs(n) === 1 ? one : other,
    { ...vars, count: n },
  );
}
