/**
 * Simplified statutory caps for common Chapter VI-A sections (old regime
 * only). Real limits vary by circumstance the application doesn't model —
 * 80D depends on the taxpayer's and parents' ages (senior citizen limits are
 * higher), 80G depends on the donee's qualifying percentage (50%/100%, with
 * or without a further qualifying-income cap), and 80E/80EEA have duration
 * and loan-type conditions. These caps are a reasonable default, not a
 * substitute for a tax professional's sign-off — see the "unsupported
 * scenarios" list in the README.
 */
export const SECTION_CAPS: Record<string, number | null> = {
  "80C": 150_000,
  "80CCD1B": 50_000, // additional NPS self-contribution, over and above 80C
  "80D": 25_000,
  "80E": null, // no cap; full interest is deductible
  "80G": null, // simplified: full declared amount, not the actual donee-dependent cap
  "80TTA": 10_000,
};

export const SUPPORTED_SECTIONS = Object.keys(SECTION_CAPS);

export function applySectionCap(sectionCode: string, amount: number): number {
  const cap = SECTION_CAPS[sectionCode];
  if (cap === undefined) return amount; // unknown section: no cap applied, flagged elsewhere as unsupported
  if (cap === null) return amount;
  return Math.min(amount, cap);
}
