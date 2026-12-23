import { describe, expect, it } from "vitest";
import { checkAdvert, languageOf, placesOf, termsOf } from "./advert";
import { NO_JOB } from "./defaults";
import { blocksOf, outlineOf } from "./outline";
import { demoResume } from "./sample";
import type { Job } from "./types";

const terms = (advert: string) => termsOf(advert).map((term) => term.text);
const check = (job: Partial<Job>) => checkAdvert({ ...NO_JOB, ...job }, outlineOf(demoResume())).map((term) => `${term.text}: ${term.places.length ? "yes" : "no"}`);

describe("the terms of an advert", () => {
  it("are the points of its list, without the words around them", () => {
    const list = "Warehouse Lead\nRequirements:\n- Strong experience with stock control\n- Forklift licence required\n- SAP and Excel\nWe offer:\n- 30 days holiday\n- Free fruit";
    const found = terms(list).map((term) => term.toLowerCase());
    for (const term of ["stock control", "forklift licence", "sap", "excel"]) expect(found).toContain(term);
    // What the company gives is nothing a resume has to answer.
    for (const term of found) expect(term).not.toMatch(/holiday|fruit|strong|experience/);
  });
  it("are found in running text as well", () => {
    const found = terms("You will build interfaces with React and TypeScript. We use GraphQL. Knowledge of Docker is a plus.");
    for (const term of ["React", "TypeScript", "GraphQL", "Docker"]) expect(found).toContain(term);
  });
  it("are none for an empty advert", () => {
    expect(terms("")).toEqual([]);
    expect(terms("  \n - \n")).toEqual([]);
  });
  it("tells the language of an advert", () => {
    expect(languageOf("Wir suchen eine Person mit Erfahrung im Kundenservice und Freude an der Arbeit")).toBe("de");
    expect(languageOf("We are looking for somebody with experience in customer service and a love of the work")).toBe("en");
  });
});

describe("the check", () => {
  it("finds four of the six things the example advert asks for", () => {
    const { job } = demoResume();
    expect(check(job).sort()).toEqual(["Budget planning: no", "Customer service: yes", "Data protection: yes", "Forklift licence: no", "Inventory databases: yes", "Staff rotas: yes"]);
  });
  it("knows the same thing in other forms and under its other names", () => {
    // The resume says "data protection" and "queue".
    expect(check({ advert: "- Managing queues\n- GDPR\n- Handover" })).toEqual(["GDPR: yes", "queues: yes", "Handover: yes"]);
    expect(check({ added: ["databases inventory"] })).toEqual(["databases inventory: yes"]);
    expect(check({ added: ["register"] })).toEqual(["register: yes"]);
    // The example on the FAQ page.
    const resume = demoResume();
    resume.basics.headline = "Budget management for a lost property office";
    expect(checkAdvert({ ...NO_JOB, added: ["managing budgets", "managing hotels"] }, outlineOf(resume)).map((term) => term.places.length)).toEqual([1, 0]);
  });
  it("does not find a word inside of another one", () => {
    expect(check({ added: ["age", "rain", "Java"] })).toEqual(["age: no", "rain: no", "Java: no"]);
  });
  it("leaves out what was put aside, and shows own words once", () => {
    const { job } = demoResume();
    expect(check({ ...job, ignored: ["Forklift licence"], added: ["umbrella", "umbrella"] }).filter((term) => /umbrella|Forklift/.test(term))).toEqual(["umbrella: yes"]);
  });
  it("says where each word stands", () => {
    const blocks = blocksOf(outlineOf(demoResume()));
    const [place] = placesOf("Staff rotas", blocks);
    const text = blocks.find((block) => block.key === place?.block)?.parts.find((part) => part.id === place?.part)?.text;
    expect(text?.slice(place?.from, place?.to)).toBe("Staff rotas");
  });
});
