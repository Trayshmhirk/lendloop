import { describe, expect, it } from "vitest";
import { loanDatesProblem } from "@/convex/lib/dates";
import {
  dateInputToUtc,
  daysAgoPhrase,
  daysInclusive,
  daysOverdue,
  formatDay,
  formatRange,
  formatWhen,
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
    expect(formatRange(day(12, 22), day(12, 24), now)).toBe("22–24 Dec · 3 days");
    expect(formatRange(day(12, 24), day(12, 24), now)).toBe("24 Dec · 1 day");
    expect(formatRange(day(12, 30), day(1, 2, 2027), now)).toBe("30 Dec – 2 Jan 2027 · 4 days");
    expect(daysInclusive(day(12, 22), day(12, 24))).toBe(3);
  });

  it("counts whole days overdue", () => {
    expect(daysOverdue(day(12, 18), now)).toBe(3);
    expect(daysOverdue(day(12, 21), now)).toBe(0);
    expect(daysOverdue(day(12, 25), now)).toBe(0);
  });
});

describe("moments in the activity timeline", () => {
  // Built in the machine's own time zone, like the helpers read them.
  const local = (date: number, hour: number, minute = 0) =>
    new Date(2026, 11, date, hour, minute).getTime();
  const at = local(26, 15, 0);

  it("always shows the time, after today, yesterday or how many days ago", () => {
    expect(formatWhen(at - 20 * 1000, at)).toBe("Today · 14:59");
    expect(formatWhen(local(26, 9, 5), at)).toBe("Today · 09:05");
    expect(formatWhen(local(25, 23, 30), at)).toBe("Yesterday · 23:30");
    expect(formatWhen(local(20, 10), at)).toBe("6 days ago · 10:00");
  });

  it("shows the date and time from a week back, with the year when it's another year", () => {
    expect(formatWhen(local(19, 14, 5), at)).toBe("19 Dec, 14:05");
    expect(formatWhen(new Date(2025, 11, 12, 8, 30).getTime(), at)).toBe("12 Dec 2025, 08:30");
  });

  it("phrases how long ago a reminder went", () => {
    expect(daysAgoPhrase(local(26, 9), at)).toBe("today");
    expect(daysAgoPhrase(local(25, 9), at)).toBe("yesterday");
    expect(daysAgoPhrase(local(23, 9), at)).toBe("3 days ago");
  });
});
