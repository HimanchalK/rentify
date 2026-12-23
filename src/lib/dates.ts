// Rental dates are plain calendar dates ("2026-12-01"), not timestamps, so there is no
// time zone to get wrong. Both ends are inclusive: 1 Dec to 3 Dec is three days.

// Rentify runs in Nepal, so "today" is always Nepal's date, whatever time zone the server or
// the browser is set to. On a UTC server, the server's own date is a day behind until 05:45.
const TIME_ZONE = "Asia/Kathmandu";

export function todayISO(): string {
  // The Swedish locale ("sv-SE") writes dates as YYYY-MM-DD, the format we store.
  return new Date().toLocaleDateString("sv-SE", { timeZone: TIME_ZONE });
}

// Today plus (or minus) a number of days, e.g. daysFromToday(-1) is yesterday.
export function daysFromToday(days: number): string {
  const date = new Date(`${todayISO()}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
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

// A short range for buttons and labels: "27 Dec", "27 to 29 Dec" or "30 Dec to 2 Jan".
export function formatDateRange(from: string, to: string): string {
  const parts = (iso: string) => {
    const date = new Date(`${iso}T00:00:00Z`);
    return { day: date.getUTCDate(), month: date.toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" }) };
  };
  const [a, b] = [parts(from), parts(to)];
  if (from === to) return `${a.day} ${a.month}`;
  return from.slice(0, 7) === to.slice(0, 7)
    ? `${a.day} to ${b.day} ${b.month}`
    : `${a.day} ${a.month} to ${b.day} ${b.month}`;
}

// Timestamps (submitted, handed over, settled) in Nepal time, in the same
// "19 Nov 2026, 18:48" style everywhere instead of the browser's default locale.
export function formatDateTime(value: Date): string {
  return value.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: TIME_ZONE });
}

// BR-17: a request nobody answered in time. Worked out like overdue, never stored.
export function isExpired(status: string, startDate: string): boolean {
  return status === "pending" && startDate < todayISO();
}

// BR-16: overdue is worked out, never stored. A booking is overdue when it is still
// active and its end date has passed.
export function isOverdue(status: string, endDate: string): boolean {
  return status === "active" && endDate < todayISO();
}
