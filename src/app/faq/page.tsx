import type { Metadata } from "next";
import Link from "next/link";
import { FAQ } from "@/lib/faq";
import { Footer } from "@/shell/Footer";
import { Header } from "@/shell/Header";
import { LargeType } from "@/shell/LargeType";
import "../article.css";

export const metadata: Metadata = {
  title: "FAQ",
  description: "Answers about ResumeForge: the seven seconds, the check against a job advert, what software reads in the PDF, page breaks, languages and backups.",
  alternates: { canonical: "/faq/" },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ.map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
};

export default function FaqPage() {
  return (
    <LargeType>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <Header />
      <main id="content" className="wrap article">
        <h1>Common questions</h1>
        <dl className="questions">
          {FAQ.map(({ id, q, a }) => (
            <div key={id} id={id}>
              <dt>{q}</dt>
              <dd>
                <p>{a}</p>
              </dd>
            </div>
          ))}
        </dl>
        <div className="article-actions">
          <Link href="/editor/" className="btn btn-main">
            Open the editor
          </Link>
          <Link href="/privacy/">What this browser keeps</Link>
        </div>
      </main>
      <Footer />
    </LargeType>
  );
}
