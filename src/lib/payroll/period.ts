/** Helpers for the calendar-month payroll period. LOP/attendance import is
 * not built in Phase 2 — paidDays defaults to the full month, clipped for
 * mid-month joining or exit, and can be edited manually per employee on a
 * run before calculating. */

export function daysInMonth(periodMonth: string): number {
  const [year, month] = periodMonth.split("-").map(Number);
  return new Date(year, month, 0).getDate();
}

export function financialYearForPeriod(periodMonth: string, fyStartMonth: number): string {
  const [year, month] = periodMonth.split("-").map(Number);
  const startYear = month >= fyStartMonth ? year : year - 1;
  return `${startYear}-${String((startYear + 1) % 100).padStart(2, "0")}`;
}

/**
 * Default paid days for an employee in a period, clipped by joining/exit
 * dates that fall inside the month. Returns 0 if the employee wasn't active
 * at all during the period.
 */
function parseLocalDate(isoDate: string): Date {
  // new Date("YYYY-MM-DD") parses as UTC midnight, which shifts a day in
  // timezones behind UTC when compared against locally-constructed dates;
  // parsing the components directly keeps everything in local time.
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function defaultPaidDays(periodMonth: string, dateOfJoining: string, dateOfExit: string | null): number {
  const totalDays = daysInMonth(periodMonth);
  const [year, month] = periodMonth.split("-").map(Number);
  const periodStart = new Date(year, month - 1, 1);
  const periodEnd = new Date(year, month - 1, totalDays);

  const joining = parseLocalDate(dateOfJoining);
  const exit = dateOfExit ? parseLocalDate(dateOfExit) : null;

  const effectiveStart = joining > periodStart ? joining : periodStart;
  const effectiveEnd = exit && exit < periodEnd ? exit : periodEnd;

  if (effectiveStart > effectiveEnd) return 0;

  const diffDays = Math.floor((effectiveEnd.getTime() - effectiveStart.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  return Math.max(0, Math.min(diffDays, totalDays));
}

export function formatPeriodLabel(periodMonth: string): string {
  const [year, month] = periodMonth.split("-").map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
}
