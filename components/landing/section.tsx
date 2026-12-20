import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// A landing page band: full-width background, content in the page column, and room under the
// sticky header when reached through an anchor link.
export function LandingSection({
  id,
  title,
  intro,
  tone = "paper",
  children,
}: {
  id: string;
  title: string;
  intro?: string;
  tone?: "paper" | "surface";
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={cn(
        "scroll-mt-16 border-t border-line",
        tone === "surface" ? "bg-surface" : "bg-paper",
      )}
    >
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
        <h2 id={`${id}-title`} className="text-[1.625rem] leading-tight font-bold lg:text-[2rem]">
          {title}
        </h2>
        {intro ? <p className="mt-2 max-w-[60ch] text-lg text-ink-muted">{intro}</p> : null}
        <div className="mt-8 lg:mt-10">{children}</div>
      </div>
    </section>
  );
}
