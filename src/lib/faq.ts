export const faqs: { q: string; a: string }[] = [
  {
    q: "Is ResumeForge really free?",
    a: "Yes. Every template, every export and every feature is free. There is no account, no trial, no watermark and no paid tier.",
  },
  {
    q: "Where is my resume stored?",
    a: "In your browser's local storage, on your own device. Nothing you type is sent to a server, because there is no server: ResumeForge is a static site that runs entirely in your browser. Clearing your browser data removes your resumes, so export a JSON backup of anything you want to keep.",
  },
  {
    q: "Will applicant tracking systems (ATS) be able to read the PDF?",
    a: "The PDF contains real text, not a picture of text. Every line is written as selectable, searchable text in an embedded font, in the same order it appears on the page, and links stay clickable. That is what parsers need. For the most conservative systems, single-column templates such as Classic, Compact and Minimal are the safest choice, and a plain-text export is included for forms that ask you to paste your resume.",
  },
  {
    q: "Why does the PDF have no date, URL or page title in the margins?",
    a: "Those are added by a browser's print dialog. The Download PDF button does not use the print dialog at all: it builds the file directly, so nothing is added. If you use Print instead, ResumeForge sets the page margins to zero, which removes the header and footer in Chrome, Edge and most other browsers. In some browsers you may need to untick “Headers and footers” yourself.",
  },
  {
    q: "How are page breaks decided?",
    a: "The preview is paginated for real, at A4 or US Letter size. A heading is never left alone at the bottom of a page, a job title always stays with its first line, and a bullet is never cut in half. What you see in the preview is exactly what the PDF contains.",
  },
  {
    q: "Can I keep more than one resume?",
    a: "Yes. Create as many as you like, duplicate one to tailor it for a specific job, and rename or delete them from the resume menu at the top of the editor.",
  },
  {
    q: "How do I move my resume to another device or browser?",
    a: "Export it as a JSON file from the resume menu, then use Import JSON in the other browser. ResumeForge also imports files in the open JSON Resume format.",
  },
  {
    q: "Should I add a photo?",
    a: "It depends on where you are applying. Photos are common in much of continental Europe, Asia and Latin America, and usually discouraged in the United States, United Kingdom, Canada and Australia. The photo is optional, and you can hide it without deleting it.",
  },
  {
    q: "A4 or US Letter?",
    a: "Use US Letter for the United States and Canada, and A4 almost everywhere else. You can switch at any time and the preview repaginates immediately.",
  },
  {
    q: "Which characters and languages are supported?",
    a: "The built-in fonts cover Latin scripts with accents (Western, Central and Eastern European languages and Turkish), plus Greek and Cyrillic in several of them. If the PDF export meets a character a font cannot draw, it tells you. In that case try another font pairing, or use Print and choose “Save as PDF”, which can fall back to fonts installed on your computer.",
  },
  {
    q: "Can I format text?",
    a: "Lightly. Start a line with a hyphen for a bullet, wrap words in **two asterisks** for bold and *one asterisk* for italic. Pressing Enter continues a bullet list, and bullets pasted from Word or a website are tidied automatically.",
  },
  {
    q: "Does it work offline?",
    a: "Mostly. Once the editor has loaded, writing, previewing and every export run in your browser with no connection. The one exception is the resume fonts: each font file is fetched from the site the first time you use it, after which your browser usually keeps it cached.",
  },
];
