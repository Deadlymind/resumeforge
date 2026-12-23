"use client";

import { type FocusEvent, type KeyboardEvent, useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { t } from "@/i18n";
import { toast, useCommands, useIntake } from "@/kit";
import { marksOf } from "@/paper/marks";
import { type Breaks, Measure } from "@/paper/Sheets";
import { checkAdvert } from "@/resume/advert";
import { DESIGNS, geometryFor } from "@/resume/designs";
import { lengthNote, type Note, notesOf } from "@/resume/notes";
import type { Update } from "@/resume/ops";
import { blocksOf, letterOutline, type Outline, outlineOf } from "@/resume/outline";
import { presentResume } from "@/resume/presentation";
import { store, useSteps, useStore } from "@/resume/store";
import type { Resume } from "@/resume/types";
import { Footer } from "@/shell/Footer";
import { useLocale } from "@/use-locale";
import { useActions } from "./actions";
import { AdvertPanel } from "./AdvertPanel";
import { BASICS, type Bench, BenchContext, type Open, type Place } from "./bench";
import { DesignPanel } from "./DesignPanel";
import { CompareWindow, DeleteWindow, RenameWindow } from "./Dialogs";
import { Dock } from "./Dock";
import { DocumentBar, type Window } from "./DocumentBar";
import { fitInto, type Fit } from "./early";
import { LetterPanel } from "./LetterPanel";
import { PaperPane, pageWidthOf, type View } from "./PaperPane";
import { PrintCopy } from "./PrintCopy";
import { EXAMPLE, followAddress, isExample, keepExample, openPanel, PANELS, usePanel, useStarted } from "./start";
import { Strips } from "./Strips";
import { WritePanel } from "./WritePanel";
import "./editor.css";

/** Resumes as this app saves them, and pictures for the photo. */
const FILES = ".json,.png,.jpg,.jpeg,.webp";
/** Notes wait until somebody stops typing. */
const PAUSE = 450;

interface Shown {
  /** The language of the page that the words of the example are in. */
  language: string;
  resume: Resume;
  outline: Outline;
}
function show(raw: Resume, language: string): Shown {
  const resume = presentResume(raw);
  return { language, resume, outline: outlineOf(resume) };
}

/** The value as it was when it last stood still for a moment. */
function useSettled<T>(value: T, wait: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), wait);
    return () => clearTimeout(timer);
  }, [value, wait]);
  return settled;
}

/** What there is to say about the length, beside the first line of the last page. */
function lastPage({ resume, outline }: Shown, { main, side, count }: Breaks): Note | null {
  const { height, top, bottom } = geometryFor(resume, outline.side.length > 0);
  const columns = [main[count - 1] ?? [], side[count - 1] ?? []];
  const used = Math.max(...columns.map((slices) => slices.reduce((sum, slice) => sum + slice.to - slice.from, 0)));
  const first = (columns.find((slices) => slices.length) ?? [])[0]?.key;
  return lengthNote(count, used / (height - top - bottom), blocksOf(outline).find((block) => block.key === first));
}

/** On a wide screen the form and the paper scroll on their own, on a phone the whole page does. */
const scrolls = (frame: HTMLElement): boolean => frame.scrollHeight > frame.clientHeight + 1;

/** The field of the form with this name, with the cursor at the end of the line that was meant. */
function focusField({ field, line }: Place): void {
  const element = document.querySelector<HTMLElement>(`.form [data-field="${CSS.escape(field)}"]`);
  if (!element) return;
  element.focus({ preventScroll: true });
  if (element instanceof HTMLTextAreaElement && line === -1) {
    const end = element.value.split("\n").slice(0, line + 1).join("\n").length;
    element.setSelectionRange(end, end);
  }
  const frame = element.closest<HTMLElement>(".form-body");
  const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
  if (frame && scrolls(frame)) frame.scrollBy({ top: element.getBoundingClientRect().top - frame.getBoundingClientRect().top - frame.clientHeight * 0.3, behavior });
  else element.scrollIntoView({ block: "center", behavior });
}

export function Editor() {
  const saved = useStore();
  const language = useLocale();
  const ready = useStarted();
  // Before the browser draws, so that nobody sees the example first.
  useLayoutEffect(() => {
    followAddress();
    for (const name of store.changedTwice().slice(9)) toast(t("“{name}” was changed in both designs, so there are two versions of it now.", { name }), { duration: 15_000 });
  }, []);
  const raw = saved?.resumes.find((one) => one.id === saved.activeId) ?? EXAMPLE;
  // Another resume starts with a fresh form. Its panel stays.
  return <Workspace key={raw.id} raw={raw} language={language} ready={ready} />;
}

function Workspace({ raw, language, ready }: { raw: Resume; language: string; ready: boolean }) {
  const panel = usePanel();
  const [open, setOpen] = useState<Open>({ section: BASICS, items: {} });
  const [side, setSide] = useState<"form" | "paper">("form");
  const [view, setView] = useState<View>("page");
  const [current, setCurrent] = useState<string>();
  const [asking, setAsking] = useState<Window | null>(null);
  const [fit, setFit] = useState<Fit | null>(null);
  const [breaks, setBreaks] = useState<Breaks | null>(null);
  const [letterBreaks, setLetterBreaks] = useState<Breaks | null>(null);
  const desk = useRef<HTMLDivElement>(null);
  const scrolled = useRef({ form: 0, paper: 0 });

  const shown = useMemo(() => show(raw, language), [raw, language]);
  const { resume, outline } = shown;
  const onLetter = panel === "letter";
  const letter = useMemo(() => (onLetter ? letterOutline(resume) : null), [onLetter, resume]);
  const example = isExample(raw);

  const update = useCallback<Update>(
    (recipe, label) => {
      keepExample(raw);
      store.update(raw.id, recipe, label);
    },
    [raw],
  );
  const actions = useActions(resume, onLetter && resume.letter ? "letter" : "resume", update);
  const intake = useIntake({ accept: FILES, multiple: true, dropText: t("Drop to open the resume, or to use the picture as your photo"), onFiles: actions.take });

  // ── What the paper says about the words ──
  const settled = useSettled(shown, PAUSE);
  const notes = useMemo(() => {
    const known = new Set(blocksOf(outline).map((block) => block.key));
    const quiet = new Set(resume.quiet);
    const length = breaks && lastPage(shown, breaks);
    const all = [...notesOf(settled.resume, settled.outline), ...(length ? [length] : [])];
    // Nobody has to be told about the field they are writing in.
    return all.filter((note) => known.has(note.block) && !quiet.has(note.id) && !(note.field && current === "header"));
  }, [settled, shown, outline, resume.quiet, breaks, current]);
  const later = useDeferredValue(shown);
  const terms = useMemo(() => (panel === "advert" ? checkAdvert(later.resume.job, later.outline) : []), [panel, later]);
  const marks = useMemo(
    () =>
      panel === "advert"
        ? marksOf(
            terms.flatMap((term) => term.places),
            "asked",
          )
        : marksOf(
            notes.flatMap((note) => note.mark ?? []),
            "noted",
          ),
    [panel, terms, notes],
  );

  // ── How large the paper is ──
  const pageWidth = pageWidthOf(resume.settings.pageSize);
  useEffect(() => {
    const frame = desk.current;
    if (!frame) return;
    const observer = new ResizeObserver(() => {
      const next = fitInto(frame.clientWidth, pageWidth);
      // Early.ts may have set this mark before anybody knew the size of the paper.
      frame.toggleAttribute("data-beside", next.beside);
      // In the same moment, so that the paper never lags behind the window.
      flushSync(() => setFit(next));
    });
    // The bar above the paper is as wide as the paper has room, and its height never depends on the answer.
    observer.observe(frame.previousElementSibling ?? frame);
    return () => observer.disconnect();
  }, [pageWidth]);

  // ── Ways through the editor ──
  /** On a phone the form and the paper take turns, and each stays where it was. */
  const turnTo = (next: "form" | "paper") => {
    if (next === side) return;
    scrolled.current[side] = window.scrollY;
    flushSync(() => setSide(next));
    window.scrollTo({ top: scrolled.current[next], behavior: "instant" });
  };
  const goTo = (place: Place) => {
    scrolled.current[side] = window.scrollY;
    flushSync(() => {
      openPanel(place.panel);
      setSide(side);
      const { section, item } = place;
      if (section) setOpen((now) => ({ section, items: item ? { ...now.items, [section]: item } : now.items }));
    });
    focusField(place);
  };
  const showOnPaper = (block: string) => {
    flushSync(() => {
      setView("page");
      setCurrent(block);
      setSide("paper");
    });
    // Beside the form the paper follows by itself.
    if (desk.current && !scrolls(desk.current)) desk.current.querySelector("[data-current]")?.scrollIntoView({ block: "center" });
  };
  const onFocus = (event: FocusEvent) => {
    const place = (event.target as Element).closest<HTMLElement>("[data-place]")?.dataset.place;
    if (place) setCurrent(place);
  };

  const { canUndo, canRedo } = useSteps(raw.id);
  useCommands([
    { id: "undo", title: "Undo", group: "Resume", keys: "mod+z", run: () => store.undo(raw.id), when: canUndo },
    { id: "redo", title: "Redo", group: "Resume", keys: ["mod+shift+z", "mod+y"], run: () => store.redo(raw.id), when: canRedo },
    { id: "download", title: onLetter ? "Download letter PDF" : "Download PDF", group: "Resume", keys: "mod+s", run: actions.pdf },
    { id: "open", title: "Open a file", group: "Resume", keys: "mod+o", run: intake.pick },
    { id: "print", title: "Print…", group: "Resume", keys: "mod+p", run: actions.print },
    { id: "word", title: "Word file (.docx)", group: "Resume", run: actions.word },
    { id: "text", title: "Copy as plain text", group: "Resume", run: actions.copyText },
    { id: "one-page", title: "Fit to one page", group: "Paper", run: () => actions.fit(1) },
    { id: "two-pages", title: "Fit to two pages", group: "Paper", run: () => actions.fit(2) },
    ...PANELS.map(({ id, label }, i) => ({ id: `panel-${id}`, title: label, group: "Panels", keys: String(i + 1), run: () => openPanel(id) })),
  ]);

  const bench: Bench = { raw, resume, outline, update, columns: DESIGNS[resume.settings.template].layout !== "single", notes, beside: Boolean(fit?.beside) && !onLetter, open, setOpen, goTo, fit: actions.fit };

  return (
    <BenchContext value={bench}>
      <div className="bench" data-ready={ready || undefined} data-side={side}>
        {intake.field}
        <DocumentBar example={example} actions={actions} onAsk={setAsking} onOpenFile={intake.pick} />
        <Strips example={example} onOpenFile={intake.pick} />
        <div className="bench-parts">
          <section className="form" aria-label="Form" onFocusCapture={onFocus}>
            <Tabs />
            <div className="form-body">
              <div role="tabpanel" id="panel" aria-labelledby={`tab-${panel}`}>
                {panel === "write" && <WritePanel />}
                {panel === "design" && <DesignPanel onFit={actions.fit} fitting={actions.busy} />}
                {panel === "letter" && <LetterPanel />}
                {panel === "advert" && <AdvertPanel terms={terms} onShow={showOnPaper} onCompare={() => setAsking("compare")} />}
              </div>
              <Footer className="form-foot" />
            </div>
          </section>
          <div className="desk">
            <PaperPane outline={letter ?? outline} letter={onLetter} breaks={letter ? letterBreaks : breaks} fit={fit} view={view} setView={setView} current={current} marks={marks} scroller={desk} />
          </div>
        </div>
        <Dock side={side} onTurn={turnTo} actions={actions} />
        <Measure resume={resume} outline={outline} onBreaks={setBreaks} />
        {letter && <Measure resume={resume} outline={letter} letter onBreaks={setLetterBreaks} />}
        <PrintCopy resume={resume} outline={letter ?? outline} letter={onLetter} />
        {asking === "rename" && <RenameWindow onClose={() => setAsking(null)} />}
        {asking === "delete" && <DeleteWindow onClose={() => setAsking(null)} />}
        {asking === "compare" && <CompareWindow onClose={() => setAsking(null)} />}
      </div>
    </BenchContext>
  );
}

/** The four panels of the form. Arrow keys go from one to the next. */
function Tabs() {
  const panel = usePanel();
  const list = useRef<HTMLDivElement>(null);
  const move = (event: KeyboardEvent) => {
    const at = PANELS.findIndex((one) => one.id === panel);
    const forwards = document.documentElement.dir === "rtl" ? "ArrowLeft" : "ArrowRight";
    const backwards = forwards === "ArrowLeft" ? "ArrowRight" : "ArrowLeft";
    const to = { [forwards]: at + 1, [backwards]: at - 1, Home: 0, End: PANELS.length - 1 }[event.key];
    if (to === undefined || event.key.startsWith("Arrow")) return;
    event.preventDefault();
    const next = PANELS[(to + PANELS.length) % PANELS.length];
    if (!next) return;
    openPanel(next.id);
    list.current?.querySelector<HTMLElement>(`#tab-${next.id}`)?.focus();
  };
  return (
    <div ref={list} className="tabs" role="tablist" aria-label="Panels" onKeyDown={move}>
      {PANELS.map(({ id, label }) => (
        <button key={id} type="button" role="tab" id={`tab-${id}`} aria-controls="panel" aria-selected={id === panel} tabIndex={id === panel ? 0 : -1} onClick={() => openPanel(id)}>
          {label}
        </button>
      ))}
    </div>
  );
}
