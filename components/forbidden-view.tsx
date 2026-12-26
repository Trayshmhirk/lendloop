import Link from "next/link";
import { Lock } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";

// The 403 view, for pages a signed-in neighbour isn't allowed to see.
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
