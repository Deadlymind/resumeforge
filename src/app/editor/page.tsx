import type { Metadata } from "next";
import { Suspense } from "react";
import { Editor } from "@/components/editor/editor";

export const metadata: Metadata = {
  title: "Editor — build your resume",
  description:
    "Write your resume with a live, paginated preview. Pick a template, set colours and fonts, and download a PDF with real selectable text. Saved only in your browser.",
  alternates: { canonical: "/editor/" },
};

export default function EditorPage() {
  return (
    <Suspense>
      <Editor />
    </Suspense>
  );
}
