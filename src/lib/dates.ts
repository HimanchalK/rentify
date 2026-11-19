// Rental dates are plain calendar dates ("2026-12-01"), not timestamps, so there is no
// time zone to get wrong. Both ends are inclusive: 1 Dec to 3 Dec is three days.

// The calendar date as seen on this machine's clock. toISOString() would give the UTC
// date instead, which in Nepal (UTC+5:45) is still "yesterday" until 05:45 in the morning.
export function toLocalISO(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function todayISO(): string {
  return toLocalISO(new Date());
}

// Today plus (or minus) a number of days, e.g. daysFromToday(-1) is yesterday.
export function daysFromToday(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return toLocalISO(date);
}

export function countDays(start: string, end: string): number {
  const ms = Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`);
  return Math.round(ms / 86_400_000) + 1;
}

// BR-4: the price is worked out once, when the request is made, and stored on the
// booking. Changing the item's price later must not change bookings already made.
export function totalPrice(pricePerDay: string | number, start: string, end: string): number {
  return Number(pricePerDay) * countDays(start, end);
}

export function formatDate(value: string | Date): string {
  const date = typeof value === "string" ? new Date(`${value}T00:00:00Z`) : value;
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

// Timestamps (submitted, handed over, settled) in this machine's local time, in the same
// "19 Nov 2026, 18:48" style everywhere instead of the browser's default locale.
export function formatDateTime(value: Date): string {
  return value.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
}

// BR-16: overdue is worked out, never stored. A booking is overdue when it is still
// active and its end date has passed.
export function isOverdue(status: string, endDate: string): boolean {
  return status === "active" && endDate < todayISO();
}
