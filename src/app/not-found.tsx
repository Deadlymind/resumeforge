import type { Metadata } from "next";
import Link from "next/link";
import { Footer } from "@/shell/Footer";
import { Header } from "@/shell/Header";
import { LargeType } from "@/shell/LargeType";
import "./article.css";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false },
};

export default function NotFound() {
  return (
    <LargeType>
      <Header />
      <main id="content" className="wrap article nothing">
        <div>
          <h1>This page could not be found</h1>
          <p className="lead">The link may be broken, or the page may have moved.</p>
          <div className="article-actions">
            <Link href="/editor/" className="btn btn-main">
              Open the editor
            </Link>
            <Link href="/">Home</Link>
          </div>
        </div>
        <div className="nothing-sheet" aria-hidden="true" />
      </main>
      <Footer />
    </LargeType>
  );
}
