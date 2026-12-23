import { cn } from "@/lib/utils";
import { TagGrid } from "@/components/tag-grid";

/*
 * Skeletons per the design system: the final shape, flat #E7ECEA, no shimmer. They show
 * straight away: a blank gap before them read as broken. Lists keep their
 * current rows while new ones load, so skeletons appear only when there is nothing to show.
 */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("rounded-control bg-status-neutral-bg", className)} />;
}

export function LoadingFallback({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="status">
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

export function TagGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <LoadingFallback label="Loading tools">
      <TagGrid>
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="pt-5">
            <Skeleton className="h-48 rounded-tag" />
          </div>
        ))}
      </TagGrid>
    </LoadingFallback>
  );
}
