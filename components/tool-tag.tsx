import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type ToolTagProps = {
  name: ReactNode;
  category: string;
  /** Condition, lender and anything else shown above the perforation. */
  details?: ReactNode;
  /** Status badge and action, shown below the perforation. */
  footer?: ReactNode;
  removed?: boolean;
  className?: string;
};

/**
 * The signature element (design system §6): a manila loan tag with a notched corner, a punched
 * hole, a string loop and a perforated footer. Pure CSS and one decorative SVG, no images.
 *
 * The tag itself is not a link: the name and the action inside it are the interactive parts.
 * It is an <article> so a grid of tags reads as a list of items to assistive technology.
 */
export function ToolTag({ name, category, details, footer, removed, className }: ToolTagProps) {
  return (
    <article
      className={cn(
        "group/tag relative pt-5 transition-transform duration-150 ease-out",
        "pointer-fine:hover:-translate-y-0.5 pointer-fine:hover:-rotate-[0.6deg]",
        "motion-reduce:pointer-fine:hover:translate-y-0 motion-reduce:pointer-fine:hover:rotate-0",
        removed && "opacity-60",
        className,
      )}
    >
      <TagString />
      {/* clip-path also clips borders and shadows, so the edge and shadow live on wrappers. */}
      <div className="rounded-tag shadow-tag transition-shadow duration-150 group-hover/tag:shadow-[0_2px_0_rgb(29_43_51/0.08),0_14px_22px_-12px_rgb(29_43_51/0.3)]">
        <div className="tag-notch rounded-tag bg-manila-edge p-px">
          <div className="tag-notch-inner rounded-[5px] bg-manila p-4 pt-10">
            <span
              aria-hidden
              className="absolute top-[calc(1.25rem+17px)] left-[17px] size-3.5 rounded-full bg-paper ring-1 ring-manila-edge"
            />
            <h3 className="text-h3 text-ink">{name}</h3>
            <p className="mt-1 text-tiny font-bold text-ink-muted">{category}</p>
            {details ? (
              <div className="mt-3 space-y-1 text-sm text-ink-muted">{details}</div>
            ) : null}
            {footer ? (
              <div className="mt-4 flex min-h-11 flex-wrap items-center justify-between gap-2 border-t-[1.5px] border-dashed border-manila-edge pt-3">
                {footer}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </article>
  );
}

function TagString() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 40 44"
      className="pointer-events-none absolute top-0 left-2.5 h-11 w-10 text-manila-edge"
      fill="none"
    >
      <path
        d="M13 42 C 9 30, 6 16, 14 6 C 20 -1, 30 2, 32 10"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
