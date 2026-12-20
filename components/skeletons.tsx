import { cn } from "@/lib/utils";
import { TagGrid } from "@/components/tag-grid";

/*
 * Skeletons per the design system §7: the final shape, flat #E7ECEA, no shimmer, and only shown
 * after 300 ms so fast loads never flash. The delay is a CSS animation, so it works inside
 * Suspense fallbacks rendered on the server with no client JavaScript.
 */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("rounded-control bg-status-neutral-bg", className)} />;
}

export function DelayedFallback({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div
      role="status"
      className="animate-in duration-150 fill-mode-both [animation-delay:300ms] fade-in"
    >
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

export function TagGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <DelayedFallback label="Loading tools">
      <TagGrid>
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="pt-5">
            <Skeleton className="h-48 rounded-tag" />
          </div>
        ))}
      </TagGrid>
    </DelayedFallback>
  );
}
