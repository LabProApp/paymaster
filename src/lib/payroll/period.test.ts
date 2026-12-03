import { describe, expect, it } from "vitest";
import { daysInMonth, defaultPaidDays, financialYearForPeriod } from "./period";

describe("daysInMonth", () => {
  it("knows February in a leap year has 29 days", () => {
    expect(daysInMonth("2028-02")).toBe(29);
  });
  it("knows February in a non-leap year has 28 days", () => {
    expect(daysInMonth("2026-02")).toBe(28);
  });
  it("knows April has 30 days", () => {
    expect(daysInMonth("2026-04")).toBe(30);
  });
});

describe("financialYearForPeriod", () => {
  it("labels April (start of Indian FY) as the start year", () => {
    expect(financialYearForPeriod("2026-04", 4)).toBe("2026-27");
  });
  it("labels March as belonging to the prior year's FY", () => {
    expect(financialYearForPeriod("2027-03", 4)).toBe("2026-27");
  });
});

describe("defaultPaidDays", () => {
  it("pays the full month for an employee active throughout", () => {
    expect(defaultPaidDays("2026-04", "2020-01-01", null)).toBe(30);
  });

  it("clips to joining date mid-month", () => {
    // Joined 16 Apr 2026: paid for 16th through 30th = 15 days.
    expect(defaultPaidDays("2026-04", "2026-04-16", null)).toBe(15);
  });

  it("clips to exit date mid-month", () => {
    // Exited 10 Apr 2026: paid for 1st through 10th = 10 days.
    expect(defaultPaidDays("2026-04", "2020-01-01", "2026-04-10")).toBe(10);
  });

  it("returns 0 for an employee who joined after the period ended", () => {
    expect(defaultPaidDays("2026-04", "2026-05-01", null)).toBe(0);
  });

  it("returns 0 for an employee who exited before the period started", () => {
    expect(defaultPaidDays("2026-04", "2020-01-01", "2026-03-15")).toBe(0);
  });
});
