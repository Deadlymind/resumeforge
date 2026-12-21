import Link from "next/link";
import { cn } from "@/lib/utils";

/** A sheet of paper with a struck spark: a resume being forged. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("size-7 shrink-0", className)}>
      <rect width="32" height="32" rx="9" className="fill-brand" />
      <path d="M9 7.5h9.2L23 12.3V24.5H9z" className="fill-brand-foreground" />
      <path d="M18.2 7.5v4.8H23" className="stroke-brand" strokeWidth="1.4" fill="none" strokeLinejoin="round" />
      <path d="M12 15.2h5M12 18.4h8M12 21.6h6" className="stroke-brand" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <Link translate="no" href="/" className={cn("flex items-center gap-2 font-semibold tracking-tight", className)}>
      <LogoMark />
      <span className="text-[15px]">
        Resume<span className="text-brand">Forge</span>
      </span>
    </Link>
  );
}
