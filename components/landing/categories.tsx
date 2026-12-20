import Link from "next/link";
import { ArrowRight, LayoutGrid } from "lucide-react";
import { LandingSection } from "@/components/landing/section";
import { CATEGORIES } from "@/lib/categories";

// Each tile opens Browse filtered to its category; signed-out visitors sign in first and come
// straight back to the filtered list. No prefetch: it would pull the signed-in area's code
// (Clerk, Convex) into this static page, and a signed-out visitor is redirected anyway.
export function Categories() {
  return (
    <LandingSection
      id="categories"
      title="What neighbours lend"
      intro="The things you need once a year and never have when you do."
    >
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {CATEGORIES.map(({ slug, label, blurb, icon: Icon }) => (
          <li key={slug}>
            <Link
              href={{ pathname: "/tools", query: { category: slug } }}
              prefetch={false}
              className="group flex h-full items-start gap-4 rounded-panel border border-line bg-surface p-5 transition-colors hover:border-shed"
            >
              <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-control bg-manila text-shed-dark ring-1 ring-manila-edge">
                <Icon size={20} strokeWidth={1.75} aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 font-display text-h3">
                  {label}
                  <ArrowRight
                    size={16}
                    strokeWidth={2}
                    aria-hidden
                    className="text-shed opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
                  />
                </span>
                <span className="mt-0.5 block text-sm text-ink-muted">{blurb}</span>
              </span>
            </Link>
          </li>
        ))}
        <li>
          <Link
            href="/tools"
            prefetch={false}
            className="group flex h-full items-center gap-4 rounded-panel border border-dashed border-line-strong/70 bg-paper p-5 transition-colors hover:border-shed"
          >
            <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-control bg-shed text-white">
              <LayoutGrid size={20} strokeWidth={1.75} aria-hidden />
            </span>
            <span className="flex items-center gap-1.5 font-display text-h3 text-shed">
              Browse everything
              <ArrowRight size={16} strokeWidth={2} aria-hidden />
            </span>
          </Link>
        </li>
      </ul>
    </LandingSection>
  );
}
