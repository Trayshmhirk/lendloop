import { LandingAuthAction } from "@/components/site/landing-auth-action";
import { Logo } from "@/components/site/logo";

const SECTIONS = [
  { href: "#how-it-works", label: "How it works" },
  { href: "#categories", label: "Categories" },
  { href: "#trust", label: "Trust and safety" },
] as const;

export function PublicHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Logo />
          <nav aria-label="Page sections" className="hidden lg:block">
            <ul className="flex items-center gap-1">
              {SECTIONS.map(({ href, label }) => (
                <li key={href}>
                  <a
                    href={href}
                    className="inline-flex h-11 items-center px-3 font-bold text-ink-muted transition-colors hover:text-ink"
                  >
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <LandingAuthAction variant="secondary" compact className="sm:hidden" />
        <LandingAuthAction variant="secondary" className="hidden sm:inline-flex" />
      </div>
    </header>
  );
}
