# ResumeForge

**Live site: [resumeforge.deadlymind.com](https://resumeforge.deadlymind.com)**

A free resume and CV builder that runs entirely in the browser. There is no backend, database, authentication or paid API: resumes are written, laid out, saved and exported on the user's device.

## Two designs

Two designs of this app live at the same address: the classic one, which visitors see first, and the new one. The button in the header changes between them, and a cookie remembers the choice. This branch holds the classic design; the new one is in the branch [`new-design`](https://github.com/Deadlymind/resumeforge/tree/new-design). `.github/workflows/publish.yml` builds both and publishes them together, and `src/design/` explains how the change works.

## Features

- **Editor**: personal details with an optional photo, summary, work experience, education, skills, projects, languages, certifications and any number of custom sections. Add, remove, hide and rename sections and entries, and reorder both by dragging or with the keyboard.
- **Live paginated preview**: real A4 or US Letter pages beside the form, updated as you type. Headings stay with their first entry and bullet points are never split across pages.
- **Five templates**: Classic, Modern (coloured sidebar), Compact, Minimal and Banner. Switching template keeps the content.
- **Design controls**: accent colour (presets or any custom colour), seven font pairings, font size, line height, section spacing, page margins, date format and photo shape.
- **PDF export with real text**: the PDF is drawn as vector text with embedded fonts, so it can be selected, searched and read by applicant tracking systems. Links stay clickable. Page breaks match the preview exactly, and no browser header or footer is added.
- **Other exports**: plain text (`.txt` or clipboard), a JSON backup, and the browser print dialog as a fallback.
- **Autosave and multiple resumes**: everything is saved to `localStorage`. Keep several resumes, and duplicate, rename or delete them.
- **Import**: ResumeForge JSON backups and files in the [JSON Resume](https://jsonresume.org/) format.
- **Sample and blank start**: load a fictional sample resume in one click, or start from an empty page.
- **Writing helpers** (offline, no AI): bullet lists continue when you press Enter, pasted bullets are tidied, dates typed as `3/2021`, `March 2021` or `2021-03` are formatted consistently, and gentle hints flag long bullets and summaries.
- **Pages and SEO**: landing page with live template previews, FAQ (with FAQPage JSON-LD), privacy policy, light and dark mode (the resume preview is always white), Open Graph image, `sitemap.xml`, `robots.txt` and a web manifest.

## Tech stack

Next.js 16 (App Router, static export) · TypeScript · Tailwind CSS v4 · shadcn/ui (Radix) · jsPDF · dnd-kit · Lucide icons · next-themes · Sonner

## Getting started

Requirements: Node.js 20.9 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000. Try http://localhost:3000/editor/?sample=1 to load the sample resume, or http://localhost:3000/editor/?template=modern to start from a template.

### Scripts

| Script              | What it does                                                         |
| ------------------- | -------------------------------------------------------------------- |
| `npm run dev`       | Starts the development server                                        |
| `npm run build`     | Builds the static site into `out/`, then runs the export fix below   |
| `npm start`         | Serves `out/` locally (runs `npx serve`)                             |
| `npm run lint`      | Runs ESLint                                                          |
| `npm run typecheck` | Generates route types and runs `tsc --noEmit`                        |
| `npm run check`     | Runs lint, type check and build together                             |

## Configuration

| Variable               | Purpose                                                                                                   |
| ---------------------- | --------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL` | Your production URL, for example `https://resumeforge.example.com`. Used for canonical URLs, Open Graph, the sitemap and robots.txt. Defaults to `http://localhost:3000`. **Set it at build time.** |

```bash
NEXT_PUBLIC_SITE_URL=https://your-domain.com npm run build
```

On Windows PowerShell:

```powershell
$env:NEXT_PUBLIC_SITE_URL="https://your-domain.com"; npm run build
```

## Deployment

`next.config.ts` sets `output: "export"`, so `npm run build` produces a fully static site in `out/` that any static host can serve. The site uses trailing slashes (`/editor/` maps to `/editor/index.html`), so no rewrites are needed.

`scripts/fix-export.mjs` runs automatically after every build (as the npm `postbuild` script). When the build runs on Windows, Next.js writes the per-route prefetch files into nested folders (`editor/__next.editor/__PAGE__.txt`) instead of the dotted file name the browser requests (`editor/__next.editor.__PAGE__.txt`), which causes 404s and can break client-side navigation. The script renames them. On macOS and Linux it finds nothing to do. If you call `next build` directly instead of `npm run build`, run `node scripts/fix-export.mjs` afterwards.

### Vercel

1. Import the repository in Vercel. The Next.js preset is detected automatically.
2. Add the `NEXT_PUBLIC_SITE_URL` environment variable.
3. Deploy. Vercel serves the static export.

### Netlify

- Build command: `npm run build`
- Publish directory: `out`
- Environment variable: `NEXT_PUBLIC_SITE_URL`

### Cloudflare Pages

- Framework preset: None
- Build command: `npm run build`
- Build output directory: `out`
- Environment variables: `NEXT_PUBLIC_SITE_URL`, and `NODE_VERSION=20` if needed

### GitHub Pages

Deploy the `out/` folder, for example with the `actions/upload-pages-artifact` and `actions/deploy-pages` actions after running `npm ci && npm run build`. Add an empty `out/.nojekyll` file so the `_next` folder is served.

The site expects to be served from the root of a domain (a custom domain or a `username.github.io` repository). To serve it from a project subpath such as `/resumeforge`, add `basePath: "/resumeforge"` to `next.config.ts`, include the subpath in `NEXT_PUBLIC_SITE_URL`, and update the absolute asset paths in `src/app/manifest.ts`, the font URLs in `src/components/resume/resume.css` and `src/lib/resume/defaults.ts`, and the sitemap link in `src/components/site/site-footer.tsx`.

### Any other static host (S3, nginx, Apache, …)

Upload the contents of `out/`. Serve `404.html` for unknown paths. For nginx:

```nginx
location / {
  try_files $uri $uri/ $uri.html =404;
}
error_page 404 /404.html;
```

## Project structure

```
src/
  app/
    (marketing)/          Landing page, FAQ and privacy (shared header and footer)
    editor/               The resume editor
    layout.tsx            Root layout, metadata, theme and toasts
    sitemap.ts, robots.ts, manifest.ts, icon.svg
  components/
    editor/               Workspace: content form, design panel, preview pane, drag and drop
    resume/
      blocks.tsx          Turns a resume into an ordered list of layout blocks per template
      resume-pages.tsx    Measures the blocks and paginates them into fixed-size pages
      templates.ts        Template geometry (columns, margins, sidebars)
      resume.css          Template styles and the resume fonts
    landing/              Live template thumbnails for the landing page
    site/                 Header, footer, logo, theme toggle
    ui/                   shadcn/ui components
  lib/
    resume/
      types.ts            The resume data model
      defaults.ts         Section kinds, templates, font pairings, colours, paper sizes
      store.ts            Local store with debounced autosave to localStorage
      ops.ts              Pure update functions for sections, entries and settings
      text.ts             Date parsing and formatting, bullets, inline bold and italic
      io.ts               JSON import and export, JSON Resume mapping, plain-text export
      sample.ts           The fictional sample resume
      photo.ts            Photo cropping and downscaling
    pdf/export-pdf.ts     Vector PDF export (walks the preview pages and redraws them with jsPDF)
scripts/fix-export.mjs    Post-build fix for prefetch file names in exports built on Windows
public/
  fonts/                  Resume fonts (TTF) and their licences
  og.png                  Open Graph image
```

### How the preview and the PDF stay identical

A template turns the resume into a flat list of blocks (a heading, an entry header, one bullet, …). A hidden copy is laid out at the exact column width and measured, and the blocks are then packed into pages, keeping headings with what follows. The pages you see are real DOM elements at the paper's size, scaled to fit the screen.

The PDF export walks those same page elements: backgrounds and rules become rectangles, the photo becomes an image, and each line of text is drawn at the position the browser laid it out, using the same font files that the preview uses. Because nothing is rasterised, the text in the PDF is real text. To keep that possible, everything visible in a template is a real element with a solid colour (no pseudo-elements, gradients or list markers).

## Fonts

The resume fonts are bundled in `public/fonts/` so that the preview and the PDF use identical files and nothing is requested from a font service: Inter, DM Sans, Source Serif 4, EB Garamond, Lato and Playfair Display. All are licensed under the SIL Open Font License 1.1; the licence texts are in `public/fonts/licenses/`. Inter, DM Sans, Source Serif 4 and EB Garamond are subsetted to Latin, Latin Extended, Greek and Cyrillic to keep them small. Lato and Playfair Display are shipped unmodified.

## Privacy

Nothing a user writes is sent anywhere. The app is static HTML, CSS and JavaScript. Resumes, including the photo, are stored in the browser's `localStorage` under the key `resumeforge:v1`, and exports are generated as local downloads. There are no accounts, analytics or third-party requests, and the only cookie remembers which of the two designs was chosen. Clearing the browser's site data deletes the resumes, so the JSON backup is the way to keep a copy or move to another device.

## Limitations

- Resumes live in one browser on one device. There is no sync; use the JSON backup to move them.
- The bundled fonts cover Latin, Greek and Cyrillic scripts. Characters outside them (for example Chinese, Japanese, Korean, Arabic or Hebrew) show in the preview with a system font but cannot be embedded in the PDF, and the app warns when that happens. Right-to-left layout is not supported.
- The PDF contains real text in reading order but is not a tagged (PDF/UA) document.
- A single block that is taller than a page, such as one extremely long paragraph, is not split and will overflow its page.
- The print dialog fallback depends on the browser: turn off "Headers and footers" there if the browser adds them. The PDF download is not affected.
- `localStorage` is limited to roughly 5 MB per site, so photos are downscaled before they are stored.
