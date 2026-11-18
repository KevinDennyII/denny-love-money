import type { Account } from "@shared/schema";

export function accountReservedBalance(account: Account): number {
  return Math.max(0, parseFloat(String(account.reservedBalance ?? "0")) || 0);
}

/** Balance usable for goals / spending after keep-open minimums. */
export function accountAvailableBalance(account: Account): number {
  const current = parseFloat(String(account.currentBalance ?? "0")) || 0;
  return Math.max(0, current - accountReservedBalance(account));
}
