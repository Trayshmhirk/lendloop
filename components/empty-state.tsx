import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/*
 * An empty state: left-aligned in a dashed panel, a heading, one sentence and one action. Lists
 * show an outline of a tool tag, waiting to be filled; error pages (not found, no access) pass
 * an icon instead, since there is nothing to fill.
 */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-panel border border-dashed border-line-strong/60 bg-surface p-6 sm:p-8">
      {Icon ? (
        <Icon size={40} strokeWidth={1.5} className="text-ink-muted" aria-hidden />
      ) : (
        <TagOutline />
      )}
      <h2 className="mt-4 text-h2">{title}</h2>
      {description ? <p className="mt-1 max-w-[70ch] text-ink-muted">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

/** A dashed outline of the tool tag: notched corner, punched hole and string. Decorative. */
function TagOutline() {
  return (
    <div aria-hidden className="relative mt-3 h-18 w-26">
      <svg viewBox="0 0 104 72" fill="none" className="absolute inset-0 h-full w-full">
        <path
          d="M6.75 0.75 H 88.25 L 103.25 15.75 V 65.25 a 6 6 0 0 1 -6 6 H 6.75 a 6 6 0 0 1 -6 -6 V 6.75 a 6 6 0 0 1 6 -6 Z"
          className="fill-manila/40 stroke-manila-edge"
          strokeWidth="1.5"
          strokeDasharray="5 4"
        />
        <circle
          cx="17"
          cy="17"
          r="6"
          className="fill-surface stroke-manila-edge"
          strokeWidth="1.5"
        />
      </svg>
      <svg
        viewBox="0 0 40 44"
        fill="none"
        className="absolute -top-6 left-1 h-11 w-10 text-manila-edge"
      >
        <path
          d="M13 42 C 9 30, 6 16, 14 6 C 20 -1, 30 2, 32 10"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeDasharray="3 3"
        />
      </svg>
    </div>
  );
}
