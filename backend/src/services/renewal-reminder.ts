export const RENEWAL_REMINDER_DAYS = 3;

/** Paid, manually renewed access: warn before expiry and keep the link after it. */
export function needsRenewalReminder(enrollment: {
  status?: string;
  trial?: boolean;
  autoRenew?: boolean;
  expiresAt?: string | null;
}, now = Date.now()): boolean {
  if (!['active', 'expired'].includes(enrollment.status || '') || enrollment.trial === true
    || enrollment.autoRenew !== false || !enrollment.expiresAt) return false;
  const expiry = new Date(enrollment.expiresAt).getTime();
  return Number.isFinite(expiry) && expiry <= now + RENEWAL_REMINDER_DAYS * 86_400_000;
}
