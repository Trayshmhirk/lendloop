import Link from "next/link";
import { SearchX } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import { Logo } from "@/components/site/logo";

// Any address that doesn't exist: the logo, the not-found message and a way back to Browse.
export default function NotFound() {
  return (
    <>
      <header className="mx-auto flex h-16 w-full max-w-6xl items-center px-4 sm:px-6 lg:px-8">
        <Logo />
      </header>
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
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
      </main>
    </>
  );
}
