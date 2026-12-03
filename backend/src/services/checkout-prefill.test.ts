import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRenewalCheckoutLink, getRenewalCheckoutCustomerId } from './checkout-prefill';

test('checkout link grants only one offer and tenant, expires and stores only the token hash', async () => {
  const docs = new Map<string, any>();
  let reads = 0;
  const db: any = { collection: () => ({ doc: (id: string) => ({
    set: async (data: any) => docs.set(id, data),
    get: async () => { reads++; return { data: () => docs.get(id) }; },
  }) }) };
  const scope = { companyId: 'c', projectId: 'p', productId: 'product', offerId: 'offer' };
  const link = new URL(await createRenewalCheckoutLink(db, { ...scope, customerId: 'student', baseUrl: 'https://example.test/' }));
  const token = new URLSearchParams(link.hash.slice(1)).get('renewal')!;
  assert.equal(link.pathname, '/checkout/offer');
  assert.equal(link.search, '');
  assert.equal(token.length, 43);
  assert.equal(JSON.stringify([...docs]).includes(token), false);
  assert.equal(await getRenewalCheckoutCustomerId(db, token, scope), 'student');
  for (const field of ['companyId', 'projectId', 'productId', 'offerId']) {
    assert.equal(await getRenewalCheckoutCustomerId(db, token, { ...scope, [field]: 'other' }), null);
  }
  const before = reads;
  assert.equal(await getRenewalCheckoutCustomerId(db, '../../student', scope), null);
  assert.equal(reads, before);
  assert.equal(await getRenewalCheckoutCustomerId(db, 'a'.repeat(43), scope), null);
  const grant = [...docs.values()][0];
  grant.expiresAt = new Date(Date.now() - 1).toISOString();
  assert.equal(await getRenewalCheckoutCustomerId(db, token, scope), null);
  grant.expiresAt = 'invalid';
  assert.equal(await getRenewalCheckoutCustomerId(db, token, scope), null);
});
