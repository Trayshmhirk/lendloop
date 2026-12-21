import { appError } from "./errors";

/*
 * Loan dates are whole calendar days. The browser sends each chosen date as midnight UTC of
 * that calendar date (2026-12-24 → Date.UTC(2026, 11, 24)), so a date means the same day for
 * everyone, wherever they are. See docs/architecture/data-model.md.
 */

export const DAY = 24 * 60 * 60 * 1000;
export const MAX_LOAN_DAYS = 30;
const MAX_DAYS_AHEAD = 365;

export function startOfUtcDay(ms: number): number {
  return Math.floor(ms / DAY) * DAY;
}

export function isWholeUtcDay(ms: number): boolean {
  return Number.isSafeInteger(ms) && ms % DAY === 0;
}

const INVALID_DATES =
  "Those dates don't work. The end date must be on or after the start date, within 30 days.";

/**
 * Checks a requested loan. The start may be yesterday in UTC: someone west of UTC choosing
 * their own today in the evening is already on tomorrow's UTC date, and shouldn't be refused.
 */
export function checkLoanDates(startDate: number, endDate: number, now: number): void {
  if (!isWholeUtcDay(startDate) || !isWholeUtcDay(endDate)) {
    throw appError("INVALID", INVALID_DATES);
  }
  const today = startOfUtcDay(now);
  if (startDate < today - DAY) {
    throw appError("INVALID", "The start date can't be in the past.");
  }
  if (startDate > today + MAX_DAYS_AHEAD * DAY) {
    throw appError("INVALID", "Requests can start up to a year from today.");
  }
  if (endDate < startDate || (endDate - startDate) / DAY + 1 > MAX_LOAN_DAYS) {
    throw appError("INVALID", INVALID_DATES);
  }
}

/** Two inclusive day ranges share at least one day. */
export function rangesOverlap(
  a: { startDate: number; endDate: number },
  b: { startDate: number; endDate: number },
): boolean {
  return a.startDate <= b.endDate && b.startDate <= a.endDate;
}

/** An active loan is overdue once its due date is before the start of today, UTC. */
export function isOverdue(loan: { status: string; dueDate: number }, now: number): boolean {
  return loan.status === "active" && loan.dueDate < startOfUtcDay(now);
}
