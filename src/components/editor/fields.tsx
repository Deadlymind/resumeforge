"use client";

import { locale, plural, t } from "@/i18n";

import { useId, useRef, type ClipboardEvent, type KeyboardEvent, type ReactNode } from "react";
import { Bold, Italic, List } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatDate, LONG_BULLET, normalizeBullets, parseDate, textStats } from "@/lib/resume/text";
import type { DateFormat } from "@/lib/resume/types";
import { cn } from "@/lib/utils";

export function Field({
  label,
  hint,
  className,
  children,
  htmlFor,
}: {
  label: string;
  hint?: ReactNode;
  className?: string;
  children: ReactNode;
  htmlFor: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={htmlFor} className="text-xs font-medium text-muted-foreground">
        {label}
      </Label>
      {children}
      {hint ? <div className="text-[11px] leading-snug text-muted-foreground">{hint}</div> : null}
    </div>
  );
}

export function TextField({
  label,
  value,
  onChange,
  placeholder,
  className,
  type = "text",
  autoComplete = "off",
  softLimit,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  type?: string;
  autoComplete?: string;
  /** Shows a gentle length warning past this many characters. */
  softLimit?: number;
}) {
  const id = useId();
  const over = softLimit !== undefined && value.length > softLimit;
  return (
    <Field
      label={label}
      htmlFor={id}
      className={className}
      hint={over ? <span className="text-amber-700 dark:text-amber-400">{t("{count} characters. Shorter reads better here (about {limit}).", { count: value.length, limit: softLimit })}</span> : undefined}
    >
      <Input
        id={id}
        type={type}
        value={value}
        translate="no"
        dir="auto"
        placeholder={placeholder === "Design" && locale() !== "en" ? t("Design skills") : placeholder ? t(placeholder) : undefined}
        autoComplete={autoComplete}
        spellCheck={type === "text"}
        onChange={(e) => onChange(e.target.value)}
      />
    </Field>
  );
}

/** A month field that accepts most ways of typing a date and shows how it will print. */
export function DateField({
  label,
  value,
  onChange,
  format,
  disabled,
  className,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  format: DateFormat;
  disabled?: boolean;
  className?: string;
}) {
  const id = useId();
  const parsed = parseDate(value);
  const shown = formatDate(value, format);
  let hint: ReactNode;
  if (disabled) hint = t("Shown as {date}", { date: t("Present") });
  else if (!value.trim()) hint = t("e.g. 2021-03, 03/2021 or {date}", { date: formatDate("2021-03", "MMM YYYY") });
  else if (parsed) hint = shown === value.trim() ? "Looks good" : t("Shown as {date}", { date: shown });
  else hint = "Not a date we recognise. It will be shown as typed.";
  return (
    <Field label={label} htmlFor={id} className={className} hint={hint}>
      <Input
        id={id}
        value={disabled ? "" : value}
        disabled={disabled}
        dir="auto"
        translate="no"
        placeholder={disabled ? t("Present") : "2021-03"}
        autoComplete="off"
        inputMode="text"
        onChange={(e) => onChange(e.target.value)}
      />
    </Field>
  );
}

function replaceRange(el: HTMLTextAreaElement, start: number, end: number, text: string, onChange: (v: string) => void) {
  el.focus();
  el.setSelectionRange(start, end);
  // execCommand keeps the browser's undo history intact, which setRangeText does not.
  const done = text === "" ? document.execCommand("delete") : document.execCommand("insertText", false, text);
  if (!done) {
    el.setRangeText(text, start, end, "end");
    onChange(el.value);
  }
}

/**
 * A textarea with light writing help: Enter continues a bullet list, pasted
 * bullets are normalised, Ctrl+B and Ctrl+I add emphasis, and a line under the
 * field reports length.
 */
export function SmartTextarea({
  label,
  value,
  onChange,
  placeholder,
  rows = 4,
  bullets,
  mode,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
  /** Shows the bullet list button and bullet hints. */
  bullets: boolean;
  mode: "summary" | "bullets" | "list";
}) {
  const id = useId();
  const ref = useRef<HTMLTextAreaElement>(null);

  const wrap = (marker: string) => {
    const el = ref.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e } = el;
    const selected = el.value.slice(s, e) || t("text");
    // Each line is wrapped on its own, after its bullet mark and inside its outer spaces: the marks do not
    // work across a line break, around the dash of a bullet or next to a space.
    const parts = selected.split("\n").map((line) => {
      const m = /^(\s*(?:[-*•]\s+)?)(.*?)(\s*)$/.exec(line);
      const lead = m?.[1] ?? "";
      const body = m?.[2] ?? "";
      const tail = m?.[3] ?? "";
      return body ? { lead, inner: body.length, text: `${lead}${marker}${body}${marker}${tail}` } : { lead: "", inner: 0, text: line };
    });
    replaceRange(el, s, e, parts.map((p) => p.text).join("\n"), onChange);
    const only = parts.length === 1 ? parts[0] : undefined;
    if (only && only.inner) {
      const from = s + only.lead.length + marker.length;
      el.setSelectionRange(from, from + only.inner);
    }
  };

  const toggleBullets = () => {
    const el = ref.current;
    if (!el) return;
    const text = el.value;
    let s = el.selectionStart;
    let e = el.selectionEnd;
    if (s === e) {
      s = 0;
      e = text.length;
    } else {
      // A selection made with Shift+Down ends at the start of the next line; that line is not part of it.
      if (e > s && text[e - 1] === "\n") e -= 1;
      s = text.lastIndexOf("\n", s - 1) + 1;
      const nl = text.indexOf("\n", e);
      e = nl === -1 ? text.length : nl;
    }
    const lines = text.slice(s, e).split("\n");
    const mark = /^\s*[-*•·▪◦‣–—]\s+/; // every mark the preview draws as a bullet
    const filled = lines.filter((l) => l.trim());
    const allBullets = filled.length > 0 && filled.every((l) => mark.test(l));
    const next = lines
      .map((l) => {
        if (!l.trim()) return filled.length === 0 ? "- " : l;
        return allBullets ? l.replace(mark, "") : mark.test(l) ? l : `- ${l.trim()}`;
      })
      .join("\n");
    replaceRange(el, s, e, next, onChange);
  };

  const onKeyDown = (ev: KeyboardEvent<HTMLTextAreaElement>) => {
    const el = ev.currentTarget;
    if ((ev.ctrlKey || ev.metaKey) && !ev.altKey && !ev.shiftKey) {
      const key = ev.key.toLowerCase();
      if (key === "b" || key === "i") {
        ev.preventDefault();
        wrap(key === "b" ? "**" : "*");
      }
      return;
    }
    if (ev.key !== "Enter" || ev.shiftKey || ev.nativeEvent.isComposing) return;
    const { selectionStart: s, selectionEnd: e } = el;
    if (s !== e) return;
    const lineStart = el.value.lastIndexOf("\n", s - 1) + 1;
    const line = el.value.slice(lineStart, s);
    if (!/^- /.test(line) && line !== "-") return;
    ev.preventDefault();
    if (line.trim() === "-") replaceRange(el, lineStart, s, "", onChange);
    else replaceRange(el, s, s, "\n- ", onChange);
  };

  const onPaste = (ev: ClipboardEvent<HTMLTextAreaElement>) => {
    const pasted = ev.clipboardData.getData("text/plain");
    const cleaned = normalizeBullets(pasted.replace(/\r\n?/g, "\n")).replace(/\u00a0/g, " ");
    if (cleaned === pasted) return;
    ev.preventDefault();
    const el = ev.currentTarget;
    replaceRange(el, el.selectionStart, el.selectionEnd, cleaned, onChange);
  };

  const stats = textStats(value);
  const [beforeMarker, afterMarker] = t("Start a line with - for a bullet. Enter continues the list.").split(" - ");
  let hint: ReactNode = null;
  if (mode === "summary") {
    hint = stats.chars ? (
      <>
        <span translate="no">{plural(stats.chars, "{count} character", "{count} characters")} · {plural(stats.words, "{count} word", "{count} words")}</span>
        {stats.chars > 700 ? (
          <span className="text-amber-700 dark:text-amber-400"> · On the long side. Two to four sentences is plenty.</span>
        ) : stats.chars < 120 ? (
          <span> · A little short. Aim for two to four sentences.</span>
        ) : null}
      </>
    ) : (
      "Two to four sentences. Lead with your role and your strongest result."
    );
  } else if (mode === "bullets") {
    hint = stats.bullets ? (
      <>
        <span translate="no">{plural(stats.bullets, "{count} bullet", "{count} bullets")} · {plural(stats.words, "{count} word", "{count} words")}</span>
        {stats.longBullets ? (
          <span className="text-amber-700 dark:text-amber-400">
            {" "}
            · {plural(stats.longBullets, "{count} bullet runs past {limit} characters", "{count} bullets run past {limit} characters", { limit: LONG_BULLET })}
          </span>
        ) : null}
        {stats.bullets > 6 ? <span className="text-amber-700 dark:text-amber-400"> · Consider keeping the strongest 4 to 6</span> : null}
      </>
    ) : (
      <span translate="no">
        {beforeMarker} <kbd className="rounded border px-1 font-mono text-[10px]">-</kbd> {afterMarker}
      </span>
    );
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-end justify-between gap-2">
        <Label htmlFor={id} className="text-xs font-medium text-muted-foreground">
          {label}
        </Label>
        {mode !== "list" ? (
          <div className="flex items-center gap-0.5">
            {bullets ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button type="button" variant="ghost" size="icon-xs" aria-label="Toggle bullet list" onClick={toggleBullets}>
                    <List />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Bullet list</TooltipContent>
              </Tooltip>
            ) : null}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button type="button" variant="ghost" size="icon-xs" aria-label="Bold" onClick={() => wrap("**")}>
                  <Bold />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Bold (Ctrl+B)</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button type="button" variant="ghost" size="icon-xs" aria-label="Italic" onClick={() => wrap("*")}>
                  <Italic />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Italic (Ctrl+I)</TooltipContent>
            </Tooltip>
          </div>
        ) : null}
      </div>
      <Textarea
        id={id}
        ref={ref}
        value={value}
        rows={rows}
        translate="no"
        dir="auto"
        placeholder={placeholder ? t(placeholder) : undefined}
        className="min-h-0 resize-y leading-relaxed"
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={mode === "list" ? undefined : onKeyDown}
        onPaste={mode === "list" ? undefined : onPaste}
      />
      {hint ? <div className="text-[11px] leading-snug text-muted-foreground">{hint}</div> : null}
    </div>
  );
}
