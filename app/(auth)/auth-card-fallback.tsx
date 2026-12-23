import { LoadingFallback, Skeleton } from "@/components/skeletons";

export function AuthCardFallback() {
  return (
    <LoadingFallback label="Loading sign-in">
      <Skeleton className="h-112 w-100 max-w-[calc(100vw-2rem)] rounded-dialog" />
    </LoadingFallback>
  );
}
