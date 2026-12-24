import { CalendarDays } from "lucide-react";
import { formatRange } from "@/lib/dates";

/** A loan's dates as a neutral badge with a calendar: "22–24 Dec · 3 days". */
export function DateBadge({ startDate, endDate }: { startDate: number; endDate: number }) {
  return (
    <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-status-neutral-bg px-2.5 text-sm leading-none font-bold whitespace-nowrap text-ink">
      <CalendarDays size={14} strokeWidth={2} aria-hidden />
      {formatRange(startDate, endDate)}
    </span>
  );
}
