import Link from "next/link";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

export function ClosingCta() {
  return (
    <section aria-labelledby="cta-title" className="bg-shed text-white">
      <div className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-4 py-14 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8 lg:py-16">
        <div>
          <h2 id="cta-title" className="text-[1.75rem] leading-tight font-bold lg:text-h1">
            Got a drill gathering dust?
          </h2>
          <p className="mt-2 max-w-[52ch] text-lg text-white/85">
            List it in a minute and help a neighbour finish their weekend job.
          </p>
        </div>
        <Link
          href="/my/listings"
          prefetch={false}
          className={cn(
            buttonVariants({ variant: "secondary" }),
            "border-white focus-visible:outline-white",
          )}
        >
          List your first tool
        </Link>
      </div>
    </section>
  );
}
