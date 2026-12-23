import type { Metadata } from "next";
import Link from "next/link";
import { DesignNote } from "@/design/DesignSwitch";

export const metadata: Metadata = {
  title: "Privacy",
  description:
    "ResumeForge has no server, no account and no analytics. Your resume is stored in your own browser and never leaves your device.",
  alternates: { canonical: "/privacy/" },
};

const sections: { title: string; body: string[] }[] = [
  {
    title: "The short version",
    body: [
      "ResumeForge is a static website. It has no backend, no database, no user accounts, no analytics and no advertising. What you type stays in your browser.",
    ],
  },
  {
    title: "What is stored, and where",
    body: [
      "Your resumes (text, settings and an optional photo) are saved in your browser's localStorage under the key “resumeforge:v1”, so they are still there when you come back. Your light or dark theme preference is saved the same way.",
      "This data lives on your device only. It is not synced, uploaded or backed up by us, because we have nowhere to put it. If you clear your browser's site data, use a private window, or switch to another browser or device, your resumes will not be there. Use Export as JSON to keep a copy.",
    ],
  },
  {
    title: "What is sent over the network",
    body: [
      "Your browser downloads the site's own files: HTML, CSS, JavaScript and font files. Font files for the resume are fetched from this site when a font is first used. Nothing you type is included in any request.",
      "PDF, plain-text and JSON exports are generated inside your browser and saved straight to your downloads folder.",
    ],
  },
  {
    title: "Photos",
    body: [
      "If you add a photo, it is read by your browser, cropped and resized on your device, and stored alongside your resume in localStorage. It is not uploaded.",
    ],
  },
  {
    title: "Cookies and tracking",
    body: ["ResumeForge loads no third-party scripts, trackers or embedded content."],
  },
  {
    title: "Hosting",
    body: [
      "Whoever hosts this copy of the site may keep standard web server logs (such as IP address, time and the file requested), as almost every web host does. Those logs cannot contain your resume, because your resume is never sent.",
    ],
  },
  {
    title: "Deleting your data",
    body: [
      "Delete a resume from the resume menu in the editor, or remove everything at once by clearing this site's data in your browser settings.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 sm:py-24">
      <p className="text-sm font-medium text-brand">Privacy</p>
      <h1 className="mt-2 font-display text-4xl font-medium tracking-tight">Your resume never leaves your device</h1>
      <p className="mt-4 text-lg text-muted-foreground">
        Your resume includes your name, phone number, address and work history. With ResumeForge, all of that information stays on your device.
      </p>
      <div className="mt-12 space-y-10">
        {sections.map((s) => (
          <section key={s.title}>
            <h2 className="text-xl font-semibold tracking-tight">{s.title}</h2>
            {s.body.map((p, i) => (
              <p key={i} className="mt-3 leading-relaxed text-muted-foreground">
                {p}
              </p>
            ))}
            {s.title === "Cookies and tracking" ? <DesignNote className="mt-3 leading-relaxed text-muted-foreground" /> : null}
          </section>
        ))}
      </div>
      <p className="mt-12 text-sm text-muted-foreground">
        <Link href="/faq/" className="text-foreground underline underline-offset-4">Frequently asked questions</Link>
      </p>
    </div>
  );
}
