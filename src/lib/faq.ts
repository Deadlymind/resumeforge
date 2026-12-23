export const FAQ: readonly { id: string; q: string; a: string }[] = [
  {
    id: "seven-seconds",
    q: "Why seven seconds?",
    a: "Recruiters look at a page before they read it. The job site Ladders watched their eyes in 2018 and measured 7.4 seconds for that first look. Whether it is six or ten on the day, only a few words of a page are read, and you can choose which.",
  },
  {
    id: "first-look",
    q: "How does ResumeForge know what sticks?",
    a: "It does not watch anybody. It follows a set of plain rules, the same for every resume: the name and the headline first, then the section on top, the newest job with its employer, and of each point the first three words, anything bold and the first figure. At four words a second, 28 words fit into seven seconds. Real readers differ, so take it as a test of your order, not as a promise.",
  },
  {
    id: "free",
    q: "Is ResumeForge really free?",
    a: "Yes. Every template, every export and every feature is free. There is no account, no trial, no watermark and no paid tier.",
  },
  {
    id: "storage",
    q: "Where is my resume stored?",
    a: "In your browser's local storage, on your own device. Nothing you type is sent to a server, because there is no server: ResumeForge is a static site that runs entirely in your browser. Clearing your browser data removes your resumes, so export a JSON backup of anything you want to keep.",
  },
  {
    id: "ats",
    q: "Can the software of an employer read the PDF?",
    a: "The PDF holds real text, in the order that “What software reads” shows you in the editor, and its headings and lists are marked as such. What a particular program makes of it nobody outside can promise, so look at that view before you apply. Where a form asks for text, copy the plain text instead.",
  },
  {
    id: "advert",
    q: "How does the check against a job advert work?",
    a: "It takes the skills, tools and requirements out of the advert and looks for each of them in your resume, on your device. It knows that “managing budgets” and “budget management” are the same thing, but it does not understand sentences. A missing term is a question, not an order: add it only if it is true.",
  },
  {
    id: "pages",
    q: "How are page breaks decided?",
    a: "The paper in the editor has the page breaks of the PDF, in A4 or US Letter. A heading is never left alone at the bottom of a page, a job title always stays with its first line, the last point of a job never stands alone at the top of one, and no line is ever cut through. Only a paragraph of six lines or more may go on over the page.",
  },
  {
    id: "versions",
    q: "Can I keep more than one resume?",
    a: "Yes. Create as many as you like, duplicate one to tailor it for a specific job, and rename or delete them from the resume menu at the top of the editor.",
  },
  {
    id: "move",
    q: "How do I move my resume to another device or browser?",
    a: "Export it as a JSON file from the resume menu, then use Import JSON in the other browser. ResumeForge also imports files in the open JSON Resume format.",
  },
  {
    id: "word",
    q: "Can I open my resume in Word?",
    a: "Yes, download it as a Word file. It has the same words in one column, with real headings, lists and tab stops, so it is easy to change. The PDF is the one that looks exactly like the paper in the editor.",
  },
  {
    id: "photo",
    q: "Should I add a photo?",
    a: "It depends on where you are applying. Photos are common in much of continental Europe, Asia and Latin America, and usually discouraged in the United States, United Kingdom, Canada and Australia. The photo is optional, and you can hide it without deleting it.",
  },
  {
    id: "paper",
    q: "A4 or US Letter?",
    a: "Use US Letter for the United States and Canada, and A4 almost everywhere else. You can switch at any time and the preview repaginates immediately.",
  },
  {
    id: "alphabets",
    q: "Which characters and languages are supported?",
    a: "Latin letters with all their accents, Greek, Cyrillic and Vietnamese are set in the typeface you choose, or in a related one where it lacks letters. Arabic, Urdu, Hindi, Bengali, Chinese, Japanese and Korean are drawn with the typefaces of your device. In the PDF these words are pictures with their text behind them, so they can still be searched and copied.",
  },
  {
    id: "format",
    q: "Can I format text?",
    a: "Lightly. Start a line with a hyphen for a bullet, wrap words in **two asterisks** for bold and *one asterisk* for italic. Pressing Enter continues a bullet list, and bullets pasted from Word or a website are tidied automatically.",
  },
  {
    id: "print",
    q: "Why does the PDF have no date, URL or page title in the margins?",
    a: "Those are added by a browser's print dialog. The Download PDF button does not use the print dialog at all: it builds the file directly, so nothing is added. If you use Print instead, ResumeForge sets the page margins to zero, which removes the header and footer in Chrome, Edge and most other browsers. In some browsers you may need to untick “Headers and footers” yourself.",
  },
  {
    id: "offline",
    q: "Does it work offline?",
    a: "Yes. After the first visit the app keeps itself on your device: the editor, every design and every export work without a connection.",
  },
];
