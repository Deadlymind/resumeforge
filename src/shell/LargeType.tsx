import { Source_Serif_4 } from "next/font/google";
import type { ReactNode } from "react";

// Source Serif has a cut for large headings and one for text, both in one file of 120 KB. Only the pages with large
// headings load it. The editor has none: it takes the text cut, which its paper needs anyway. The page for wrong
// addresses is part of every page, so it does without as well.
const serif = Source_Serif_4({ subsets: ["latin"], axes: ["opsz"], display: "swap", variable: "--font-serif" });

/** Around a whole page, without a box of its own. */
export function LargeType({ children }: { children: ReactNode }) {
  return <div className={`${serif.variable} large-type`}>{children}</div>;
}
