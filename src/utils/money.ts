/** 12500 becomes ₹12,500. */
export function formatRupees(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}

/** -500 becomes −₹500. */
export const signedRupees = (amount: number) =>
  amount < 0 ? `−${formatRupees(-amount)}` : formatRupees(amount);

/** For chart scales: 12500 becomes ₹12.5K and 250000 becomes ₹2.5L. */
export function shortRupees(amount: number): string {
  if (amount >= 1_00_000) return `₹${Number((amount / 1_00_000).toFixed(1))}L`;
  if (amount >= 1_000) return `₹${Number((amount / 1_000).toFixed(1))}K`;
  return `₹${amount}`;
}
