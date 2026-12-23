import Link from "next/link";
import { SearchX } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";

// Design system §8.6, inside the app: the app's own header is already on screen, so this page
// brings none (the root not-found page, for addresses outside the app, has the logo).
export default function AppNotFound() {
  return (
    <>
      <h1 className="sr-only">Page not found</h1>
      <EmptyState
        icon={SearchX}
        title="That tool isn't on the board anymore."
        description="It may have been removed by its owner."
        action={
          <Link href="/tools" className={buttonVariants({ variant: "secondary" })}>
            Browse tools
          </Link>
        }
      />
    </>
  );
}
