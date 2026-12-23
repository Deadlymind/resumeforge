![ResumeForge: a resume under a dimmed light, with the words that a reader catches in the first seven seconds washed in pink](.github/screenshot.jpg)

# ResumeForge

**[resumeforge.deadlymind.com](https://resumeforge.deadlymind.com)**

A resume for the seven seconds it gets. Write on one side, see the finished pages on the other, and play the first look to find out which of your words stick. Everything happens in the browser: there is no server, no account and no upload.

## What it does

**The paper**

- Five designs, eight font pairings and any accent colour, on A4 or US Letter. Changing the design keeps every word.
- The page breaks in the editor are the page breaks of the file. A heading never stands alone at the foot of a page, a job title stays with its first line, the last point of a job is never alone at the top of the next page, and no line is cut through.
- Fit to one or two pages: spacing, margins and type size shrink within good limits, never below 9 pt. If that is not enough, the app says how many pages there would be and changes nothing.
- A click on the paper opens the field that the words come from.

**Before it is sent**

- First look: a spot of light follows the order in which a page is skimmed, at four words a second for seven seconds, and lists what stuck. The rules are written down and the same for everybody.
- Job advert: paste one, and the terms it asks for are marked in the resume, with the ones that are missing beside it. It runs on the device and explains itself.
- Notes stand in the margin next to the line they are about: a weak first word, a point that is too long, points without a figure, missing dates, an email address that looks incomplete.
- What software reads: the text of the PDF in its real order, and what a parser makes of it.

**Files**

- PDF with real text, tags for headings and lists, working links and embedded typefaces. Alphabets that the typefaces do not have are drawn with those of the device, with the text behind them.
- A cover letter in the same design, as a file of its own or in front of the resume.
- Word file with real headings, lists and tab stops, plain text, print, and a JSON backup. It imports its own backups and files in the open [JSON Resume](https://jsonresume.org/) format.

**Many versions**

- Duplicate a resume for another job, note the company and the role, and compare two versions word by word.
- Undo and redo for every resume. Deleted ones can be brought back for a moment.
- Two tabs do not write over each other. When the storage of the browser is full, the app says so and offers a backup.
- 20 languages, light and dark, keyboard shortcuts (press `?`), and it works offline once it has been opened. Somebody who writes an English resume on a page in another language gets English dates and headings with one click.

## Two designs

Two designs of this app live at the same address: the classic one, which visitors see first, and this new one. The button in the header changes between them, and a cookie remembers the choice. The branch `new-design` holds the finished state of the new design, [`main`](https://github.com/Deadlymind/resumeforge/tree/main) the classic one. `.github/workflows/publish.yml` on `main` builds both and publishes them together, and `src/design/` explains how the change works.

Each design keeps its resumes under a name of its own. This one reads those of the classic design (`resumeforge:v1`), copies what is new or was changed there into its own (`resumeforge:v2`) and never writes to the originals. If a resume was changed in both, both versions are kept.

## Privacy

A resume never leaves the device. Resumes, photos, letters and adverts are kept in the storage of this browser, together with the language and the theme. The one cookie there is remembers the design if you change it. The privacy page has a button that deletes everything that is saved, in both designs.

## How it is built

Next.js 16 as a static export, React 19, TypeScript and plain CSS. There is no component library, no PDF library and no Word library.

- **One layout for everything.** `outline.ts` turns a resume into blocks, the browser lays them out once, `paginate.ts` divides them into pages, and the preview, the printer and the PDF all take that result.
- **The PDF** (`src/pdf`). `collect.ts` reads from the page where every letter stands, and `write.ts` puts the same letters at the same places in the file, with the parts of the typefaces that are used, a structure tree and links. Every word is in the file once, in the order of the resume.
- **Typefaces.** `scripts/fonts.mjs` makes them before the site is built: the same outlines once as TrueType for the PDF and once as WOFF2 for the page, so a line is as long on the screen as in the file.
- **The first look** (`look.ts`) is a list of plain rules over the blocks: the name, the headline, the first section, the newest job, and of each point its first words, what is bold and its first figure.
- **The advert** (`advert.ts`) compares stems instead of words, so that "managing budgets" finds "budget management", and knows some 240 skills in 360 spellings.
- **The Word file** (`src/docx`) is written directly: paragraphs with styles, tab stops and links, packed by a small ZIP writer.
- **What is saved** (`stored.ts`, `store.ts`) is checked field by field when it is opened. What cannot be read is put aside as it is and offered as a file.

```
src/
  app/        Pages: home, editor, FAQ, privacy
  home/       The first look, five designs, what software reads, the advert
  editor/     The workspace: form, design, letter, advert, paper, windows
  look/       The clock and the spot of light
  paper/      The pages: designs in CSS, blocks, page breaks
  pdf/        From the page to a PDF file, and the typefaces inside it
  docx/       The Word file
  resume/     The engine, without React: types, notes, look, advert, import,
              comparing, fitting, storage
  parts/      Windows and menus
  shell/      Header, footer, theme
  design/     The change between the two designs
  kit/        Parts shared by all Loadout apps
e2e/          Browser tests. They read the PDFs with pdf.js and the Word file
              as XML, and start from resumes that the classic design has saved
```

## Development

Node.js 22.18 or newer.

```bash
npm ci
npm run dev        # http://localhost:3000
npm run lint
npm run typecheck
npm test           # unit tests of the engine
npm run build      # static site in out/
npm run e2e        # browser tests against out/
```

`/editor/?sample=1` opens the example, `?new=1` an empty resume and `?template=modern` one in that design. Set `NEXT_PUBLIC_SITE_URL` when you build for another address. `out/` can be served by any static host from the root of a domain.

## Limits

- The first look follows rules, not eyes. It tests the order of a page and promises nothing about a reader.
- The check against an advert compares terms and does not understand sentences.
- Arabic, Urdu, Hindi, Bengali, Chinese, Japanese and Korean words are pictures in the PDF, with their text behind them. They are sharp in print, and can be searched and copied.
- The storage of a browser holds about five million letters. A resume takes some thousands of them, and a photo about as much as ten resumes. Resumes with the same photo keep it once.

Typefaces in `public/fonts` are under the SIL Open Font License; their licences lie next to them.
