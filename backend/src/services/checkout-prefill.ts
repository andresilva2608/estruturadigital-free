import crypto from 'crypto';
import type { Firestore } from 'firebase-admin/firestore';

export interface CheckoutScope { companyId: string; projectId: string; productId: string; offerId: string }

export function matchesCheckoutScope(value: Partial<CheckoutScope>, scope: CheckoutScope): boolean {
  return value.companyId === scope.companyId && value.projectId === scope.projectId
    && value.productId === scope.productId && value.offerId === scope.offerId;
}

/** A scoped bearer link can prefill this checkout only; it never creates a login session. */
export async function createRenewalCheckoutLink(db: Firestore, params: CheckoutScope & {
  customerId: string; baseUrl: string;
}): Promise<string> {
  const token = crypto.randomBytes(32).toString('base64url');
  const hash = crypto.createHash('sha256').update(token).digest('hex');
  await db.collection('checkout_prefill_tokens').doc(hash).set({
    companyId: params.companyId, projectId: params.projectId, productId: params.productId,
    offerId: params.offerId, customerId: params.customerId,
    expiresAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
    createdAt: new Date().toISOString(),
  });
  // Fragment is never sent in HTTP requests/referrers. The checkout removes it before tracking.
  return `${params.baseUrl.replace(/\/$/, '')}/checkout/${params.offerId}#renewal=${token}`;
}

export async function getRenewalCheckoutCustomerId(db: Firestore, token: unknown, scope: CheckoutScope): Promise<string | null> {
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const hash = crypto.createHash('sha256').update(token).digest('hex');
  const doc = await db.collection('checkout_prefill_tokens').doc(hash).get();
  const grant = doc.data();
  if (!grant || !matchesCheckoutScope(grant, scope)
    || !(new Date(grant.expiresAt).getTime() > Date.now()) || typeof grant.customerId !== 'string') return null;
  return grant.customerId;
}
