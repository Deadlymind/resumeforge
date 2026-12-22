export const SITE = {
  name: "ResumeForge",
  title: "ResumeForge: a resume for the seven seconds it gets",
  description:
    "Write a resume and see which words stick in the first seven seconds. Five designs, a check against the job advert, a cover letter in the same design, and a PDF that software can read. Free, without an account, and it stays in your browser.",
  source: "https://github.com/Deadlymind/resumeforge",
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
};
