import { afterEach, describe, expect, it, vi } from "vitest";
import { countDays, daysFromToday, formatDate, formatDateRange, formatDateTime, isExpired, isOverdue, todayISO, totalPrice } from "@/lib/dates";

describe("today's date", () => {
  const originalTz = process.env.TZ;
  afterEach(() => {
    vi.useRealTimers();
    process.env.TZ = originalTz;
  });

  // 20:00 UTC on the 19th is already 01:45 on the 20th in Nepal (UTC+5:45). The answer must
  // be the same whatever time zone the server itself is set to.
  it.each(["UTC", "America/New_York", "Asia/Kathmandu"])("is Nepal's date on a server set to %s", (serverTz) => {
    process.env.TZ = serverTz;
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-19T20:00:00Z"));
    expect(todayISO()).toBe("2026-11-20");
    expect(daysFromToday(-1)).toBe("2026-11-19");
    expect(daysFromToday(11)).toBe("2026-12-01");
    expect(formatDateTime(new Date())).toBe("20 Nov 2026, 01:45");
  });
});

describe("counting rental days", () => {
  it("counts both ends, so a single day is one day", () => {
    expect(countDays("2026-12-01", "2026-12-01")).toBe(1);
    expect(countDays("2026-12-01", "2026-12-03")).toBe(3);
  });

  it("counts across a month and a year boundary", () => {
    expect(countDays("2026-11-29", "2026-12-02")).toBe(4);
    expect(countDays("2026-12-30", "2027-01-02")).toBe(4);
  });

  it("counts across a daylight-saving change without drifting", () => {
    expect(countDays("2027-03-27", "2027-03-29")).toBe(3);
  });
});

describe("total price (BR-4)", () => {
  it("multiplies the daily price by the number of days", () => {
    expect(totalPrice(300, "2026-12-01", "2026-12-04")).toBe(1200);
    expect(totalPrice("1500", "2026-12-01", "2026-12-01")).toBe(1500);
  });
});

describe("overdue (BR-16)", () => {
  const yesterday = daysFromToday(-1);
  const tomorrow = daysFromToday(1);

  it("is true only for an active booking whose end date has passed", () => {
    expect(isOverdue("active", yesterday)).toBe(true);
    expect(isOverdue("active", tomorrow)).toBe(false);
    expect(isOverdue("active", todayISO())).toBe(false); // the last day is not late yet
  });

  it("is false for every other status, however old", () => {
    for (const status of ["pending", "approved", "completed", "cancelled", "rejected"]) {
      expect(isOverdue(status, yesterday)).toBe(false);
    }
  });
});

describe("expired request (BR-17)", () => {
  it("is true only for a pending request whose start date has passed", () => {
    expect(isExpired("pending", daysFromToday(-1))).toBe(true);
    expect(isExpired("pending", todayISO())).toBe(false);
    expect(isExpired("approved", daysFromToday(-1))).toBe(false);
  });
});

describe("formatDate", () => {
  it("formats a plain date string without shifting the day", () => {
    expect(formatDate("2026-12-01")).toBe("1 Dec 2026");
  });
});

describe("formatDateRange", () => {
  it("writes the month once when both days are in it", () => {
    expect(formatDateRange("2026-12-27", "2026-12-29")).toBe("27 to 29 Dec");
  });

  it("writes both months when the range crosses into the next one", () => {
    expect(formatDateRange("2026-12-30", "2027-01-02")).toBe("30 Dec to 2 Jan");
  });

  it("writes a single day once", () => {
    expect(formatDateRange("2026-12-27", "2026-12-27")).toBe("27 Dec");
  });
});
