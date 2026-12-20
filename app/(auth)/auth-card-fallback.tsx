import { DelayedFallback, Skeleton } from "@/components/skeletons";

export function AuthCardFallback() {
  return (
    <DelayedFallback label="Loading sign-in">
      <Skeleton className="h-[28rem] w-[25rem] max-w-[calc(100vw-2rem)] rounded-dialog" />
    </DelayedFallback>
  );
}
