import { SITE } from "@/lib/site";
import { Advert } from "@/home/Advert";
import { Closing } from "@/home/Closing";
import { Designs } from "@/home/Designs";
import { Hero } from "@/home/Hero";
import { Reader } from "@/home/Reader";
import { Footer } from "@/shell/Footer";
import { Header } from "@/shell/Header";
import { LargeType } from "@/shell/LargeType";
import "@/home/home.css";

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: SITE.name,
  description: SITE.description,
  url: `${SITE.url}/`,
  applicationCategory: "BusinessApplication",
  operatingSystem: "Any",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
};

export default function HomePage() {
  return (
    <LargeType>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <Header />
      <main id="content">
        <Hero />
        <Designs />
        <Reader />
        <Advert />
        <Closing />
      </main>
      <Footer />
    </LargeType>
  );
}
