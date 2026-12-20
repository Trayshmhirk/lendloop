import Link from "next/link";
import { Lock } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";

// Design system §8.6: the 403 view.
export function ForbiddenView() {
  return (
    <EmptyState
      icon={Lock}
      title="You don't have access to this page."
      description="It's only available to LendLoop admins."
      action={
        <Link href="/tools" className={buttonVariants({ variant: "secondary" })}>
          Back to tools
        </Link>
      }
    />
  );
}
