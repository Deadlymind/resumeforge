import type { Metadata, Viewport } from "next";
import { Source_Sans_3, Source_Serif_4 } from "next/font/google";
import { DesignArrives } from "@/design/arrive";
import { Arrive } from "@/kit/Arrive";
import { SITE } from "@/lib/site";
import { Shell } from "@/shell/Shell";
import { LanguageRuntime } from "./language";
import "./globals.css";

// Source Serif has a cut for headings and one for text; the browser takes the right one for each size.
const serif = Source_Serif_4({ subsets: ["latin"], axes: ["opsz"], display: "swap", variable: "--font-serif" });
const sans = Source_Sans_3({ subsets: ["latin"], display: "swap", variable: "--font-sans" });

const card = { url: "/social/en.png", width: 1200, height: 630 };

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: SITE.title, template: `%s | ${SITE.name}` },
  description: SITE.description,
  applicationName: SITE.name,
  alternates: { canonical: "/" },
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml", sizes: "any" }], apple: "/icons/apple.png" },
  openGraph: { type: "website", siteName: SITE.name, title: SITE.title, description: SITE.description, url: "/", images: [card] },
  twitter: { card: "summary_large_image", title: SITE.title, description: SITE.description, images: [card.url] },
  // Phone numbers and addresses on the paper are nothing to call from here.
  formatDetection: { telephone: false, email: false, address: false },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f6f4" },
    { media: "(prefers-color-scheme: dark)", color: "#1c1719" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning data-scroll-behavior="smooth" className={`${serif.variable} ${sans.variable}`}>
      <head>
        <DesignArrives here="new" />
      </head>
      <body>
        <Arrive />
        <Shell>{children}</Shell>
        <LanguageRuntime />
      </body>
    </html>
  );
}
