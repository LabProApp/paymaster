/** Masks sensitive identifiers for display in listings, logs, and exports. */

export function maskPan(pan: string | null | undefined): string {
  if (!pan || pan.length < 10) return "—";
  return `${pan.slice(0, 2)}XXXXX${pan.slice(-3)}`;
}

export function maskAccountNumber(accountNumber: string | null | undefined): string {
  if (!accountNumber) return "—";
  const visible = accountNumber.slice(-4);
  return `${"X".repeat(Math.max(accountNumber.length - 4, 4))}${visible}`;
}

export function maskMobile(mobile: string | null | undefined): string {
  if (!mobile || mobile.length < 4) return "—";
  return `${"X".repeat(mobile.length - 4)}${mobile.slice(-4)}`;
}
