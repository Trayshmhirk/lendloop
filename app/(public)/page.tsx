import { AvailableNow } from "@/components/landing/available-now";
import { Categories } from "@/components/landing/categories";
import { ClosingCta } from "@/components/landing/closing-cta";
import { Hero } from "@/components/landing/hero";
import { HowItWorks } from "@/components/landing/how-it-works";
import { Trust } from "@/components/landing/trust";
import { PublicHeader } from "@/components/site/public-header";
import { SiteFooter } from "@/components/site/site-footer";

// The public landing page. Fully static: no auth SDK or Convex client loads on this page.
// "Available right now" is a cached server read, shown only when there are tools.
export default function LandingPage() {
  return (
    <>
      <PublicHeader />
      <main id="main" className="flex-1">
        <Hero />
        <AvailableNow />
        <HowItWorks />
        <Categories />
        <Trust />
        <ClosingCta />
      </main>
      <SiteFooter />
    </>
  );
}
