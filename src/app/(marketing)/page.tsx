import Link from "next/link";
import {
  ArrowRight,
  FileJson,
  FileText,
  Files,
  LayoutTemplate,
  ListChecks,
  LockKeyhole,
  MousePointerClick,
  Palette,
  Rows3,
  ScanText,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { ResumeThumb } from "@/components/landing/resume-thumb";
import { faqs } from "@/lib/faq";
import { TEMPLATES } from "@/lib/resume/defaults";
import type { Settings, TemplateId } from "@/lib/resume/types";
import { siteConfig } from "@/lib/site";

const HERO: Partial<Settings> = { template: "modern", accent: "#1e3a5f", fontPair: "inter" };

const SHOWCASE: Record<TemplateId, Partial<Settings>> = {
  classic: { template: "classic", accent: "#1e3a5f", fontPair: "source-serif" },
  modern: { template: "modern", accent: "#0f766e", fontPair: "inter" },
  compact: { template: "compact", accent: "#c2410c", fontPair: "inter", fontSize: 9.5 },
  minimal: { template: "minimal", accent: "#1f2937", fontPair: "dm-sans" },
  banner: { template: "banner", accent: "#7c3a8a", fontPair: "editorial" },
};

const features: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: ScanText,
    title: "Searchable PDF text",
    body: "Recruiters can search text in supported fonts. If a line has to be saved as an image, the editor lets you know.",
  },
  {
    icon: Rows3,
    title: "True page preview",
    body: "The preview is paginated at A4 or US Letter as you type. Headings never strand at the bottom of a page and bullets never split.",
  },
  {
    icon: LayoutTemplate,
    title: "Five templates",
    body: "Classic, Modern, Compact, Minimal and Banner. Switch at any time without retyping anything.",
  },
  {
    icon: Palette,
    title: "Make it yours",
    body: "Accent colour, seven font pairings, font size, line spacing, section spacing and page margins.",
  },
  {
    icon: MousePointerClick,
    title: "Drag to reorder",
    body: "Move sections and the entries inside them by dragging or with the keyboard. Hide anything without deleting it.",
  },
  {
    icon: ListChecks,
    title: "Writing help, no AI",
    body: "Length hints, flexible date entry, bullet lists that continue as you type, and pasted bullets cleaned up automatically.",
  },
  {
    icon: Files,
    title: "Several resumes",
    body: "Keep one per job you apply for. Duplicate, rename and delete from a single menu. Everything autosaves.",
  },
  {
    icon: FileJson,
    title: "Yours to take away",
    body: "Export and import JSON for backups or to move between devices. JSON Resume files import too.",
  },
  {
    icon: FileText,
    title: "Plain-text export",
    body: "A tidy text version for the application forms that make you paste your resume into a box.",
  },
];

const steps = [
  { title: "Fill in your details", body: "Start from the sample or from blank. Add the sections you need and drop the ones you do not." },
  { title: "Choose how it looks", body: "Pick a template, a colour and a font pairing. Watch the pages update as you go." },
  { title: "Download the PDF", body: "One click. No print dialog, no browser headers, no watermark, no sign-up wall." },
];

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: siteConfig.name,
  description: siteConfig.description,
  url: siteConfig.url,
  applicationCategory: "BusinessApplication",
  operatingSystem: "Any",
  browserRequirements: "Requires a modern web browser with JavaScript enabled",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
};

export default function HomePage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-border/60">
        <div className="bg-ruled absolute inset-0 [mask-image:linear-gradient(to_bottom,black,transparent_85%)]" aria-hidden="true" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pt-16 pb-0 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:gap-10 lg:pt-24">
          <div className="pb-4 lg:pb-24">
            <p className="inline-flex items-center gap-2 rounded-full border bg-background/80 px-3 py-1 text-xs font-medium text-muted-foreground">
              <LockKeyhole className="size-3.5 text-brand" /> Free · No sign-up · Nothing leaves your browser
            </p>
            <h1 className="mt-6 font-display text-[2.75rem] leading-[1.04] font-medium tracking-tight text-balance sm:text-6xl">
              Forge a resume that <em className="text-brand">gets read.</em>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">
              Preview each page as you write, then download a polished PDF. No account, watermark or upload required.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button asChild size="lg" className="h-11 bg-brand px-5 text-[15px] text-brand-foreground hover:bg-brand/90">
                <Link href="/editor/">
                  Build my resume <ArrowRight className="rtl:rotate-180" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-11 px-5 text-[15px]">
                <Link href="/editor/?sample=1">
                  <Sparkles /> Try it with a sample
                </Link>
              </Button>
            </div>
            <dl className="mt-10 grid max-w-lg grid-cols-3 gap-3 text-sm [overflow-wrap:anywhere] sm:gap-6">
              {[
                ["5", "templates"],
                ["A4 + Letter", "paper sizes"],
                ["0", "accounts needed"],
              ].map(([value, label]) => (
                <div key={label}>
                  <dt className="sr-only">{label}</dt>
                  <dd className="font-display text-2xl font-medium tracking-tight">{value}</dd>
                  <dd className="text-muted-foreground">{label}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="relative mx-auto w-full max-w-md lg:max-w-none">
            <div className="absolute -inset-x-6 top-10 bottom-0 rounded-t-[2rem] bg-brand-soft" aria-hidden="true" />
            <div className="relative mx-auto w-[86%] translate-y-2 overflow-hidden rounded-t-md shadow-[0_24px_60px_-20px_rgb(0_0_0/0.45)] ring-1 ring-black/10">
              <ResumeThumb settings={HERO} className="[clip-path:inset(0_0_18%_0)] -mb-[25%]" />
            </div>
          </div>
        </div>
      </section>

      {/* Templates */}
      <section id="templates" className="scroll-mt-16 border-b border-border/60 bg-muted/30">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <p className="text-sm font-medium text-brand">Templates</p>
          <h2 className="mt-2 max-w-2xl font-display text-3xl font-medium tracking-tight sm:text-4xl">Five layouts, one set of details</h2>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            These previews are drawn by the same engine as the editor, using the sample resume. Change template whenever you like: your content
            stays put.
          </p>
          <div className="mt-10 grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-5">
            {TEMPLATES.map((t) => (
              <Link
                key={t.id}
                href={`/editor/?template=${t.id}`}
                className="group rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background"
              >
                <div className="overflow-hidden rounded-md shadow-sm ring-1 ring-black/10 transition-all group-hover:-translate-y-1 group-hover:shadow-xl">
                  <ResumeThumb settings={SHOWCASE[t.id]} />
                </div>
                <div className="mt-3 flex items-center justify-between text-sm font-medium">
                  {t.name}
                  <ArrowRight className="rtl:rotate-180 size-4 text-muted-foreground transition-transform ltr:group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5 group-hover:text-brand" />
                </div>
                <p className="mt-0.5 text-sm text-muted-foreground">{t.blurb}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="scroll-mt-16">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <p className="text-sm font-medium text-brand">Features</p>
          <h2 className="mt-2 max-w-2xl font-display text-3xl font-medium tracking-tight sm:text-4xl">
            Everything a resume needs, and nothing that gets in the way
          </h2>
          <div className="mt-10 grid gap-px overflow-hidden rounded-2xl border bg-border sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <div key={f.title} className="bg-card p-6">
                <f.icon className="size-5 text-brand" />
                <h3 className="mt-4 font-medium">{f.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{f.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works + privacy */}
      <section className="border-y border-border/60 bg-muted/30">
        <div className="mx-auto grid max-w-6xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <p className="text-sm font-medium text-brand">How it works</p>
            <h2 className="mt-2 font-display text-3xl font-medium tracking-tight sm:text-4xl">From blank page to PDF in three steps</h2>
            <ol className="mt-8 space-y-6">
              {steps.map((s, i) => (
                <li key={s.title} className="flex gap-4">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand font-display text-lg font-medium text-brand-foreground">
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="font-medium">{s.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{s.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <div className="self-start rounded-2xl border bg-card p-7">
            <LockKeyhole className="size-6 text-brand" />
            <h2 className="mt-4 font-display text-2xl font-medium tracking-tight">Private by construction</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Your resume contains your contact details and work history. ResumeForge saves it in your browser and creates the PDF on your device without sending your details to a server.
            </p>
            <ul className="mt-5 space-y-2 text-sm">
              {["No account or email address", "No analytics, cookies or trackers", "No upload, ever"].map((line) => (
                <li key={line} className="flex items-center gap-2">
                  <span className="size-1.5 rounded-full bg-brand" /> {line}
                </li>
              ))}
            </ul>
            <Button asChild variant="link" className="mt-4 h-auto p-0">
              <Link href="/privacy/">
                Read the privacy page <ArrowRight className="rtl:rotate-180" />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section>
        <div className="mx-auto max-w-3xl px-4 py-20 sm:px-6">
          <p className="text-sm font-medium text-brand">FAQ</p>
          <h2 className="mt-2 font-display text-3xl font-medium tracking-tight sm:text-4xl">Common questions</h2>
          <Accordion type="single" collapsible className="mt-8 rounded-2xl border bg-card px-5">
            {faqs.slice(0, 5).map((f, i) => (
              <AccordionItem key={f.q} value={`item-${i}`}>
                <AccordionTrigger className="text-base">{f.q}</AccordionTrigger>
                <AccordionContent className="text-[15px] leading-relaxed text-muted-foreground">{f.a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
          <Button asChild variant="link" className="mt-4 h-auto p-0">
            <Link href="/faq/">
              All questions <ArrowRight className="rtl:rotate-180" />
            </Link>
          </Button>
        </div>
      </section>

      {/* CTA */}
      <section className="px-4 pb-20 sm:px-6">
        <div className="mx-auto max-w-6xl overflow-hidden rounded-3xl bg-primary px-6 py-14 text-center text-primary-foreground sm:px-12">
          <h2 className="mx-auto max-w-2xl font-display text-3xl font-medium tracking-tight text-balance sm:text-4xl">
            Your next application could go out today
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-primary-foreground/75">It takes a few minutes, costs nothing and asks for nothing.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button asChild size="lg" className="h-11 bg-brand px-5 text-[15px] text-brand-foreground hover:bg-brand/90">
              <Link href="/editor/">
                Build my resume <ArrowRight className="rtl:rotate-180" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-11 border-primary-foreground/25 bg-transparent px-5 text-[15px] text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground">
              <Link href="/editor/?new=1">Start from blank</Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
