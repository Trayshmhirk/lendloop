import { DAY, startOfUtcDay } from "@/convex/lib/dates";

/*
 * Dates in the interface (decision D18). A loan date is a calendar day, stored as midnight UTC
 * of that day, so it is formatted in UTC: "24 Dec" reads "24 Dec" everywhere. Moments (when a
 * request was sent) are formatted in the viewer's own time zone.
 */

const dayFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const dayFormatWithYear = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/** "2026-12-24" (a date input's value) → midnight UTC of that day, or null if it isn't a date. */
export function dateInputToUtc(value: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  const ms = Date.UTC(year, month - 1, day);
  // Date.UTC rolls 31 Feb over into March; refuse that instead.
  return new Date(ms).getUTCDate() === day ? ms : null;
}

/** The viewer's own today as a date input value, for the From field's `min`. */
export function localTodayInput(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Days in an inclusive range: 22 to 24 Dec is 3. */
export function daysInclusive(startDate: number, endDate: number): number {
  return Math.round((endDate - startDate) / DAY) + 1;
}

function sameUtcYear(a: number, b: number) {
  return new Date(a).getUTCFullYear() === new Date(b).getUTCFullYear();
}

/** "24 Dec", or "24 Dec 2027" outside the current year (§12). */
export function formatDay(day: number, now = Date.now()): string {
  return (sameUtcYear(day, now) ? dayFormat : dayFormatWithYear).format(day);
}

/** "22–24 Dec (3 days)", "30 Dec – 2 Jan (4 days)", "24 Dec (1 day)". */
export function formatRange(startDate: number, endDate: number, now = Date.now()): string {
  const days = daysInclusive(startDate, endDate);
  const count = `(${days} ${days === 1 ? "day" : "days"})`;
  if (days === 1) return `${formatDay(startDate, now)} ${count}`;

  const start = new Date(startDate);
  const end = new Date(endDate);
  const sameMonth =
    start.getUTCFullYear() === end.getUTCFullYear() && start.getUTCMonth() === end.getUTCMonth();
  if (sameMonth) {
    return `${start.getUTCDate()}–${formatDay(endDate, now)} ${count}`;
  }
  return `${formatDay(startDate, now)} – ${formatDay(endDate, now)} ${count}`;
}

/** Whole days a loan is past its due date, counted in UTC like the overdue rule. */
export function daysOverdue(dueDate: number, now = Date.now()): number {
  return Math.max(0, Math.round((startOfUtcDay(now) - dueDate) / DAY));
}

const momentFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });

/** A moment (when something happened) as a day in the viewer's own time zone: "21 Dec". */
export function formatMoment(ms: number): string {
  return momentFormat.format(ms);
}
