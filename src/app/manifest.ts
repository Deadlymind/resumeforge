import { appManifest } from "@/kit/manifest";
import { SITE } from "@/lib/site";

export const dynamic = "force-static";

export default function manifest() {
  return appManifest("resumeforge", {
    description: SITE.description,
    themeColor: "#f6f6f4",
    backgroundColor: "#f6f6f4",
    shortcuts: [{ name: "New resume", url: "/editor/?new=1" }],
  });
}
