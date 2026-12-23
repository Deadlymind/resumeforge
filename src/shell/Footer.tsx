import Link from "next/link";
import { SITE } from "@/lib/site";

export function Footer({ className = "site-foot" }: { className?: string }) {
  return (
    <footer className={className}>
      <div className="wrap">
        <p>Your resume never leaves your device.</p>
        <nav aria-label="Footer">
          <Link href="/privacy/">Privacy</Link>
          <Link href="/faq/">FAQ</Link>
          <a href={SITE.source}>Source on GitHub</a>
          <a href="https://deadlymind.com/en/loadout" translate="no">
            Loadout
          </a>
        </nav>
      </div>
    </footer>
  );
}
