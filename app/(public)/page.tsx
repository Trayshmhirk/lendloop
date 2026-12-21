import { Categories } from "@/components/landing/categories";
import { ClosingCta } from "@/components/landing/closing-cta";
import { Hero } from "@/components/landing/hero";
import { HowItWorks } from "@/components/landing/how-it-works";
import { Trust } from "@/components/landing/trust";
import { PublicHeader } from "@/components/site/public-header";
import { SiteFooter } from "@/components/site/site-footer";

// Design system §8.1. Fully static: no auth SDK or Convex client loads on this page.
// "Available right now" joins under the hero once the Browse screens are built, never as an
// empty box.
export default function LandingPage() {
  return (
    <>
      <PublicHeader />
      <main id="main" className="flex-1">
        <Hero />
        <HowItWorks />
        <Categories />
        <Trust />
        <ClosingCta />
      </main>
      <SiteFooter />
    </>
  );
}
