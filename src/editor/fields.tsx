"use client";

import { Bold, Italic, List } from "lucide-react";
import { type ClipboardEvent, type KeyboardEvent, type ReactNode, useId, useRef, useState } from "react";
import { locale, plural, t } from "@/i18n";
import { formatDate, isNow, LONG_BULLET, normalizeBullets, parseDate, spoken, textStats } from "@/resume/text";
import type { Settings } from "@/resume/types";

interface Common {
  /** Its name for the paper: a click there opens this field. */
  field: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}

function Field({ id, label, hint, wide, children }: { id: string; label: string; hint?: ReactNode; wide?: boolean; children: ReactNode }) {
  return (
    <div className={wide ? "field is-wide" : "field"}>
      <label htmlFor={id}>{label}</label>
      {children}
      {hint && (
        <p className="hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
    </div>
  );
}

interface TextProps extends Common {
  placeholder?: string;
  type?: "text" | "email" | "tel" | "url";
  autoComplete?: string;
  /** Says so, calmly, when the text is longer than this. */
  softLimit?: number;
  wide?: boolean;
}

export function TextField({ field, label, value, onChange, placeholder, type = "text", autoComplete = "off", softLimit, wide }: TextProps) {
  const id = useId();
  const over = softLimit !== undefined && value.length > softLimit;
  return (
    <Field id={id} label={label} wide={wide} hint={over && t("{count} characters. Shorter reads better here (about {limit}).", { count: value.length, limit: softLimit })}>
      <input
        id={id}
        className="control"
        // An address is typed here in many forms, and the browser must not refuse any of them.
        type="text"
        inputMode={type}
        data-field={field}
        value={value}
        translate="no"
        dir="auto"
        // "Design" is also the name of a tab, and that one is another word in most languages.
        placeholder={placeholder === "Design" && locale() !== "en" ? t("Design skills") : placeholder && t(placeholder)}
        autoComplete={autoComplete}
        spellCheck={type === "text"}
        aria-describedby={over ? `${id}-hint` : undefined}
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  );
}

/** A month that can be typed in most of the ways people write one. It says how it will be printed. */
export function DateField({ field, label, value, onChange, settings, now }: Common & { settings: Settings; /** The entry goes on, so there is no end to type. */ now?: boolean }) {
  const id = useId();
  const printed = (date: string, format = settings.dateFormat) => spoken(settings, () => formatDate(date, format));
  const shown = printed(value);
  const hint = now
    ? undefined
    : !value.trim()
      ? t("e.g. 2021-03, 03/2021 or {date}", { date: printed("2021-03", "MMM YYYY") })
      : !parseDate(value) && !isNow(value)
        ? t("Not a date we recognise. It will be shown as typed.")
        : shown === value.trim()
          ? undefined
          : t("Shown as {date}", { date: shown });
  return (
    <Field id={id} label={label} hint={hint}>
      <input
        id={id}
        className="control"
        data-field={field}
        value={now ? "" : value}
        disabled={now}
        dir="auto"
        translate="no"
        placeholder={now ? spoken(settings, () => t("Present")) : "2021-03"}
        autoComplete="off"
        aria-describedby={hint ? `${id}-hint` : undefined}
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  );
}

/** Puts a text in the place of another one, and leaves the cursor behind it. */
function replaceRange(area: HTMLTextAreaElement, from: number, to: number, text: string, onChange: (value: string) => void): void {
  area.focus();
  area.setSelectionRange(from, to);
  const done = text === "" ? document.execCommand("delete") : document.execCommand("insertText", false, text);
  if (!done) {
    area.setRangeText(text, from, to, "end");
    onChange(area.value);
  }
}

/** Every mark that the paper prints as a bullet point. */
const MARK = /^\s*[-*•·▪◦‣–—]\s+/;

/** Puts a mark around every selected line, behind its bullet and inside its spaces: it does not work across a line break. */
function wrap(area: HTMLTextAreaElement, marker: string, onChange: (value: string) => void): void {
  const { selectionStart: from, selectionEnd: to } = area;
  const lines = (area.value.slice(from, to) || t("text")).split("\n").map((line) => {
    const [, lead = "", body = "", tail = ""] = /^(\s*(?:[-*•]\s+)?)(.*?)(\s*)$/.exec(line) ?? [];
    return body ? { lead: lead.length, inner: body.length, text: `${lead}${marker}${body}${marker}${tail}` } : { lead: 0, inner: 0, text: line };
  });
  replaceRange(area, from, to, lines.map((line) => line.text).join("\n"), onChange);
  const [only] = lines;
  if (lines.length === 1 && only?.inner) area.setSelectionRange(from + only.lead + marker.length, from + only.lead + marker.length + only.inner);
}

function toggleBullets(area: HTMLTextAreaElement, onChange: (value: string) => void): void {
  const text = area.value;
  let [from, to] = [area.selectionStart, area.selectionEnd];
  if (from === to) [from, to] = [0, text.length];
  else {
    // A selection made with Shift and Down ends at the start of the next line, which is not part of it.
    if (text[to - 1] === "\n") to -= 1;
    from = text.lastIndexOf("\n", from - 1) + 1;
    const end = text.indexOf("\n", to);
    to = end < 0 ? text.length : end;
  }
  const lines = text.slice(from, to).split("\n");
  const filled = lines.filter((line) => line.trim());
  const all = filled.length > 0 && filled.every((line) => MARK.test(line));
  const next = lines.map((line) => {
    if (!line.trim()) return filled.length ? line : "- ";
    if (all) return line.replace(MARK, "");
    return MARK.test(line) ? line : `- ${line.trim()}`;
  });
  replaceRange(area, from, to, next.join("\n"), onChange);
}

/** A return behind a bullet point starts the next one, and ends the list behind an empty one. */
function continueList(event: KeyboardEvent<HTMLTextAreaElement>, onChange: (value: string) => void): void {
  const area = event.currentTarget;
  const { selectionStart: from, selectionEnd: to } = area;
  if (event.shiftKey || event.nativeEvent.isComposing || from !== to) return;
  const start = area.value.lastIndexOf("\n", from - 1) + 1;
  const line = area.value.slice(start, from);
  if (!line.startsWith("- ") && line !== "-") return;
  event.preventDefault();
  if (line.trim() === "-") replaceRange(area, start, from, "", onChange);
  else replaceRange(area, from, from, "\n- ", onChange);
}

interface AreaProps extends Common {
  /** `points`: a text with a list. `prose`: sentences. `list`: words between commas. */
  kind: "points" | "prose" | "list";
  rows?: number;
  placeholder?: string;
  hint?: ReactNode;
}

/** A longer text with a little help: lists go on by themselves, pasted ones are tidied, and there is bold and italic. */
export function TextArea({ field, label, value, onChange, kind, rows = 4, placeholder, hint }: AreaProps) {
  const id = useId();
  const ref = useRef<HTMLTextAreaElement>(null);
  const plain = kind === "list";
  const act = (action: (area: HTMLTextAreaElement, onChange: (value: string) => void) => void) => {
    if (ref.current) action(ref.current, onChange);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey) {
      const marker = { b: "**", i: "*" }[event.key.toLowerCase()];
      if (!marker) return;
      event.preventDefault();
      wrap(event.currentTarget, marker, onChange);
    } else if (event.key === "Enter") continueList(event, onChange);
  };
  const onPaste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    const pasted = event.clipboardData.getData("text/plain");
    const clean = normalizeBullets(pasted.replace(/\r\n?/g, "\n")).replace(/\u00a0/g, " ");
    if (clean === pasted) return;
    event.preventDefault();
    const area = event.currentTarget;
    replaceRange(area, area.selectionStart, area.selectionEnd, clean, onChange);
  };

  return (
    <div className="field is-wide">
      <div className="field-head">
        <label htmlFor={id}>{label}</label>
        {!plain && (
          <div className="field-tools">
            {kind === "points" && (
              <button type="button" className="icon-button" aria-label="Toggle bullet list" title="Bullet list" onClick={() => act(toggleBullets)}>
                <List size={18} strokeWidth={1.9} aria-hidden="true" />
              </button>
            )}
            <button type="button" className="icon-button" aria-label="Bold" title="Bold (Ctrl+B)" onClick={() => act((area) => wrap(area, "**", onChange))}>
              <Bold size={17} strokeWidth={2} aria-hidden="true" />
            </button>
            <button type="button" className="icon-button" aria-label="Italic" title="Italic (Ctrl+I)" onClick={() => act((area) => wrap(area, "*", onChange))}>
              <Italic size={17} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
      <textarea
        ref={ref}
        id={id}
        className="control grows"
        data-field={field}
        value={value}
        rows={rows}
        translate="no"
        dir="auto"
        placeholder={placeholder && t(placeholder)}
        aria-describedby={hint ? `${id}-hint` : undefined}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={plain ? undefined : onKeyDown}
        onPaste={plain ? undefined : onPaste}
      />
      {hint && (
        <p className="hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
    </div>
  );
}

/** How long a list of points is. It counts, and only speaks up when there is a reason. */
export function pointsHint(value: string): string {
  const { bullets, words, longBullets } = textStats(value);
  if (!bullets) return t("Start a line with - for a bullet. Enter continues the list.");
  const counted = [plural(bullets, "{count} bullet", "{count} bullets"), plural(words, "{count} word", "{count} words")];
  if (longBullets) counted.push(plural(longBullets, "{count} bullet runs past {limit} characters", "{count} bullets run past {limit} characters", { limit: LONG_BULLET }));
  return counted.join(", ");
}

export function summaryHint(value: string): string {
  const { chars, words } = textStats(value);
  if (!chars) return t("Two to four sentences. Lead with your role and your strongest result.");
  return [plural(chars, "{count} character", "{count} characters"), plural(words, "{count} word", "{count} words")].join(", ");
}

interface NumberProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  /** Such as "pt". It stands behind the number. */
  unit: string;
  onChange: (value: number) => void;
}

/** A slider with a field for the exact number. The field can be typed into key by key: only a number that is allowed counts. */
export function Dial({ label, value, min, max, step, unit, onChange }: NumberProps) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const read = (text: string) => (text.trim() ? Number(text.replace(",", ".")) : Number.NaN);
  const type = (text: string) => {
    setDraft(text);
    if (read(text) >= min && read(text) <= max) onChange(read(text));
  };
  /** What is too large or too small becomes the nearest number that is possible. */
  const leave = () => {
    const number = read(draft ?? "");
    if (Number.isFinite(number)) onChange(Math.min(max, Math.max(min, number)));
    setDraft(null);
  };
  return (
    <div className="dial">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        className="slide"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ "--part": `${((value - min) / (max - min)) * 100}%` } as React.CSSProperties}
        aria-valuetext={`${value} ${unit}`.trim()}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <span className="dial-number">
        <input
          className="control"
          type="text"
          inputMode="decimal"
          aria-label={t("{label}, exact value", { label })}
          translate="no"
          value={draft ?? String(value)}
          onChange={(event) => type(event.target.value)}
          onBlur={leave}
          onKeyDown={(event) => {
            const by = { ArrowUp: step, ArrowDown: -step }[event.key];
            if (!by) return;
            event.preventDefault();
            setDraft(null);
            onChange(Math.min(max, Math.max(min, Math.round((value + by) * 100) / 100)));
          }}
        />
        <span aria-hidden="true">{unit}</span>
      </span>
    </div>
  );
}

export function Switch({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="switch">
      <span>{label}</span>
      <input type="checkbox" role="switch" checked={checked} onChange={(event) => onChange(event.target.checked)} />
    </label>
  );
}

interface SegmentsProps<T extends string> {
  label: string;
  name: string;
  value: T;
  options: readonly { id: T; label: string; note?: string }[];
  onChange: (value: T) => void;
  hideLabel?: boolean;
}

/** One of a few, all in sight. */
export function Segments<T extends string>({ label, name, value, options, onChange, hideLabel }: SegmentsProps<T>) {
  return (
    <fieldset className="choices">
      <legend className={hideLabel ? "visually-hidden" : "label"}>{label}</legend>
      <div className="segments">
        {options.map((option) => (
          <label key={option.id}>
            <input type="radio" name={name} checked={option.id === value} onChange={() => onChange(option.id)} />
            <span>{option.label}</span>
            {option.note && <small translate="no">{option.note}</small>}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
