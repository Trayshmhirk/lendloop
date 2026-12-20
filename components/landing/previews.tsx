import { BellRing } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { StatusBadge } from "@/components/status-badge";
import { ToolTag } from "@/components/tool-tag";
import { TrustedBadge } from "@/components/trusted-badge";
import { cn } from "@/lib/utils";

/*
 * Previews of the real app, built from its own components with example content. They sit
 * inside aria-hidden containers, so nothing here may be focusable: actions are styled spans,
 * never buttons or links.
 */

function FakeButton({
  variant,
  children,
}: {
  variant: "primary" | "secondary" | "ghost";
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        buttonVariants({ variant, size: variant === "ghost" ? "inline" : "dense" }),
        "pointer-events-none",
      )}
    >
      {children}
    </span>
  );
}

/** A tool as a signed-in neighbour sees it: condition, lender's first name, trust, status. */
export function NeighbourTagPreview({ className }: { className?: string }) {
  return (
    <ToolTag
      className={className}
      name="Cordless drill"
      category="Power tools"
      details={
        <>
          <p>Good condition</p>
          <p className="flex flex-wrap items-center gap-2">
            Lent by Ada <TrustedBadge />
          </p>
        </>
      }
      footer={
        <>
          <StatusBadge status="available" />
          <FakeButton variant="ghost">Request to borrow</FakeButton>
        </>
      }
    />
  );
}

/** The same tool as a visitor sees it on the public page: name and category only. */
export function VisitorTagPreview({ className }: { className?: string }) {
  return (
    <ToolTag
      className={className}
      name="Cordless drill"
      category="Power tools"
      footer={<FakeButton variant="ghost">Sign in to borrow</FakeButton>}
    />
  );
}

/** An incoming request as the lender sees it on the Requests page. */
export function RequestCardPreview({ className }: { className?: string }) {
  return (
    <div className={cn("rounded-panel border border-line bg-surface p-4 shadow-dialog", className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="font-display text-h3">Cordless drill</p>
        <StatusBadge status="pending" />
      </div>
      <p className="mt-1 text-sm text-ink-muted">Tunde wants it Sat to Wed (5 days)</p>
      <p className="mt-2 text-sm italic">&ldquo;Putting up shelves this weekend.&rdquo;</p>
      <div className="mt-4 flex justify-end gap-2">
        <FakeButton variant="secondary">Decline</FakeButton>
        <FakeButton variant="primary">Approve</FakeButton>
      </div>
    </div>
  );
}

/** The toast a borrower sees when a reminder goes out. */
export function ReminderToastPreview({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-panel bg-ink p-3 text-sm text-white shadow-dialog",
        className,
      )}
    >
      <BellRing size={18} className="mt-0.5 shrink-0" />
      <p>
        <span className="font-bold">Reminder:</span> the drill is due back tomorrow.
      </p>
    </div>
  );
}
