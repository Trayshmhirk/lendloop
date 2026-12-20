import {
  AlertTriangle,
  Ban,
  Check,
  CircleCheck,
  Clock,
  Hourglass,
  MinusCircle,
  Undo2,
  X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type Status =
  | "available"
  | "on_loan"
  | "overdue"
  | "returned"
  | "removed"
  | "pending"
  | "approved"
  | "declined"
  | "cancelled";

// Design system §2: every status has a colour, an icon and a word; never colour alone.
const STATUS: Record<Status, { label: string; icon: LucideIcon; className: string }> = {
  available: {
    label: "Available",
    icon: CircleCheck,
    className: "bg-status-available-bg text-status-available-fg",
  },
  on_loan: { label: "On loan", icon: Clock, className: "bg-status-loan-bg text-status-loan-fg" },
  overdue: {
    label: "Overdue",
    icon: AlertTriangle,
    className: "bg-status-overdue-bg text-status-overdue-fg",
  },
  returned: {
    label: "Returned",
    icon: Undo2,
    className: "bg-status-neutral-bg text-status-neutral-fg",
  },
  removed: {
    label: "Removed",
    icon: Ban,
    className: "bg-status-neutral-bg text-status-neutral-fg",
  },
  pending: {
    label: "Pending",
    icon: Hourglass,
    className: "bg-status-pending-bg text-status-pending-fg",
  },
  approved: {
    label: "Approved",
    icon: Check,
    className: "bg-status-available-bg text-status-available-fg",
  },
  declined: {
    label: "Declined",
    icon: X,
    className: "bg-status-overdue-bg text-status-overdue-fg",
  },
  cancelled: {
    label: "Cancelled",
    icon: MinusCircle,
    className: "bg-status-neutral-bg text-status-neutral-fg",
  },
};

export function StatusBadge({ status, className }: { status: Status; className?: string }) {
  const { label, icon: Icon, className: tone } = STATUS[status];
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-sm leading-none font-bold",
        tone,
        className,
      )}
    >
      <Icon size={14} strokeWidth={2} aria-hidden />
      {label}
    </span>
  );
}
