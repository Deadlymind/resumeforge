import type { Metadata } from "next";
import { FIT, WAIT } from "@/editor/early";
import { Editor } from "@/editor/Editor";
import { Header } from "@/shell/Header";

export const metadata: Metadata = {
  title: "Editor",
  description: "Write your resume and see the finished page beside it, with what a recruiter reads first, what software finds, and a check against the job advert.",
  alternates: { canonical: "/editor/" },
};

const FIRST = ["source-serif-4-600", "source-sans-3-latin-400", "source-sans-3-latin-600"] as const;

export default function EditorPage() {
  return (
    <>
      {/* The typefaces of the example on the paper. The headings of the workspace are set in the same serif. */}
      {FIRST.map((name) => (
        <link key={name} rel="preload" as="font" type="font/woff2" crossOrigin="anonymous" href={`/fonts/${name}.woff2`} />
      ))}
      <Header tight />
      <main id="content" className="editor">
        <h1 className="visually-hidden">Resume editor</h1>
        <script dangerouslySetInnerHTML={{ __html: `${WAIT};${FIT}` }} />
        <Editor />
      </main>
    </>
  );
}
