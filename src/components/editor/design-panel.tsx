"use client";

import { locale, t } from "@/i18n";

import { useId, type ReactNode } from "react";
import { Check, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { ACCENTS, DATE_FORMATS, DEFAULT_SETTINGS, FONT_PAIRS, LIMITS, PAGE_SIZES, TEMPLATES } from "@/lib/resume/defaults";
import { readableOn } from "@/lib/resume/color";
import { ops, type Update } from "@/lib/resume/ops";
import { formatDate } from "@/lib/resume/text";
import type { DateFormat, PageSize, Resume, TemplateId } from "@/lib/resume/types";
import { cn } from "@/lib/utils";
import { PRESSED } from "./content-panel";
import { TemplateThumb } from "./template-thumb";

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 rounded-xl border bg-card p-3.5">
      <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{title}</h3>
      {children}
    </section>
  );
}

function SliderRow({
  label,
  value,
  display,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  display: string;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}) {
  const id = useId();
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between">
        <Label id={id} className="text-xs font-medium text-muted-foreground">
          {label}
        </Label>
        <span className="tabular text-xs text-foreground">{display}</span>
      </div>
      <Slider aria-labelledby={id} value={[value]} min={min} max={max} step={step} onValueChange={([v]) => onChange(v)} />
    </div>
  );
}

export function DesignPanel({ resume, update }: { resume: Resume; update: Update }) {
  const s = resume.settings;
  const numbers = new Intl.NumberFormat(locale(), { maximumFractionDigits: 2 });
  const decimal = new Intl.NumberFormat(locale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const set = (patch: Partial<typeof s>) => update(ops.settings(patch));
  const fontId = useId();
  const dateId = useId();
  const colorId = useId();
  const isPreset = ACCENTS.some((a) => a.value === s.accent);

  return (
    <div className="space-y-2.5">
      <Group title="Template">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="group" aria-label="Template">
          {TEMPLATES.map((t) => {
            const active = s.template === t.id;
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={active}
                aria-label={`${t.name} template`}
                title={t.blurb}
                onClick={() => set({ template: t.id as TemplateId })}
                className={cn(
                  "group rounded-lg border p-1.5 text-start outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                  active ? "border-brand bg-brand-soft/60" : "hover:border-foreground/30",
                )}
              >
                <TemplateThumb id={t.id} accent={s.accent} className="w-full rounded-sm border border-black/10 bg-white" />
                <div className="mt-1.5 flex items-center justify-between px-0.5 text-xs font-medium">
                  {t.name}
                  {active ? <Check className="size-3.5 text-brand" /> : null}
                </div>
              </button>
            );
          })}
        </div>
        <p className="text-[11px] leading-snug text-muted-foreground">{TEMPLATES.find((t) => t.id === s.template)?.blurb}.</p>
      </Group>

      <Group title="Colour">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Accent colour">
          {ACCENTS.map((a) => {
            const active = s.accent === a.value;
            return (
              <button
                key={a.value}
                type="button"
                aria-pressed={active}
                aria-label={`${a.name} accent colour`}
                title={a.name}
                onClick={() => set({ accent: a.value })}
                style={{ backgroundColor: a.value, color: readableOn(a.value) }}
                className={cn(
                  "flex size-7 items-center justify-center rounded-full outline-none ring-offset-2 ring-offset-card focus-visible:ring-2 focus-visible:ring-ring",
                  active && "ring-2 ring-foreground/70",
                )}
              >
                {active ? <Check className="size-3.5" /> : null}
              </button>
            );
          })}
          <label
            htmlFor={colorId}
            title="Custom colour"
            className={cn(
              "relative flex h-7 cursor-pointer items-center gap-1.5 rounded-full border pe-2.5 ps-1 text-xs text-muted-foreground ring-offset-2 ring-offset-card focus-within:ring-2 focus-within:ring-ring",
              !isPreset && "ring-2 ring-foreground/70",
            )}
          >
            <span className="size-5 rounded-full border border-black/10" style={{ backgroundColor: s.accent }} />
            Custom
            <input
              id={colorId}
              type="color"
              value={s.accent}
              onChange={(e) => set({ accent: e.target.value.toLowerCase() })}
              className="absolute inset-0 size-full cursor-pointer opacity-0"
            />
          </label>
        </div>
      </Group>

      <Group title="Typography">
        <div className="space-y-1.5">
          <Label htmlFor={fontId} className="text-xs font-medium text-muted-foreground">
            Font pairing
          </Label>
          <Select value={s.fontPair} onValueChange={(v) => set({ fontPair: v })}>
            <SelectTrigger id={fontId} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {FONT_PAIRS.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.label}
                  <span className="text-muted-foreground"> · {p.note}</span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <SliderRow label="Font size" value={s.fontSize} display={t("{size} pt", { size: numbers.format(s.fontSize) })} {...LIMITS.fontSize} onChange={(v) => set({ fontSize: v })} />
        <SliderRow
          label="Line spacing"
          value={s.lineHeight}
          display={decimal.format(s.lineHeight)}
          {...LIMITS.lineHeight}
          onChange={(v) => set({ lineHeight: Math.round(v * 100) / 100 })}
        />
      </Group>

      <Group title="Layout">
        <div className="space-y-1.5">
          <div className="text-xs font-medium text-muted-foreground">Paper size</div>
          <ToggleGroup
            type="single"
            variant="outline"
            value={s.pageSize}
            aria-label="Paper size"
            className="w-full"
            onValueChange={(v) => v && set({ pageSize: v as PageSize })}
          >
            {(Object.keys(PAGE_SIZES) as PageSize[]).map((k) => (
              <ToggleGroupItem key={k} value={k} className={cn("h-auto min-w-0 flex-1 flex-col gap-0.5 py-1 text-xs whitespace-normal", PRESSED)}>
                {PAGE_SIZES[k].label}
                <span translate="no" className="opacity-70">
                  {k === "a4"
                    ? t("{size} mm", { size: `${numbers.format(210)} × ${numbers.format(297)}` })
                    : t("{size} in", { size: `${numbers.format(8.5)} × ${numbers.format(11)}` })}
                </span>
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
        <SliderRow label="Page margins" value={s.margin} display={t("{size} mm", { size: numbers.format(s.margin) })} {...LIMITS.margin} onChange={(v) => set({ margin: v })} />
        <SliderRow
          label="Section spacing"
          value={s.spacing}
          display={new Intl.NumberFormat(locale(), { style: "percent" }).format(s.spacing)}
          {...LIMITS.spacing}
          onChange={(v) => set({ spacing: Math.round(v * 100) / 100 })}
        />
        <div className="space-y-1.5">
          <Label htmlFor={dateId} className="text-xs font-medium text-muted-foreground">
            Date format
          </Label>
          <Select value={s.dateFormat} onValueChange={(v) => set({ dateFormat: v as DateFormat })}>
            <SelectTrigger id={dateId} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DATE_FORMATS.map((f) => (
                <SelectItem key={f} value={f}>
                  {formatDate("2024-03", f)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </Group>

      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-auto min-h-7 max-w-full whitespace-normal text-muted-foreground"
        onClick={() => set({ ...DEFAULT_SETTINGS, template: s.template, pageSize: s.pageSize, showPhoto: s.showPhoto, photoShape: s.photoShape, dateFormat: s.dateFormat })}
      >
        <RotateCcw /> Reset colours, fonts and spacing
      </Button>
    </div>
  );
}
