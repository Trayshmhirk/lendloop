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
 * What's wrong with a requested loan's dates, or null if nothing. The request form shows the
 * same answer before sending, so the two can't disagree. The start may be yesterday in UTC:
 * someone west of UTC choosing their own today in the evening is already on tomorrow's UTC
 * date, and shouldn't be refused.
 */
export function loanDatesProblem(startDate: number, endDate: number, now: number): string | null {
  if (!isWholeUtcDay(startDate) || !isWholeUtcDay(endDate)) {
    return INVALID_DATES;
  }
  const today = startOfUtcDay(now);
  if (startDate < today - DAY) {
    return "The start date can't be in the past.";
  }
  if (startDate > today + MAX_DAYS_AHEAD * DAY) {
    return "Requests can start up to a year from today.";
  }
  if (endDate < startDate || (endDate - startDate) / DAY + 1 > MAX_LOAN_DAYS) {
    return INVALID_DATES;
  }
  return null;
}

/** Refuses a requested loan whose dates break the rules above. */
export function checkLoanDates(startDate: number, endDate: number, now: number): void {
  const problem = loanDatesProblem(startDate, endDate, now);
  if (problem) {
    throw appError("INVALID", problem);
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
