import type { ReactNode } from "react";

// One <h1> per page, with the page's primary action beside it on wide screens (§5).
export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4 lg:mb-8">
      <div>
        <h1 className="text-[1.625rem] leading-[1.15] font-[650] lg:text-h1">{title}</h1>
        {description ? <p className="mt-1 max-w-[70ch] text-ink-muted">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}
