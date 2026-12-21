"use client";

import { t } from "@/i18n";
import { store } from "@/lib/resume/store";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import {
  AlignLeft,
  ArrowDown,
  ArrowUp,
  Award,
  Briefcase,
  ChevronRight,
  Copy,
  Ellipsis,
  Eye,
  EyeOff,
  FolderKanban,
  GraduationCap,
  ImagePlus,
  Languages,
  LayoutList,
  PanelLeft,
  Plus,
  Trash2,
  User,
  Wrench,
  X,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { KIND_META, SECTION_KINDS, newId, newItem, newSection } from "@/lib/resume/defaults";
import { ops, type Update } from "@/lib/resume/ops";
import { fileToPhoto } from "@/lib/resume/photo";
import { formatRange, joinList, splitList } from "@/lib/resume/text";
import type { Item, PhotoShape, Resume, Section, SectionKind } from "@/lib/resume/types";
import { cn } from "@/lib/utils";
import { DateField, SmartTextarea, TextField } from "./fields";
import { SortableList, SortableRow } from "./sortable";
import { TEMPLATE_SPECS } from "../resume/templates";

/** A clearly filled look for the selected option of a toggle group. */
export const PRESSED =
  "data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground data-[state=on]:hover:bg-primary/90";

const KIND_ICONS: Record<SectionKind, LucideIcon> = {
  summary: AlignLeft,
  experience: Briefcase,
  education: GraduationCap,
  skills: Wrench,
  projects: FolderKanban,
  languages: Languages,
  certifications: Award,
  custom: LayoutList,
};

function IconButton({
  label,
  onClick,
  children,
  className,
  pressed,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
  className?: string;
  pressed?: boolean;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={label}
          aria-pressed={pressed}
          onClick={onClick}
          className={cn("text-muted-foreground hover:text-foreground", className)}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

/** A card with a header that opens and closes its body. */
function Panel({
  open,
  onToggle,
  icon: Icon,
  title,
  subtitle,
  lead,
  actions,
  dimmed,
  children,
}: {
  open: boolean;
  onToggle: () => void;
  icon?: LucideIcon;
  title: string;
  subtitle?: string;
  lead?: ReactNode;
  actions?: ReactNode;
  dimmed?: boolean;
  children: ReactNode;
}) {
  const bodyId = useId();
  const ref = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(open);
  // Opening a panel closes the one above it, which can push this one out of view.
  useEffect(() => {
    if (open && !wasOpen.current) ref.current?.scrollIntoView({ block: "nearest" });
    wasOpen.current = open;
  }, [open]);
  return (
    <div ref={ref} className={cn("scroll-my-3 rounded-xl border bg-card", open && "shadow-xs")}>
      <div className="flex items-center gap-1 p-1.5">
        {lead}
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={onToggle}
          className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-1.5 py-1.5 text-start outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ChevronRight className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-90")} />
          {Icon ? <Icon className={cn("size-4 shrink-0", dimmed ? "text-muted-foreground" : "text-brand")} /> : null}
          <span translate="no" className={cn("truncate text-sm font-medium", dimmed && "text-muted-foreground line-through decoration-1")}>
            {title}
          </span>
          {subtitle ? <span className="ms-auto shrink-0 ps-2 text-xs text-muted-foreground">{subtitle}</span> : null}
        </button>
        {actions}
      </div>
      {open ? (
        <div id={bodyId} className="space-y-3 border-t px-3 pt-3 pb-3.5">
          {children}
        </div>
      ) : null}
    </div>
  );
}

// ── Personal details ───────────────────────────────────────────────────────

function PhotoField({ resume, update }: { resume: Resume; update: Update }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { photo } = resume.basics;
  const { showPhoto, photoShape } = resume.settings;

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const data = await fileToPhoto(file);
      update((r) => ops.settings({ showPhoto: true })(ops.basics({ photo: data })(r)));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("That image could not be read."));
    }
  };

  return (
    <div className="flex items-center gap-3 rounded-lg border border-dashed p-2.5">
      <div
        className={cn(
          "flex size-16 shrink-0 items-center justify-center overflow-hidden bg-muted text-muted-foreground",
          photoShape === "circle" ? "rounded-full" : photoShape === "rounded" ? "rounded-xl" : "rounded-none",
        )}
      >
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt="Your photo" className={cn("size-full object-cover", !showPhoto && "opacity-40 grayscale")} />
        ) : (
          <User className="size-6" />
        )}
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => {
              void onFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()}>
            <ImagePlus /> {photo ? "Replace photo" : "Add photo"}
          </Button>
          {photo ? (
            <Button type="button" variant="ghost" size="sm" onClick={() => update(ops.basics({ photo: "" }))}>
              Remove
            </Button>
          ) : (
            <span className="text-xs text-muted-foreground">Optional</span>
          )}
        </div>
        {photo ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <Switch checked={showPhoto} onCheckedChange={(v) => update(ops.settings({ showPhoto: v }))} /> Show on resume
            </label>
            <ToggleGroup
              type="single"
              size="sm"
              variant="outline"
              value={photoShape}
              aria-label="Photo shape"
              onValueChange={(v) => v && update(ops.settings({ photoShape: v as PhotoShape }))}
            >
              {(["circle", "rounded", "square"] as const).map((shape) => (
                <ToggleGroupItem key={shape} value={shape} className={cn("text-xs capitalize", PRESSED)}>
                  {shape}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
        ) : (
          <p className="text-[11px] leading-snug text-muted-foreground">
            Common in much of Europe and Asia. Usually left off in the US, UK and Canada.
          </p>
        )}
      </div>
    </div>
  );
}

function BasicsForm({ resume, update }: { resume: Resume; update: Update }) {
  const b = resume.basics;
  return (
    <>
      <PhotoField resume={resume} update={update} />
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField label="Full name" value={b.name} placeholder="Amelia Hartwell" autoComplete="name" onChange={(v) => update(ops.basics({ name: v }))} />
        <TextField
          label="Professional title"
          value={b.headline}
          placeholder="Senior Product Designer"
          softLimit={70}
          onChange={(v) => update(ops.basics({ headline: v }))}
        />
        <TextField label="Email" type="email" value={b.email} placeholder="you@example.com" autoComplete="email" onChange={(v) => update(ops.basics({ email: v }))} />
        <TextField label="Phone" type="tel" value={b.phone} placeholder="+44 20 7946 0321" autoComplete="tel" onChange={(v) => update(ops.basics({ phone: v }))} />
        <TextField label="Location" value={b.location} placeholder="Bristol, United Kingdom" onChange={(v) => update(ops.basics({ location: v }))} />
        <TextField label="Website" type="url" value={b.website} placeholder="yourname.com" autoComplete="url" onChange={(v) => update(ops.basics({ website: v }))} />
      </div>
      <div className="space-y-2">
        <div className="text-xs font-medium text-muted-foreground">Other links</div>
        {b.links.map((l) => (
          <div key={l.id} className="flex items-center gap-1.5">
            <Input
              aria-label="Link label"
              value={l.label}
              placeholder="LinkedIn"
              className="w-28 shrink-0"
              onChange={(e) => update(ops.patchLink(l.id, { label: e.target.value }))}
            />
            <Input
              aria-label="Link address"
              value={l.url}
              placeholder="linkedin.com/in/you"
              autoComplete="off"
              onChange={(e) => update(ops.patchLink(l.id, { url: e.target.value }))}
            />
            <IconButton label="Remove link" onClick={() => update(ops.removeLink(l.id))}>
              <X />
            </IconButton>
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" onClick={() => update(ops.addLink())}>
          <Plus /> Add link
        </Button>
      </div>
    </>
  );
}

// ── Entries ────────────────────────────────────────────────────────────────

function itemLabel(section: Section, item: Item, resume: Resume): { title: string; detail: string } {
  if (section.kind === "skills") {
    const list = splitList(item.text);
    return { title: item.title.trim() || joinList(list.slice(0, 3)) || t("New skill group"), detail: list.length ? `${list.length}` : "" };
  }
  const noun = KIND_META[section.kind].noun;
  const title = [item.title.trim(), item.subtitle.trim()].filter(Boolean).join(" · ") || t(`New ${noun}`);
  return { title, detail: formatRange(item, resume.settings.dateFormat) };
}

function ItemFields({ section, item, resume, update }: { section: Section; item: Item; resume: Resume; update: Update }) {
  const f = KIND_META[section.kind].fields;
  const set = (patch: Partial<Item>) => update(ops.patchItem(section.id, item.id, patch));
  const fmt = resume.settings.dateFormat;
  const currentId = useId();
  return (
    <>
      {f.title || f.subtitle ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {f.title ? (
            <TextField label={f.title.label} value={item.title} placeholder={f.title.placeholder} onChange={(v) => set({ title: v })} className={f.subtitle ? undefined : "sm:col-span-2"} />
          ) : null}
          {f.subtitle ? (
            <TextField label={f.subtitle.label} value={item.subtitle} placeholder={f.subtitle.placeholder} onChange={(v) => set({ subtitle: v })} />
          ) : null}
        </div>
      ) : null}
      {f.dates === "range" ? (
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-3">
            <DateField label="Start" value={item.start} format={fmt} onChange={(v) => set({ start: v })} />
            <DateField label="End" value={item.end} format={fmt} disabled={item.current} onChange={(v) => set({ end: v })} />
          </div>
          <div className="flex items-center gap-2">
            <Switch id={currentId} checked={item.current} onCheckedChange={(v) => set({ current: v })} />
            <Label htmlFor={currentId} className="text-xs font-normal text-muted-foreground">
              {section.kind === "experience" ? "I currently work here" : "Ongoing"}
            </Label>
          </div>
        </div>
      ) : null}
      {f.location || f.url || f.dates === "single" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {f.dates === "single" ? <DateField label="Date" value={item.end} format={fmt} onChange={(v) => set({ end: v })} /> : null}
          {f.location ? (
            <TextField label={f.location.label} value={item.location} placeholder={f.location.placeholder} onChange={(v) => set({ location: v })} />
          ) : null}
          {f.url ? <TextField label={f.url.label} type="url" value={item.url} placeholder={f.url.placeholder} onChange={(v) => set({ url: v })} /> : null}
        </div>
      ) : null}
      {f.text ? (
        <SmartTextarea
          label={f.text.label}
          value={item.text}
          placeholder={f.text.placeholder}
          rows={f.text.rows}
          bullets={f.text.bullets}
          mode={section.kind === "skills" ? "list" : f.text.bullets ? "bullets" : "summary"}
          onChange={(v) => set({ text: v })}
        />
      ) : null}
    </>
  );
}

function ItemRow({
  section,
  item,
  index,
  resume,
  update,
  open,
  onToggle,
  onOpen,
}: {
  section: Section;
  item: Item;
  index: number;
  resume: Resume;
  update: Update;
  open: boolean;
  onToggle: () => void;
  onOpen: (id: string) => void;
}) {
  const { title, detail } = itemLabel(section, item, resume);
  const last = section.items.length - 1;
  return (
    <SortableRow id={item.id} label={title} className="rounded-lg bg-card">
      {({ handle }) => (
        <div className={cn("rounded-lg border", open ? "border-border bg-muted/30" : "border-border/70")}>
          <div className="flex items-center gap-0.5 p-1">
            {handle}
            <button
              type="button"
              aria-expanded={open}
              onClick={onToggle}
              className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-1.5 py-1.5 text-start outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ChevronRight className={cn("size-3.5 shrink-0 text-muted-foreground transition-transform", open && "rotate-90")} />
              <span translate="no" dir="auto" className={cn("truncate text-[13px]", item.hidden && "text-muted-foreground line-through decoration-1")}>{title}</span>
              {detail ? <span translate="no" className="ms-auto hidden shrink-0 ps-2 text-xs text-muted-foreground sm:inline">{detail}</span> : null}
            </button>
            <IconButton
              label={item.hidden ? "Show on resume" : "Hide from resume"}
              pressed={item.hidden}
              onClick={() => update(ops.patchItem(section.id, item.id, { hidden: !item.hidden }))}
            >
              {item.hidden ? <EyeOff /> : <Eye />}
            </IconButton>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="ghost" size="icon-sm" translate="no" aria-label={t("More actions for {title}", { title })} className="text-muted-foreground">
                  <Ellipsis />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuItem disabled={index === 0} onSelect={() => update(ops.moveItem(section.id, index, index - 1))}>
                  <ArrowUp /> Move up
                </DropdownMenuItem>
                <DropdownMenuItem disabled={index === last} onSelect={() => update(ops.moveItem(section.id, index, index + 1))}>
                  <ArrowDown /> Move down
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => {
                    const copyId = newId();
                    update(ops.duplicateItem(section.id, item.id, copyId));
                    onOpen(copyId);
                  }}
                >
                  <Copy /> Duplicate
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onSelect={() => update(ops.removeItem(section.id, item.id))}>
                  <Trash2 /> Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          {open ? (
            <div className="space-y-3 border-t px-3 pt-3 pb-3.5">
              <ItemFields section={section} item={item} resume={resume} update={update} />
            </div>
          ) : null}
        </div>
      )}
    </SortableRow>
  );
}

// ── Sections ───────────────────────────────────────────────────────────────

function SectionCard({
  section,
  index,
  resume,
  update,
  open,
  onToggle,
  openItem,
  setOpenItem,
  handle,
}: {
  section: Section;
  index: number;
  resume: Resume;
  update: Update;
  open: boolean;
  onToggle: () => void;
  openItem: string | null;
  setOpenItem: (id: string | null) => void;
  handle: ReactNode;
}) {
  const meta = KIND_META[section.kind];
  const title = section.title.trim() || t(meta.label);
  const last = resume.sections.length - 1;
  const hasSideColumn = TEMPLATE_SPECS[resume.settings.template].layout !== "single";
  const visible = section.items.filter((i) => !i.hidden).length;

  const addItem = () => {
    const item = newItem();
    update(ops.addItem(section.id, item));
    setOpenItem(item.id);
  };

  return (
    <Panel
      open={open}
      onToggle={onToggle}
      icon={KIND_ICONS[section.kind]}
      title={title}
      subtitle={meta.single ? undefined : `${visible}`}
      dimmed={section.hidden}
      lead={handle}
      actions={
        <>
          <IconButton
            label={section.hidden ? "Show section on resume" : "Hide section from resume"}
            pressed={section.hidden}
            onClick={() => update(ops.patchSection(section.id, { hidden: !section.hidden }))}
          >
            {section.hidden ? <EyeOff /> : <Eye />}
          </IconButton>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="ghost" size="icon-sm" translate="no" aria-label={t("More actions for {title}", { title })} className="text-muted-foreground">
                <Ellipsis />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuItem disabled={index === 0} onSelect={() => update(ops.moveSection(index, index - 1))}>
                <ArrowUp /> Move up
              </DropdownMenuItem>
              <DropdownMenuItem disabled={index === last} onSelect={() => update(ops.moveSection(index, index + 1))}>
                <ArrowDown /> Move down
              </DropdownMenuItem>
              <DropdownMenuCheckboxItem
                checked={section.sidebar}
                onCheckedChange={(v) => update(ops.patchSection(section.id, { sidebar: Boolean(v) }))}
              >
                <PanelLeft /> Place in side column
              </DropdownMenuCheckboxItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                onSelect={() => {
                  // Restore the original seed, not the translated view.
                  const removed = store.get().resumes.find((r) => r.id === resume.id)?.sections.find((s) => s.id === section.id);
                  if (!removed) return;
                  const at = index;
                  update(ops.removeSection(section.id));
                  toast(<span translate="no">{t("Removed “{title}”", { title })}</span>, {
                    action: {
                      label: t("Undo"),
                      onClick: () =>
                        update((r) => {
                          if (r.sections.some((s) => s.id === removed.id)) return r;
                          const sections = [...r.sections];
                          sections.splice(Math.min(at, sections.length), 0, removed);
                          return { ...r, sections };
                        }),
                    },
                  });
                }}
              >
                <Trash2 /> Delete section
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
        <TextField
          label="Section heading"
          value={section.title}
          placeholder={meta.label}
          onChange={(v) => update(ops.patchSection(section.id, { title: v }))}
        />
        <label className="flex h-8 items-center gap-2 text-xs text-muted-foreground">
          <Switch checked={section.sidebar} onCheckedChange={(v) => update(ops.patchSection(section.id, { sidebar: v }))} />
          Side column
        </label>
      </div>
      {section.sidebar && !hasSideColumn ? (
        <p className="text-[11px] leading-snug text-muted-foreground">
          This template has one column, so the section stays in the main flow. The side column is used by Modern and Banner.
        </p>
      ) : null}

      {meta.single ? (
        section.items.slice(0, 1).map((item) => <ItemFields key={item.id} section={section} item={item} resume={resume} update={update} />)
      ) : (
        <>
          {section.items.length === 0 ? <p className="text-xs text-muted-foreground">{meta.description}</p> : null}
          <div className="space-y-1.5">
            <SortableList ids={section.items.map((i) => i.id)} onMove={(from, to) => update(ops.moveItem(section.id, from, to))}>
              {section.items.map((item, i) => (
                <ItemRow
                  key={item.id}
                  section={section}
                  item={item}
                  index={i}
                  resume={resume}
                  update={update}
                  open={openItem === item.id}
                  onToggle={() => setOpenItem(openItem === item.id ? null : item.id)}
                  onOpen={setOpenItem}
                />
              ))}
            </SortableList>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={addItem}>
            <Plus /> <span translate="no">{t(`Add ${meta.noun}`)}</span>
          </Button>
        </>
      )}
    </Panel>
  );
}

export function ContentPanel({ resume, update }: { resume: Resume; update: Update }) {
  const [openSection, setOpenSection] = useState<string | null>("basics");
  const [openItems, setOpenItems] = useState<Record<string, string | null>>({});
  const b = resume.basics;

  const addSection = (kind: SectionKind) => {
    const section = newSection(kind, KIND_META[kind].single ? {} : { items: [newItem()] });
    update(ops.addSection(kind, section));
    setOpenSection(section.id);
    setOpenItems((prev) => ({ ...prev, [section.id]: section.items[0]?.id ?? null }));
  };
  const isOpen = (id: string) => openSection === id;
  const toggle = (id: string) => setOpenSection(isOpen(id) ? null : id);

  return (
    <div className="space-y-2.5">
      <Panel
        open={openSection === "basics"}
        onToggle={() => toggle("basics")}
        icon={User}
        title={t("Personal details")}
        subtitle={b.name.trim() ? undefined : "Start here"}
        lead={<span className="w-7 shrink-0" aria-hidden="true" />}
      >
        <BasicsForm resume={resume} update={update} />
      </Panel>

      <SortableList ids={resume.sections.map((s) => s.id)} onMove={(from, to) => update(ops.moveSection(from, to))}>
        {resume.sections.map((section, i) => (
          <SortableRow key={section.id} id={section.id} label={section.title.trim() || t(KIND_META[section.kind].label)} className="rounded-xl">
            {({ handle }) => (
              <SectionCard
                section={section}
                index={i}
                resume={resume}
                update={update}
                open={isOpen(section.id)}
                onToggle={() => toggle(section.id)}
                openItem={openItems[section.id] ?? null}
                setOpenItem={(id) => setOpenItems((prev) => ({ ...prev, [section.id]: id }))}
                handle={handle}
              />
            )}
          </SortableRow>
        ))}
      </SortableList>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="outline" className="w-full border-dashed">
            <Plus /> Add section
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="center" className="w-72">
          <DropdownMenuLabel>Add a section</DropdownMenuLabel>
          {SECTION_KINDS.map((kind) => {
            const Icon = KIND_ICONS[kind];
            return (
              <DropdownMenuItem key={kind} onSelect={() => addSection(kind)} className="items-start">
                <Icon className="mt-0.5" />
                <div>
                  <div>{KIND_META[kind].label}</div>
                  <div className="text-xs text-muted-foreground">{KIND_META[kind].description}</div>
                </div>
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
