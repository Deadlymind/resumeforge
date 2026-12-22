import Link from "next/link";

export function Closing() {
  return (
    <section className="closing wrap">
      <h2>Your resume stays with you</h2>
      <div>
        <p>There is no account and no server that receives what you write. It is kept in this browser, works without a connection, and leaves as a PDF, a Word file, plain text or a backup when you say so.</p>
        <p className="closing-go">
          <Link href="/editor/" className="btn btn-main">
            Open the editor
          </Link>
          <Link href="/privacy/">What this browser keeps</Link>
        </p>
      </div>
    </section>
  );
}
