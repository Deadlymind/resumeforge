"use client";

import { Check, RotateCcw } from "lucide-react";
import { type CSSProperties, useDeferredValue, useId, useState } from "react";
import { locale, t } from "@/i18n";
import { readableOn } from "@/resume/color";
import { ACCENTS, DATE_FORMATS, LIMITS, NEW_SETTINGS, PAGE_SIZES, TEMPLATES } from "@/resume/defaults";
import { FONT_FAMILIES, FONT_PAIRS, type FontFamily, getFontPair } from "@/resume/fonts";
import { ops } from "@/resume/ops";
import { formatDate, spoken } from "@/resume/text";
import type { DateFormat, PageSize, Settings } from "@/resume/types";
import { useBench } from "./bench";
import { Dial, Segments, Switch } from "./fields";
import { Mini } from "./Mini";

function Templates() {
  const { resume, update } = useBench();
  const later = useDeferredValue(resume);
  return (
    <fieldset className="templates">
      <legend>Template</legend>
      {TEMPLATES.map(({ id, name, blurb }) => (
        <label key={id}>
          <input
            type="radio"
            name="template"
            aria-labelledby={`template-${id}`}
            aria-describedby={`template-${id}-is`}
            checked={resume.settings.template === id}
            onChange={() => update(ops.settings({ template: id }))}
          />
          <Mini resume={later} template={id} />
          <span id={`template-${id}`} className="templates-name">
            {name}
          </span>
          <span id={`template-${id}-is`} className="visually-hidden">
            {blurb}
          </span>
        </label>
      ))}
      <p className="hint">{TEMPLATES.find((one) => one.id === resume.settings.template)?.blurb}</p>
    </fieldset>
  );
}

function Colours() {
  const { resume, update } = useBench();
  const { accent } = resume.settings;
  const custom = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const set = (value: string) => update(ops.settings({ accent: value.toLowerCase() }), "accent");
  const known = ACCENTS.find((one) => one.value === accent);
  return (
    <fieldset className="colours">
      <legend>Colour</legend>
      <div className="colours-row">
        {ACCENTS.map(({ name, value }) => (
          <label key={value} title={name} style={{ "--chip": value, "--on-chip": readableOn(value) } as CSSProperties}>
            <input type="radio" name="accent" checked={accent === value} aria-label={name} onChange={() => set(value)} />
            {accent === value && <Check size={18} strokeWidth={2.4} aria-hidden="true" />}
          </label>
        ))}
      </div>
      <div className="colours-own">
        <label htmlFor={custom}>Custom colour</label>
        <input id={custom} type="color" value={accent} onChange={(event) => set(event.target.value)} />
        <input
          className="control"
          aria-label="Colour as a hex code"
          translate="no"
          spellCheck={false}
          autoComplete="off"
          value={draft ?? accent}
          onChange={(event) => {
            const text = event.target.value.trim();
            setDraft(event.target.value);
            // Counts as soon as it is a whole colour, with or without the sign in front.
            const [, hex] = /^#?([0-9a-f]{6})$/i.exec(text) ?? [];
            if (hex) set(`#${hex}`);
          }}
          onBlur={() => setDraft(null)}
        />
        <span className="hint">{known?.name}</span>
      </div>
    </fieldset>
  );
}

const typeOf = (family: FontFamily): CSSProperties => ({ fontFamily: `"${family.css}", ${family.fallback}` });

function Typefaces() {
  const { resume, update } = useBench();
  const chosen = getFontPair(resume.settings.fontPair).id;
  return (
    <fieldset className="faces">
      <legend>Font pairing</legend>
      {FONT_PAIRS.map((pair) => {
        const [heading, body] = [FONT_FAMILIES[pair.heading], FONT_FAMILIES[pair.body]] as [FontFamily, FontFamily];
        return (
          <label key={pair.id}>
            <input type="radio" name="font-pair" checked={chosen === pair.id} onChange={() => update(ops.settings({ fontPair: pair.id }))} />
            <span className="faces-name" translate="no" style={typeOf(heading)}>
              {heading.label}
            </span>
            <span className="faces-text" translate="no" style={typeOf(body)}>
              {body === heading ? t("for headings and text") : t("with {font}", { font: body.label })}
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}

/** How the resume looks. Every change shows on the paper at once. */
export function DesignPanel({ onFit, fitting }: { onFit: (pages: 1 | 2) => void; fitting: boolean }) {
  const { resume, update } = useBench();
  const { settings } = resume;
  const numbers = new Intl.NumberFormat(locale(), { maximumFractionDigits: 2 });
  const set = (patch: Partial<Settings>) => update(ops.settings(patch), Object.keys(patch)[0]);
  const formats = useId();
  const papers = (Object.keys(PAGE_SIZES) as PageSize[]).map((id) => ({
    id,
    label: PAGE_SIZES[id].label,
    note: id === "a4" ? t("{size} mm", { size: `${numbers.format(210)} × ${numbers.format(297)}` }) : t("{size} in", { size: `${numbers.format(8.5)} × ${numbers.format(11)}` }),
  }));
  return (
    <div className="design-panel">
      <Templates />
      <Colours />
      <Typefaces />
      <fieldset className="dials">
        <legend>Size and space</legend>
        <Dial label="Font size" value={settings.fontSize} {...LIMITS.fontSize} unit={t("pt")} onChange={(fontSize) => set({ fontSize })} />
        <Dial label="Line spacing" value={settings.lineHeight} {...LIMITS.lineHeight} unit="" onChange={(lineHeight) => set({ lineHeight })} />
        <Dial label="Section spacing" value={settings.spacing} {...LIMITS.spacing} unit="" onChange={(spacing) => set({ spacing })} />
        <Dial label="Page margins" value={settings.margin} {...LIMITS.margin} unit={t("mm")} onChange={(margin) => set({ margin })} />
      </fieldset>
      <fieldset className="lengths">
        <legend>Length</legend>
        <div className="row">
          <button type="button" className="btn btn-small btn-quiet" disabled={fitting} onClick={() => onFit(1)}>
            Fit to one page
          </button>
          <button type="button" className="btn btn-small btn-quiet" disabled={fitting} onClick={() => onFit(2)}>
            Fit to two pages
          </button>
        </div>
        <p className="hint">Tightens the spaces first, then the lines and the margins, and the size of the text last. Never below 9 pt.</p>
      </fieldset>
      <fieldset className="paper-panel">
        <legend>Paper</legend>
        <Segments label="Paper size" name="paper-size" hideLabel value={settings.pageSize} options={papers} onChange={(pageSize) => set({ pageSize })} />
        <Switch label="Number the pages when there are two or more" checked={settings.pageNumbers} onChange={(pageNumbers) => set({ pageNumbers })} />
        <div className="field">
          <label htmlFor={formats}>Date format</label>
          <select id={formats} className="control" translate="no" value={settings.dateFormat} onChange={(event) => set({ dateFormat: event.target.value as DateFormat })}>
            {DATE_FORMATS.map((format) => (
              <option key={format} value={format}>
                {spoken(settings, () => formatDate("2024-03", format))}
              </option>
            ))}
          </select>
        </div>
        {locale() !== "en" && <Switch label="Dates and headings in English" checked={settings.english} onChange={(english) => set({ english })} />}
      </fieldset>
      <button
        type="button"
        className="text-button reset"
        onClick={() => update(ops.settings({ accent: NEW_SETTINGS.accent, fontPair: NEW_SETTINGS.fontPair, fontSize: NEW_SETTINGS.fontSize, lineHeight: NEW_SETTINGS.lineHeight, spacing: NEW_SETTINGS.spacing, margin: NEW_SETTINGS.margin }))}
      >
        <RotateCcw className="turns" size={17} strokeWidth={2} aria-hidden="true" />
        Reset colours, fonts and spacing
      </button>
    </div>
  );
}
