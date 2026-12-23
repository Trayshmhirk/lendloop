import { describe, expect, it } from "vitest";
import { loanDatesProblem } from "@/convex/lib/dates";
import {
  dateInputToUtc,
  daysInclusive,
  daysOverdue,
  formatDay,
  formatRange,
  localTodayInput,
} from "@/lib/dates";

const now = Date.UTC(2026, 11, 21, 15, 30); // 21 Dec 2026, mid-afternoon UTC
const day = (month: number, date: number, year = 2026) => Date.UTC(year, month - 1, date);

describe("date inputs", () => {
  it("turns a chosen calendar day into midnight UTC of that day", () => {
    expect(dateInputToUtc("2026-12-24")).toBe(day(12, 24));
  });

  it("refuses values that aren't real dates", () => {
    expect(dateInputToUtc("")).toBeNull();
    expect(dateInputToUtc("24/12/2026")).toBeNull();
    expect(dateInputToUtc("2026-02-31")).toBeNull();
  });

  it("gives the viewer's own today, not the UTC one", () => {
    // 23:30 local on 21 Dec is 21 Dec, whatever the UTC date is at that moment.
    expect(localTodayInput(new Date(2026, 11, 21, 23, 30))).toBe("2026-12-21");
  });

  it("agrees with the server about a chosen today and a 30-day limit", () => {
    const today = dateInputToUtc("2026-12-21")!;
    expect(loanDatesProblem(today, today + 29 * 86_400_000, now)).toBeNull();
    expect(loanDatesProblem(today, today + 30 * 86_400_000, now)).toMatch(/within 30 days/);
  });
});

describe("showing dates", () => {
  it("formats a loan day in UTC, so it never shifts a day", () => {
    expect(formatDay(day(12, 24), now)).toBe("24 Dec");
    expect(formatDay(day(1, 2, 2027), now)).toBe("2 Jan 2027");
  });

  it("formats ranges with their length", () => {
    expect(formatRange(day(12, 22), day(12, 24), now)).toBe("22–24 Dec (3 days)");
    expect(formatRange(day(12, 24), day(12, 24), now)).toBe("24 Dec (1 day)");
    expect(formatRange(day(12, 30), day(1, 2, 2027), now)).toBe("30 Dec – 2 Jan 2027 (4 days)");
    expect(daysInclusive(day(12, 22), day(12, 24))).toBe(3);
  });

  it("counts whole days overdue", () => {
    expect(daysOverdue(day(12, 18), now)).toBe(3);
    expect(daysOverdue(day(12, 21), now)).toBe(0);
    expect(daysOverdue(day(12, 25), now)).toBe(0);
  });
});
