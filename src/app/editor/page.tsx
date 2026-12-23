import type { Metadata } from "next";
import { FIT, WAIT } from "@/editor/early";
import { Editor } from "@/editor/Editor";
import { Header } from "@/shell/Header";

export const metadata: Metadata = {
  title: "Editor",
  description: "Write your resume and see the finished page beside it, with what a recruiter reads first, what software finds, and a check against the job advert.",
  alternates: { canonical: "/editor/" },
};

export default function EditorPage() {
  return (
    <>
      <Header />
      <main id="content" className="editor">
        <h1 className="visually-hidden">Resume editor</h1>
        <script dangerouslySetInnerHTML={{ __html: WAIT }} />
        <Editor />
        <script dangerouslySetInnerHTML={{ __html: FIT }} />
      </main>
    </>
  );
}
