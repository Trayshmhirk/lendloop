import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

// Design system §7: left-aligned in a dashed panel, one icon, one heading, one sentence, one action.
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-panel border border-dashed border-line-strong/60 bg-surface p-6 sm:p-8">
      <Icon size={40} strokeWidth={1.5} className="text-ink-muted" aria-hidden />
      <h2 className="mt-4 text-h2">{title}</h2>
      {description ? <p className="mt-1 max-w-[70ch] text-ink-muted">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
