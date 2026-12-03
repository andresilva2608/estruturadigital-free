import { test } from 'node:test';
import assert from 'node:assert/strict';
import { needsRenewalReminder } from './renewal-reminder';

const now = Date.parse('2026-09-10T11:00:00Z');
const paid = { status: 'active', autoRenew: false, expiresAt: '2026-09-12T10:53:44.692Z' };
test('manual paid access warns before expiry, at expiry and after expiry', () => {
  assert.equal(needsRenewalReminder(paid, now), true);
  assert.equal(needsRenewalReminder({ ...paid, expiresAt: new Date(now).toISOString() }, now), true);
  assert.equal(needsRenewalReminder(paid, now + 5 * 86_400_000), true);
  assert.equal(needsRenewalReminder({ ...paid, status: 'expired' }, now + 5 * 86_400_000), true);
});
test('the three-day boundary is inclusive; no warnings for automatic renewals, trials or revoked access', () => {
  assert.equal(needsRenewalReminder({ ...paid, expiresAt: new Date(now + 3 * 86_400_000).toISOString() }, now), true);
  assert.equal(needsRenewalReminder({ ...paid, expiresAt: new Date(now + 3 * 86_400_000 + 1).toISOString() }, now), false);
  for (const override of [{ autoRenew: true }, { autoRenew: undefined }, { trial: true },
    { expiresAt: null }, { expiresAt: 'bad' }, { status: 'cancelled' }, { status: 'inactive' }]) {
    assert.equal(needsRenewalReminder({ ...paid, ...override }, now), false);
  }
});
