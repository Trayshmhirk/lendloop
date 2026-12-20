import { BadgeCheck } from "lucide-react";

// Design system §7: shown next to a lender's first name when an admin has marked them trusted.
export function TrustedBadge() {
  return (
    <span className="inline-flex h-6 items-center gap-1 rounded-full bg-shed-tint px-2 text-sm font-bold text-shed">
      <BadgeCheck size={14} strokeWidth={2} aria-hidden />
      Trusted lender
    </span>
  );
}
