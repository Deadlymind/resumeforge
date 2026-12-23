"use client";

import { locale, plural, t } from "@/i18n";
import { useLocale } from "@/use-locale";
import { documentName, presentResume } from "@/lib/resume/presentation";
import { LanguageMenu } from "../../app/language";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Check,
  ChevronsUpDown,
  CircleAlert,
  ClipboardCopy,
  Copy,
  Download,
  Eye,
  FileJson,
  FilePlus2,
  FileText,
  FileUp,
  LoaderCircle,
  PenLine,
  Printer,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LogoMark } from "@/components/site/logo";
import { ThemeToggle } from "@/components/site/theme-toggle";
import { exportPdf } from "@/lib/pdf/export-pdf";
import { blankResume, PAGE_SIZES, TEMPLATES } from "@/lib/resume/defaults";
import { downloadBlob, exportResumeJson, fileSlug, importResumes, toPlainText } from "@/lib/resume/io";
import type { Update } from "@/lib/resume/ops";
import { sampleResume } from "@/lib/resume/sample";
import { flush, store, useSaveStatus, useStore } from "@/lib/resume/store";
import type { Resume } from "@/lib/resume/types";
import { cn } from "@/lib/utils";
import { ContentPanel } from "./content-panel";
import { DesignPanel } from "./design-panel";
import { PreviewPane } from "./preview-pane";

const MAX_IMPORT_BYTES = 8 * 1024 * 1024;

function SaveBadge() {
  const status = useSaveStatus();
  if (status === "error") {
    return (
      <span className="flex items-center gap-1 text-xs text-destructive" role="status">
        <CircleAlert className="size-3.5" /> <span className="hidden lg:inline">Not saved: browser storage is full</span>
      </span>
    );
  }
  return (
    <span className="flex items-center gap-1 text-xs text-muted-foreground" role="status">
      {status === "saving" ? <LoaderCircle className="size-3.5 animate-spin" /> : <Check className="size-3.5 text-brand" />}
      <span className="hidden lg:inline">{status === "saving" ? "Saving…" : "Saved on this device"}</span>
    </span>
  );
}

function useImport() {
  const inputRef = useRef<HTMLInputElement>(null);
  const onFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      if (file.size > MAX_IMPORT_BYTES) throw new Error(t("That file is larger than 8 MB."));
      const resumes = importResumes(await file.text());
      resumes.forEach((r) => store.add(r));
      toast.success(<span translate="no">{resumes.length === 1
        ? t("Imported “{name}”", { name: documentName(resumes[0]) })
        : plural(resumes.length, "Imported {count} resume", "Imported {count} resumes")}</span>);
    } catch (err) {
      toast.error(err instanceof Error && !(err instanceof DOMException) ? err.message : t("That file could not be imported."));
    }
  };
  const input = (
    <input
      ref={inputRef}
      type="file"
      accept="application/json,.json"
      className="sr-only"
      tabIndex={-1}
      aria-hidden="true"
      data-testid="import-input"
      onChange={(e) => {
        void onFile(e.target.files?.[0]);
        e.target.value = "";
      }}
    />
  );
  return { input, open: () => inputRef.current?.click() };
}

function Welcome() {
  const importer = useImport();
  return (
    <div className="flex flex-1 flex-col">
      <header className="flex h-14 items-center gap-3 border-b px-4">
        <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <LogoMark />
          <span className="text-[15px]">
            Resume<span className="text-brand">Forge</span>
          </span>
        </Link>
        <div className="ms-auto flex items-center">
          <LanguageMenu />
          <ThemeToggle />
        </div>
      </header>
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-2xl">
          <p className="text-sm font-medium text-brand">New resume</p>
          <h1 className="mt-2 font-display text-4xl font-medium tracking-tight">How would you like to start?</h1>
          <p className="mt-3 text-muted-foreground">
            Everything you type is saved in this browser only. There is no account and nothing is uploaded.
          </p>
          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => store.add(sampleResume())}
              className="group rounded-2xl border bg-card p-5 text-start outline-none transition-colors hover:border-brand focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Sparkles className="size-5 text-brand" />
              <div className="mt-3 font-medium">Load the sample resume</div>
              <p className="mt-1 text-sm text-muted-foreground">A filled-in example for a fictional designer. Replace the text with your own.</p>
            </button>
            <button
              type="button"
              onClick={() => store.add(blankResume("My resume"))}
              className="group rounded-2xl border bg-card p-5 text-start outline-none transition-colors hover:border-brand focus-visible:ring-2 focus-visible:ring-ring"
            >
              <FilePlus2 className="size-5 text-brand" />
              <div className="mt-3 font-medium">Start blank</div>
              <p className="mt-1 text-sm text-muted-foreground">An empty resume with the usual sections ready to fill in.</p>
            </button>
          </div>
          {importer.input}
          <Button type="button" variant="ghost" className="mt-4 h-auto min-h-8 max-w-full py-1.5 text-start whitespace-normal text-muted-foreground" onClick={importer.open}>
            <FileUp /> Import a ResumeForge or JSON Resume file
          </Button>
        </div>
      </main>
    </div>
  );
}

function RenameDialog({ resume, open, onOpenChange }: { resume: Resume; open: boolean; onOpenChange: (open: boolean) => void }) {
  const [name, setName] = useState<string | null>(null);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <form
          className="contents"
          onSubmit={(e) => {
            e.preventDefault();
            if (name !== null) store.rename(resume.id, name);
            onOpenChange(false);
          }}
        >
          <DialogHeader>
            <DialogTitle>Rename resume</DialogTitle>
            <DialogDescription>This name is only used in your resume list. It is not printed.</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="rename-input">Name</Label>
            <Input id="rename-input" value={name ?? resume.name} maxLength={120} autoFocus onChange={(e) => setName(e.target.value)} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit">Save</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Workspace({ resume: draft, resumes }: { resume: Resume; resumes: Resume[] }) {
  const lang = useLocale();
  const resume = useMemo(() => presentResume(draft), [draft, lang]);
  const pagesRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<"edit" | "preview">("edit");
  const [busy, setBusy] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const importer = useImport();
  const resumeId = resume.id;
  const update: Update = useCallback((recipe) => store.update(resumeId, recipe), [resumeId]);

  const size = PAGE_SIZES[resume.settings.pageSize];
  const slug = `${fileSlug(resume)}-${t("resume")}`;

  // Tell the print dialog the paper size and remove the browser's own margins,
  // which is where it would otherwise print the URL and date.
  useEffect(() => {
    const style = document.createElement("style");
    style.textContent = `@page { size: ${size.width}pt ${size.height}pt; margin: 0; }`;
    document.head.appendChild(style);
    return () => style.remove();
  }, [size.width, size.height]);

  const downloadPdf = async () => {
    const pages = Array.from(pagesRef.current?.querySelectorAll<HTMLElement>("[data-rf-page]") ?? []);
    setBusy(true);
    try {
      const person = resume.basics.name.trim();
      const result = await exportPdf(pages, {
        width: size.width,
        height: size.height,
        title: person ? t("{name} — Resume", { name: person }) : resume.name,
        language: locale(),
        author: person,
        subject: resume.basics.headline.trim(),
      });
      downloadBlob(result.blob, `${slug}.pdf`);
      if (result.missing.length) {
        toast.warning(t("Some characters are not in the selected font"), {
          description: t("Some text was rendered as an image ({characters}). For selectable text, use Print and choose “Save as PDF”.", { characters: result.missing.slice(0, 12).join(" ") }),
          duration: 12000,
        });
      } else {
        toast.success(plural(result.pages, "PDF downloaded ({count} page)", "PDF downloaded ({count} pages)"));
      }
    } catch (err) {
      toast.error(err instanceof Error && !(err instanceof DOMException) ? err.message : t("The PDF could not be created."));
    } finally {
      setBusy(false);
    }
  };

  const downloadText = () => {
    downloadBlob(new Blob([toPlainText(resume)], { type: "text/plain;charset=utf-8" }), `${slug}.txt`);
    toast.success(t("Plain text downloaded"));
  };

  const copyText = async () => {
    try {
      await navigator.clipboard.writeText(toPlainText(resume));
      toast.success(t("Plain text copied to the clipboard"));
    } catch {
      toast.error(t("Your browser blocked clipboard access. Download the text file instead."));
    }
  };

  const downloadJson = () => {
    flush();
    downloadBlob(new Blob([exportResumeJson(resume)], { type: "application/json" }), `${slug}.json`);
    toast.success(t("JSON file downloaded"), { description: t("Keep it as a backup, or import it on another device.") });
  };

  return (
    <div className="flex h-dvh flex-col overflow-hidden" data-print-flat>
      <header className="flex h-14 shrink-0 items-center gap-1 border-b bg-background px-2.5 sm:gap-3 sm:px-4" data-print-hide>
        <Link href="/" className="flex shrink-0 items-center gap-2 font-semibold tracking-tight" aria-label="ResumeForge home">
          <LogoMark />
          <span className="hidden text-[15px] xl:inline">
            Resume<span className="text-brand">Forge</span>
          </span>
        </Link>
        <div className="hidden h-5 w-px bg-border sm:block" />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="min-w-0 max-w-[36vw] shrink justify-start gap-1.5 px-2 sm:max-w-xs" translate="no" aria-label={t("Resume: {name}. Open resume menu", { name: resume.name })}>
              <FileText className="text-muted-foreground" />
              <span translate="no" className="truncate">{resume.name}</span>
              <ChevronsUpDown className="size-3.5 text-muted-foreground" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-72">
            <DropdownMenuLabel>Your resumes</DropdownMenuLabel>
            <DropdownMenuRadioGroup value={resume.id} onValueChange={(id) => store.setActive(id)}>
              {resumes.map((r) => (
                <DropdownMenuRadioItem key={r.id} value={r.id}>
                  <span translate="no" dir="auto" className="truncate">{documentName(r)}</span>
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => store.add(blankResume(`Resume ${resumes.length + 1}`))}>
              <FilePlus2 /> New blank resume
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => store.add(sampleResume())}>
              <Sparkles /> New from sample
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => store.duplicate(resume.id)}>
              <Copy /> Duplicate this resume
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setRenaming(true)}>
              <PenLine /> Rename…
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={importer.open}>
              <FileUp /> Import JSON…
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={downloadJson}>
              <FileJson /> Export as JSON
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(true)}>
              <Trash2 /> Delete this resume…
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        {importer.input}

        {/* On a phone the name of the resume needs the room. The button for the design is on the other pages. */}
        <div className="ms-auto flex shrink-0 items-center gap-1 sm:gap-2.5 max-[429px]:[&_.ld-design]:hidden!">
          <SaveBadge />
          <LanguageMenu />
          <ThemeToggle />
          <div className="flex">
            <Button size="lg" className="rounded-e-none bg-brand text-brand-foreground hover:bg-brand/90" onClick={downloadPdf} disabled={busy}>
              {busy ? <LoaderCircle className="animate-spin" /> : <Download />}
              <span className="hidden sm:inline">Download PDF</span>
              <span className="sm:hidden">PDF</span>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  size="icon-lg"
                  aria-label="More export options"
                  className="rounded-s-none border-s border-s-brand-foreground/25 bg-brand text-brand-foreground hover:bg-brand/90"
                >
                  <ChevronsUpDown className="size-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuLabel>Export</DropdownMenuLabel>
                <DropdownMenuItem onSelect={downloadPdf}>
                  <Download /> Download as PDF
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={downloadText}>
                  <FileText /> Plain text (.txt)
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={copyText}>
                  <ClipboardCopy /> Copy as plain text
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={downloadJson}>
                  <FileJson /> JSON backup
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => setTimeout(() => window.print(), 80)}>
                  <Printer /> Print…
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      <div className="relative flex min-h-0 flex-1" data-print-flat>
        <aside
          className={cn(
            "flex min-h-0 w-full shrink-0 flex-col border-e bg-muted/30 lg:w-[460px] xl:w-[500px]",
            view === "preview" && "max-lg:hidden",
          )}
          aria-label="Resume editor"
          data-print-hide
        >
          <Tabs defaultValue="content" className="flex min-h-0 flex-1 flex-col gap-0">
            <div className="shrink-0 border-b bg-background/70 px-3 py-1.5">
              <TabsList className="w-full">
                <TabsTrigger value="content" className="flex-1">
                  <PenLine /> Content
                </TabsTrigger>
                <TabsTrigger value="design" className="flex-1">
                  <SlidersHorizontal /> Design
                </TabsTrigger>
              </TabsList>
            </div>
            <TabsContent value="content" className="min-h-0 flex-1 overflow-y-auto p-3 pb-24 lg:pb-6">
              <ContentPanel key={resume.id} resume={resume} update={update} />
            </TabsContent>
            <TabsContent value="design" className="min-h-0 flex-1 overflow-y-auto p-3 pb-24 lg:pb-6">
              <DesignPanel resume={resume} update={update} />
            </TabsContent>
          </Tabs>
        </aside>

        {/* On small screens the preview stays laid out while hidden, so export still works from the Edit tab. */}
        <section
          className={cn(
            "min-w-0 flex-1 bg-canvas max-lg:absolute max-lg:inset-0",
            view === "edit" && "max-lg:pointer-events-none max-lg:invisible max-lg:-z-10",
          )}
          aria-label="Resume preview"
          data-print-flat
        >
          <PreviewPane resume={resume} pagesRef={pagesRef} />
        </section>
      </div>

      <nav
        className="absolute inset-x-0 bottom-3 z-30 mx-auto flex w-fit gap-1 rounded-full border bg-background/95 p-1 shadow-lg backdrop-blur lg:hidden"
        aria-label="Switch between editing and preview"
        data-print-hide
      >
        {(
          [
            ["edit", "Edit", PenLine],
            ["preview", "Preview", Eye],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            aria-pressed={view === key}
            onClick={() => setView(key)}
            className={cn(
              "flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring",
              view === key ? "bg-primary text-primary-foreground" : "text-muted-foreground",
            )}
          >
            <Icon className="size-4" /> {label}
          </button>
        ))}
      </nav>

      {renaming ? <RenameDialog resume={resume} open onOpenChange={setRenaming} /> : null}
      <AlertDialog open={deleting} onOpenChange={setDeleting}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle translate="no">{t("Delete “{name}”?", { name: resume.name })}</AlertDialogTitle>
            <AlertDialogDescription>
              This removes the resume from this browser. It cannot be undone, so export it as JSON first if you might want it back.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                store.remove(resume.id);
                toast.success(t("Resume deleted"));
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export function Editor() {
  const state = useStore();
  const params = useSearchParams();
  const router = useRouter();
  const handled = useRef(false);
  const ready = state !== null;

  // Links such as /editor/?sample=1 or /editor/?template=modern act once, then the URL is cleaned.
  useEffect(() => {
    if (!ready || handled.current) return;
    const wantsSample = params.has("sample");
    const wantsBlank = params.has("new");
    const wanted = params.get("template");
    const template = TEMPLATES.find((t) => t.id === wanted)?.id;
    if (!wantsSample && !wantsBlank && !template) return;
    handled.current = true;
    const current = store.get();
    const active = current.resumes.find((r) => r.id === current.activeId);
    if (!wantsSample && !wantsBlank && template && active) {
      store.update(active.id, (r) => ({ ...r, settings: { ...r.settings, template } }));
    } else {
      const fresh = wantsBlank ? blankResume("My resume") : sampleResume();
      store.add(template ? { ...fresh, settings: { ...fresh.settings, template } } : fresh);
    }
    const language = params.get("lang");
    router.replace(language ? "/editor/?lang=" + encodeURIComponent(language) : "/editor/");
  }, [ready, params, router]);

  if (!state) {
    return (
      <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground" role="status">
        <LoaderCircle className="me-2 size-4 animate-spin" /> Loading your resumes…
      </div>
    );
  }

  const resume = state.resumes.find((r) => r.id === state.activeId) ?? state.resumes[0];
  if (!resume) return <Welcome />;
  return <Workspace key={resume.id} resume={resume} resumes={state.resumes} />;
}
