import type { Route } from "next";
import { Logo } from "@/components/site/logo";

const LINKS: { href: string; label: string; external?: boolean }[] = [
  { href: "#how-it-works", label: "How it works" },
  { href: "#trust", label: "Trust and safety" },
  { href: "/sign-in", label: "Sign in" },
  { href: "https://github.com/Trayshmhirk/lendloop", label: "Source on GitHub", external: true },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-paper">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6 lg:flex-row lg:items-start lg:justify-between lg:px-8">
        <div>
          <Logo />
          <p className="mt-1 text-sm text-ink-muted">
            Borrow what you need. Lend what you don&apos;t.
          </p>
          <p className="mt-4 text-sm text-ink-muted">LendLoop is a demo project.</p>
        </div>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-6 gap-y-1">
            {LINKS.map(({ href, label, external }) => (
              <li key={href}>
                <a
                  href={href as Route}
                  className="inline-flex min-h-11 items-center text-sm font-bold text-ink-muted hover:text-ink"
                  {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                >
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
