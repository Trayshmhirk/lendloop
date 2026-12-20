import { cn } from "@/lib/utils";

// The pegboard grid (§6.4): 1 column, 2 from 640px, 3 from 1024px, 4 from 1280px, 20px gap.
export function TagGrid({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "pegboard grid grid-cols-1 gap-5 rounded-panel p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-3 xl:grid-cols-4",
        className,
      )}
    >
      {children}
    </div>
  );
}
