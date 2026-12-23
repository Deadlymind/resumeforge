// The resume as a Word file: one column with real styles, so that somebody else can go on writing in it.
// It starts from the same list of blocks as the paper and the PDF. Word lays it out with fonts that are
// on nearly every computer, so its pages may break elsewhere.
import { paletteFor } from "@/resume/color";
import { PAGE_SIZES } from "@/resume/defaults";
import { facesFor, type FontFamily } from "@/resume/fonts";
import { type Block, blocksOf, letterOutline, outlineOf, type Part } from "@/resume/outline";
import type { Resume } from "@/resume/types";
import { voiceOf } from "@/resume/voice";
import { type Entry, zip } from "./zip";

interface About {
  title: string;
  subject: string;
  language: string;
}

/** Text for an XML file. Some characters that can be pasted into a form may not stand in one. */
const xml = (text: string) =>
  text
    .replace(/\s/g, " ")
    .replace(/[\p{Cc}\ufffe\uffff]/gu, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PACKAGE = "http://schemas.openxmlformats.org/package/2006";
const DRAWING = "http://schemas.openxmlformats.org/drawingml/2006";
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

/** A twentieth of a point, the unit of nearly every length in Word. */
const twips = (points: number) => Math.round(points * 20);
/** Drawings are measured in these: 12700 to the point. */
const emu = (points: number) => Math.round(points * 12_700);

/** Typefaces that Word has everywhere. `size` makes them look as large as ours, `line` is the height they ask for themselves. */
const SERIF = { name: "Georgia", size: 0.95, line: 1.136 };
const SANS = { name: "Calibri", size: 1.05, line: 1.221 };
const usual = (family: FontFamily) => (family.fallback === "serif" ? SERIF : SANS);

/** For letters that neither of the two has. */
const OTHER: Readonly<Record<string, string>> = { ja: "Yu Gothic", ko: "Malgun Gothic", zh: "Microsoft YaHei", ar: "Arial", ur: "Arial", hi: "Nirmala UI", bn: "Nirmala UI" };
const EAST = /[\u3000-\u30ff\u3400-\u9fff\uac00-\ud7af]/;
const RTL = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff]/;

/** "de" as "de-DE": Word wants to know the country as well. */
function tagOf(language: string): string {
  try {
    const { region } = new Intl.Locale(language).maximize();
    return region ? `${language}-${region}` : language;
  } catch {
    return "en-US";
  }
}

/** Links and the photo are listed in a file of their own. */
class Relations {
  readonly list: string[] = [];
  add(type: string, target: string, external = false): string {
    const id = `rId${this.list.length + 1}`;
    this.list.push(`<Relationship Id="${id}" Type="${R}/${type}" Target="${xml(target)}"${external ? ' TargetMode="External"' : ""}/>`);
    return id;
  }
}

interface RunLook {
  bold?: boolean;
  italic?: boolean;
  /** The name of a character style. */
  style?: string;
}

function run(text: string, { bold, italic, style }: RunLook = {}): string {
  if (!text) return "";
  const look = [
    style && `<w:rStyle w:val="${style}"/>`,
    // Which of the four fonts of a style is used is left to Word, except where a character belongs to several of them.
    EAST.test(text) && '<w:rFonts w:hint="eastAsia"/>',
    bold && "<w:b/><w:bCs/>",
    italic && "<w:i/><w:iCs/>",
    RTL.test(text) && "<w:rtl/>",
  ].filter(Boolean);
  return `<w:r>${look.length ? `<w:rPr>${look.join("")}</w:rPr>` : ""}<w:t xml:space="preserve">${xml(text)}</w:t></w:r>`;
}
const TAB = "<w:r><w:tab/></w:r>";
const GAP = run("   ");

/** Text with its bold and italic words. */
const words = (part: Part, look: RunLook = {}): string =>
  part.runs ? part.runs.map((one) => run(one.text, { ...look, bold: one.bold || look.bold, italic: one.italic || look.italic })).join("") : run(part.text, look);

interface Look {
  /** Space above, in points. */
  before?: number;
  /** Stays on the page of the next paragraph. */
  keep?: boolean;
}

/** Writes the paragraphs of one document. */
function body(blocks: readonly Block[], resume: Resume, relations: Relations, picture: string | null, em: number): string {
  const { dir } = voiceOf(resume);
  const paragraph = (style: string, content: string, { before, keep }: Look = {}) => {
    const properties = [`<w:pStyle w:val="${style}"/>`, keep && "<w:keepNext/>", dir === "rtl" && "<w:bidi/>", before !== undefined && `<w:spacing w:before="${twips(before)}"/>`].filter(Boolean);
    return `<w:p><w:pPr>${properties.join("")}</w:pPr>${content}</w:p>`;
  };
  const linked = (part: Part) => (part.href && part.text.length > 999 ? `<w:hyperlink r:id="${relations.add("hyperlink", part.href, true)}">${run(part.text, { style: "Hyperlink" })}</w:hyperlink>` : run(part.text));

  const written = (block: Block): string => {
    const get = (id: string) => block.parts.find((one) => one.id === id);
    const before = block.gap * em;
    switch (block.role) {
      case "photo":
        return "";
      case "header":
      case "contacts": {
        const [name, headline] = [get("name"), get("headline")];
        const contacts = block.parts.filter((one) => !["photo", "name", "headline"].includes(one.id));
        return [
          get("photo") && picture ? paragraph("Contact", picture) : "",
          name ? paragraph("Title", words(name)) : "",
          headline ? paragraph("Subtitle", words(headline)) : "",
          contacts.length ? paragraph("Contact", contacts.map(linked).join(GAP), { before: em * 0.4 }) : "",
        ].join("");
      }
      case "heading":
        return paragraph("Heading1", block.parts.map((one) => words(one)).join(""), { before, keep: true });
      case "entry": {
        const [title, subtitle, dates, location, url] = ["title", "subtitle", "dates", "location", "url"].map(get);
        const lead = title ?? subtitle;
        // The dates stand at the other edge, behind a tab.
        const row = (left: string, right: string) => left + (right ? TAB + right : "");
        const second = row(title && subtitle ? words(subtitle) : "", location ? words(location) : "");
        return [
          lead || dates ? paragraph("Heading2", row(lead ? words(lead) : "", dates ? words(dates, { style: "Dates" }) : ""), { before, keep: Boolean(second || url) || block.keep }) : "",
          second ? paragraph("EntryDetail", second, { keep: Boolean(url) || block.keep }) : "",
          url ? paragraph("EntryDetail", linked(url), { keep: block.keep }) : "",
        ].join("");
      }
      case "bullet":
        return paragraph("ListBullet", block.parts.map((one) => words(one)).join(""), { before, keep: block.keep });
      case "skills": {
        const [title, list] = [get("title"), get("list")];
        return paragraph("Normal", (title ? run(list ? `${title.text}: ` : title.text, { bold: true }) : "") + (list ? words(list) : ""), { before });
      }
      case "languages": {
        // Each language with its level behind it.
        const spoken = block.parts.map((one, i) => (one.id.startsWith("title") ? (i ? GAP : "") + run(one.text, { bold: true }) : (block.parts[i - 1]?.id.startsWith("title") ? run(" ") : i ? GAP : "") + words(one)));
        return paragraph("Normal", spoken.join(""), { before });
      }
      case "to":
      case "closing":
        // Every line is a paragraph of its own, without space between them.
        return block.parts.map((one, i) => paragraph("Normal", words(one), { before: i === 0 ? before : one.id === "name" ? em * 1.8 : 0, keep: i < block.parts.length - 1 })).join("");
      case "subject":
        return paragraph("Normal", block.parts.map((one) => words(one, { bold: true })).join(""), { before, keep: true });
      default:
        return paragraph("Normal", block.parts.map((one) => words(one)).join(""), { before, keep: block.keep });
    }
  };
  return blocks.map(written).join("");
}

/** The photo as a drawing in its own line. A circle in the resume is a circle here. */
function pictureOf(resume: Resume, relations: Relations, em: number): { markup: string; file: Entry } | null {
  const [, type, data] = /^data:image\/(jpeg|png);base64,(.+)$/.exec(resume.basics.photo) ?? [];
  if (!type || !data || !resume.settings.showPhoto) return null;
  const name = `media/photo.${type === "png" ? "png" : "jpeg"}`;
  const id = relations.add("image", name);
  const side = emu(em * 6.6);
  const shape = { circle: "ellipse", rounded: "roundRect", square: "rect" }[resume.settings.photoShape];
  const about = `id="1" name="Photo" descr="${xml(resume.basics.name.trim())}"`;
  const markup =
    `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${side}" cy="${side}"/><wp:docPr ${about}/><a:graphic><a:graphicData uri="${DRAWING}/picture"><pic:pic>` +
    `<pic:nvPicPr><pic:cNvPr ${about}/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>` +
    `<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${side}" cy="${side}"/></a:xfrm><a:prstGeom prst="${shape}"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
  return { markup, file: { name: `word/${name}`, data: Uint8Array.from(atob(data), (letter) => letter.charCodeAt(0)) } };
}

/** The look of the resume as styles. Whoever changes "Heading 1" in Word changes every heading. */
function styles(resume: Resume, language: string, size: number, right: number): string {
  const { settings } = resume;
  const faces = facesFor(resume);
  const [heading, text] = [usual(faces.heading), usual(faces.body)];
  const colours = paletteFor(settings.accent);
  const colour = (hex: string) => `<w:color w:val="${hex.slice(1).toUpperCase()}"/>`;
  const other = OTHER[language];
  const fonts = (name: string) => `<w:rFonts w:ascii="${name}" w:hAnsi="${name}" w:eastAsia="${other ?? name}" w:cs="${other ?? "Arial"}"/>`;
  /** Sizes are counted in half points. */
  const sized = (points: number) => `<w:sz w:val="${Math.round(points * 2)}"/><w:szCs w:val="${Math.round(points * 2)}"/>`;
  const line = `w:line="${Math.round((settings.lineHeight / text.line) * 240)}" w:lineRule="auto"`;
  const tag = tagOf(language);
  const both = `w:val="${tag}"${other ? ` w:eastAsia="${tag}" w:bidi="${tag}"` : ""}`;
  const paragraphStyle = (id: string, name: string, paragraph: string, letters: string, next = "Normal", own = false) =>
    `<w:style w:type="paragraph"${own ? ' w:customStyle="1"' : ""} w:styleId="${id}"><w:name w:val="${name}"/><w:basedOn w:val="Normal"/><w:next w:val="${next}"/><w:qFormat/><w:pPr>${paragraph}</w:pPr><w:rPr>${letters}</w:rPr></w:style>`;
  const letters = (style: string, points: number, more = "") => `${fonts(style)}<w:b/><w:bCs/>${more}${sized(points)}`;
  const top = settings.fontSize * heading.size;
  const muted = colour("#5c5759");
  const tab = `<w:tabs><w:tab w:val="right" w:pos="${right}"/></w:tabs>`;
  return (
    `${HEAD}<w:styles xmlns:w="${W}"><w:docDefaults><w:rPrDefault><w:rPr>${fonts(text.name)}${colour("#1e1c1d")}${sized(size)}<w:lang ${both}/></w:rPr></w:rPrDefault>` +
    `<w:pPrDefault><w:pPr><w:spacing w:before="0" w:after="0" ${line}/></w:pPr></w:pPrDefault></w:docDefaults>` +
    '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>' +
    '<w:style w:type="character" w:default="1" w:styleId="DefaultParagraphFont"><w:name w:val="Default Paragraph Font"/><w:uiPriority w:val="1"/><w:semiHidden/></w:style>' +
    paragraphStyle("Title", "Title", '<w:spacing w:line="240" w:lineRule="auto"/><w:jc w:val="center"/>', letters(heading.name, top * 2.3), "Subtitle") +
    paragraphStyle("Subtitle", "Subtitle", '<w:spacing w:before="40"/><w:jc w:val="center"/>', `${fonts(heading.name)}<w:i/><w:iCs/>${muted}${sized(size * 1.15)}`, "Contact") +
    paragraphStyle("Contact", "Contact", '<w:jc w:val="center"/>', sized(size * 0.95), "Contact", true) +
    paragraphStyle("Heading1", "heading 1", `<w:keepNext/><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="${colours.rule.slice(1).toUpperCase()}"/></w:pBdr><w:outlineLvl w:val="0"/>`, letters(heading.name, top * 1.14, colour(colours.ink))) +
    paragraphStyle("Heading2", "heading 2", `<w:keepNext/>${tab}<w:outlineLvl w:val="1"/>`, "<w:b/><w:bCs/>", "EntryDetail") +
    paragraphStyle("EntryDetail", "Entry Detail", tab, muted, "ListBullet", true) +
    paragraphStyle("ListBullet", "List Bullet", '<w:numPr><w:numId w:val="1"/></w:numPr>', "", "ListBullet") +
    `<w:style w:type="character" w:customStyle="1" w:styleId="Dates"><w:name w:val="Dates"/><w:qFormat/><w:rPr><w:b w:val="0"/><w:bCs w:val="0"/>${muted}</w:rPr></w:style>` +
    // Addresses are links, and look like the text around them, as they do on the paper.
    '<w:style w:type="character" w:styleId="Hyperlink"><w:name w:val="Hyperlink"/><w:unhideWhenUsed/></w:style></w:styles>'
  );
}

const numbering = (size: number, accent: string): string =>
  `${HEAD}<w:numbering xmlns:w="${W}"><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="hybridMultilevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:pStyle w:val="ListBullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/>` +
  `<w:pPr><w:ind w:left="${twips(size * 1.15)}" w:hanging="${twips(size * 1.15)}"/></w:pPr><w:rPr><w:color w:val="${paletteFor(accent).ink.slice(1).toUpperCase()}"/></w:rPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`;

const CONTENT = "application/vnd.openxmlformats-officedocument.wordprocessingml";

/** `sheaf` says which of the two documents: the resume, or its letter. */
export async function makeDocx(resume: Resume, sheaf: "resume" | "letter", about: About): Promise<Uint8Array> {
  // One column in every design: a second one falls apart as soon as somebody types into it.
  const single: Resume = { ...resume, settings: { ...resume.settings, template: "classic" } };
  const blocks = blocksOf(sheaf === "letter" ? letterOutline(single) : outlineOf(single));
  const { settings } = resume;
  const faces = facesFor(resume);
  const size = Math.round(settings.fontSize * usual(faces.body).size * 2) / 2;
  const page = PAGE_SIZES[settings.pageSize];
  const margin = twips((settings.margin / 25.4) * 72);
  const [width, height] = [twips(page.width), twips(page.height)];

  const relations = new Relations();
  relations.add("styles", "styles.xml");
  relations.add("numbering", "numbering.xml");
  relations.add("settings", "settings.xml");
  const photo = pictureOf(single, relations, size);
  const content = body(blocks, single, relations, photo?.markup ?? null, size);
  const rtl = voiceOf(resume).dir === "rtl";

  const files: Record<string, string> = {
    "[Content_Types].xml":
      `${HEAD}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>` +
      '<Default Extension="jpeg" ContentType="image/jpeg"/><Default Extension="png" ContentType="image/png"/>' +
      `<Override PartName="/word/document.xml" ContentType="${CONTENT}.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="${CONTENT}.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="${CONTENT}.numbering+xml"/><Override PartName="/word/settings.xml" ContentType="${CONTENT}.settings+xml"/>` +
      '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>',
    "_rels/.rels": `${HEAD}<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="${PACKAGE}/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`,
    "word/document.xml":
      `${HEAD}<w:document xmlns:w="${W}" xmlns:r="${R}" xmlns:wp="${DRAWING}/wordprocessingDrawing" xmlns:a="${DRAWING}/main" xmlns:pic="${DRAWING}/picture"><w:body>${content}` +
      `<w:sectPr><w:pgSz w:w="${width}" w:h="${height}"/><w:pgMar w:top="${margin}" w:right="${margin}" w:bottom="${margin}" w:left="${margin}" w:header="${Math.min(margin, 708)}" w:footer="${Math.min(margin, 708)}" w:gutter="0"/><w:cols w:space="708"/>${rtl ? "<w:bidi/>" : ""}</w:sectPr></w:body></w:document>`,
    "word/styles.xml": styles(single, about.language, size, width - 2 * margin),
    "word/numbering.xml": numbering(size, settings.accent),
    // The mode of Word 2013 and later. Without it Word opens the file in the mode of 2007.
    "word/settings.xml": `${HEAD}<w:settings xmlns:w="${W}"><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>`,
    "word/_rels/document.xml.rels": `${HEAD}<Relationships xmlns="${PACKAGE}/relationships">${relations.list.join("")}</Relationships>`,
    "docProps/core.xml":
      `${HEAD}<cp:coreProperties xmlns:cp="${PACKAGE}/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${xml(about.title)}</dc:title><dc:subject>${xml(about.subject)}</dc:subject><dc:creator>${xml(resume.basics.name.trim())}</dc:creator><dc:language>${xml(tagOf(about.language))}</dc:language></cp:coreProperties>`,
  };
  const encoder = new TextEncoder();
  const entries: Entry[] = Object.entries(files).map(([name, text]) => ({ name, data: encoder.encode(text) }));
  if (photo) entries.push(photo.file);
  return zip(entries);
}
