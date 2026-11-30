export type SubscriptionInfo = {
  workspaceName?: string;
  workspaceCode?: string;
  plan?: string;
  expiresAt?: string | null;
  status?: string;
  seatUsage?: { plan: string; used: number; limit: number | null; remaining: number | null; isAtLimit: boolean } | null;
  gstin?: string;
  billingAddress?: string;
  gstinVerificationStatus?: string;
  gstinVerifiedAt?: string | null;
  gstinLegalName?: string;
  gstinInvoiceName?: string;
} | null;

export function formatSubscriptionRemaining(expiresAt?: string | null, now = Date.now()): string {
  if (!expiresAt) return "No expiry date set";
  const expiry = new Date(expiresAt).getTime();
  if (!Number.isFinite(expiry)) return "Expiry date unavailable";

  const difference = expiry - now;
  if (difference <= 0) return "Subscription expired";

  const totalMinutes = Math.ceil(difference / 60_000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) return `${days}d ${hours}h remaining`;
  if (hours > 0) return `${hours}h ${minutes}m remaining`;
  return `${Math.max(1, minutes)}m remaining`;
}

export function isSubscriptionExpired(expiresAt?: string | null, now = Date.now()): boolean {
  if (!expiresAt) return false;
  const expiry = new Date(expiresAt).getTime();
  return Number.isFinite(expiry) && expiry <= now;
}
