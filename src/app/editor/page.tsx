import type { Metadata } from "next";
import { Header } from "@/shell/Header";
import { Stub } from "@/editor/Stub";

export const metadata: Metadata = { title: "Editor", alternates: { canonical: "/editor/" } };

export default function EditorPage() {
  return (
    <>
      <Header />
      <main id="content">
        <h1 className="visually-hidden">Resume editor</h1>
        <Stub />
      </main>
    </>
  );
}
