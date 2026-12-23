import type { Metadata } from "next";
import { DesignNote } from "@/design/DesignSwitch";
import { SITE } from "@/lib/site";
import { Footer } from "@/shell/Footer";
import { Header } from "@/shell/Header";
import { LargeType } from "@/shell/LargeType";
import { ClearWork } from "./ClearWork";
import "../article.css";

export const metadata: Metadata = {
  title: "Privacy",
  description: "ResumeForge has no server that receives your resume. What this browser keeps, what is loaded, and how to delete everything.",
  alternates: { canonical: "/privacy/" },
};

export default function PrivacyPage() {
  return (
    <LargeType>
      <Header />
      <main id="content" className="wrap article">
        <h1>Your resume never leaves your device</h1>
        <p className="lead">A resume holds your name, phone number, address and work history. There is no account here, no server that receives any of it, and no tracking.</p>
        <dl className="questions">
          <div>
            <dt>What this browser keeps</dt>
            <dd>
              <p>Your resumes with their photos, cover letters and job adverts, and the language and the light or dark colours you chose.</p>
              <p>The classic design of ResumeForge keeps its own resumes in the same place. This design copies what is new there and leaves the originals as they are.</p>
              <p>They are in the storage of this browser on this device. Anyone who uses the same browser profile can open them, so do not leave them on a computer you share.</p>
            </dd>
          </div>
          <div>
            <dt>What is loaded</dt>
            <dd>
              <p>The pages, the typefaces and the translations come from the address you see in the address bar. After the first visit the app also opens without a connection.</p>
              <p>The provider that hosts these files sees which address asks for them, as with every website. It never sees what you write, because that is not sent.</p>
            </dd>
          </div>
          <div>
            <dt>What leaves the app</dt>
            <dd>
              <p>Only what you send yourself: a file you download, print or hand to another app, and text you copy. A photo is cropped and made smaller on your device and becomes part of your resume.</p>
            </dd>
          </div>
          <div>
            <dt>Cookies and tracking</dt>
            <dd>
              <DesignNote />
              <p>ResumeForge loads no third-party scripts, trackers or embedded content.</p>
            </dd>
          </div>
          <div id="clear">
            <dt>Delete everything</dt>
            <dd>
              <ClearWork />
            </dd>
          </div>
          <div>
            <dt>See for yourself</dt>
            <dd>
              <p>The source code is public.</p>
              <p>
                <a href={SITE.source}>Source on GitHub</a>
              </p>
            </dd>
          </div>
        </dl>
      </main>
      <Footer />
    </LargeType>
  );
}
