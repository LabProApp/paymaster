import { describe, expect, it } from "vitest";
import { amountInWords } from "./number-to-words";

describe("amountInWords", () => {
  it("handles zero", () => {
    expect(amountInWords(0)).toBe("Zero Rupees Only");
  });
  it("handles a simple three-digit amount", () => {
    expect(amountInWords(500)).toBe("Five Hundred Rupees Only");
  });
  it("handles thousands", () => {
    expect(amountInWords(45_230)).toBe("Forty Five Thousand Two Hundred Thirty Rupees Only");
  });
  it("handles lakhs", () => {
    expect(amountInWords(12_34_567)).toBe("Twelve Lakh Thirty Four Thousand Five Hundred Sixty Seven Rupees Only");
  });
  it("handles crores", () => {
    expect(amountInWords(1_00_00_000)).toBe("One Crore Rupees Only");
  });
  it("includes paise when present", () => {
    expect(amountInWords(1000.5)).toBe("One Thousand Rupees and Fifty Paise Only");
  });
});
