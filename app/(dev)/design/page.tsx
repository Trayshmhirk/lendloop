import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Plus, Wrench } from "lucide-react";
import { TrustedBadge } from "@/components/trusted-badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import { Skeleton } from "@/components/skeletons";
import { StatusBadge, type Status } from "@/components/status-badge";
import { TagGrid } from "@/components/tag-grid";
import { ToolTag } from "@/components/tool-tag";

export const metadata: Metadata = { title: "Design check", robots: { index: false } };

const STATUSES: Status[] = [
  "available",
  "on_loan",
  "overdue",
  "returned",
  "removed",
  "pending",
  "approved",
  "declined",
  "cancelled",
];

// A local-only page for checking the shared components against the design system. It is not
// served in production builds.
export default function DesignCheckPage() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <main id="main" className="mx-auto w-full max-w-6xl space-y-12 px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="text-h1">Design check</h1>

      <section className="space-y-4">
        <h2 className="text-h2">Tool tags</h2>
        <TagGrid>
          <ToolTag
            name={
              <a href="#" className="hover:underline">
                Cordless drill
              </a>
            }
            category="Power tools"
            details={
              <>
                <p>Good condition</p>
                <p className="flex flex-wrap items-center gap-2">
                  Lent by Ada
                  <TrustedBadge />
                </p>
              </>
            }
            footer={
              <>
                <StatusBadge status="available" />
                <Button variant="ghost" size="inline">
                  Request to borrow
                </Button>
              </>
            }
          />
          <ToolTag
            name="Extension ladder"
            category="Hand tools"
            details={<p>Fair condition · With Tunde until 20 Dec</p>}
            footer={<StatusBadge status="on_loan" />}
          />
          <ToolTag
            name="Two-person tent"
            category="Camping"
            footer={
              <Button variant="ghost" size="inline">
                Sign in to borrow
              </Button>
            }
          />
          <ToolTag
            name="Hedge trimmer"
            category="Garden"
            removed
            footer={<StatusBadge status="removed" />}
          />
        </TagGrid>
      </section>

      <section className="space-y-4">
        <h2 className="text-h2">Statuses</h2>
        <div className="flex flex-wrap gap-2">
          {STATUSES.map((s) => (
            <StatusBadge key={s} status={s} />
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-h2">Buttons</h2>
        <div className="flex flex-wrap items-center gap-3">
          <Button icon={<Plus aria-hidden />}>List a tool</Button>
          <Button variant="secondary">Cancel</Button>
          <Button variant="ghost">View details</Button>
          <Button variant="danger">Delete listing</Button>
          <Button loading>Send request</Button>
          <Button disabled>Approve</Button>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-h2">Empty state and skeleton</h2>
        <EmptyState
          icon={Wrench}
          title="No tools here yet."
          description="When neighbours list tools, they'll hang here."
          action={<Button icon={<Plus aria-hidden />}>List a tool</Button>}
        />
        <div className="space-y-2">
          <Skeleton className="h-6 w-64" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>
      </section>
    </main>
  );
}
