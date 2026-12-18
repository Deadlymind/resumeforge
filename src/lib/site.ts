export const siteConfig = {
  name: "ResumeForge",
  tagline: "Free resume builder that runs in your browser",
  description:
    "Build a clean, ATS-friendly resume or CV for free. Five templates, live paginated preview, A4 and US Letter, and a real-text PDF export. No sign-up, and your details never leave your device.",
  /** Set NEXT_PUBLIC_SITE_URL at build time to your production URL. */
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  keywords: [
    "resume builder",
    "free resume builder",
    "cv maker",
    "online cv builder",
    "ats friendly resume",
    "resume templates",
    "resume pdf",
    "resume builder no sign up",
    "private resume builder",
  ],
};

export const navLinks = [
  { href: "/#templates", label: "Templates" },
  { href: "/#features", label: "Features" },
  { href: "/faq/", label: "FAQ" },
  { href: "/privacy/", label: "Privacy" },
];
