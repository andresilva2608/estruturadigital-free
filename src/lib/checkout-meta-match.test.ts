import { afterEach, expect, it, vi } from 'vitest';
import { observePurchasePixel } from './checkout-meta-match';

afterEach(() => vi.unstubAllGlobals());
const hashes = { em: 'a'.repeat(64), ph: 'b'.repeat(64) };
const event = { value: 47, currency: 'BRL', num_items: 1 };
const run = () => observePurchasePixel('123', 'purchase_example', event, hashes, true);

it('records only key names after calling a loaded SDK and uses the original purchase identifier', () => {
  const sdk = Object.assign(vi.fn(), { callMethod: () => {} });
  vi.stubGlobal('fbq', sdk);
  expect(run()).toEqual({ status: 'called', fields: ['em','ph'] });
  expect(sdk.mock.calls).toEqual([
    ['init','123',hashes], ['trackSingle','123','Purchase',event,{ eventID:'purchase_example' }],
  ]);
});
it('distinguishes a missing SDK and a throw during the purchase call', () => {
  vi.stubGlobal('fbq', undefined);
  expect(run()).toEqual({ status:'skipped',reason:'sdk_missing',fields:[] });
  vi.stubGlobal('fbq', vi.fn((command: string) => { if(command === 'trackSingle') throw Error(); }));
  expect(run()).toEqual({ status:'error',reason:'track_error',fields:['em','ph'] });
});
it('records a rejected init without claiming the ordinary event carried matching fields', () => {
  vi.stubGlobal('fbq', vi.fn((command: string) => { if(command === 'init') throw Error(); }));
  expect(run()).toEqual({ status:'queued',reason:'init_error',fields:[] });
});

it('uses normalized contact hashes and keeps them out of a privacy-limited Pixel call', async () => {
  const { webcrypto, createHash } = await import('node:crypto');
  const { checkoutMetaMatch } = await import('./checkout-meta-match');
  vi.stubGlobal('crypto', webcrypto);
  const match = await checkoutMetaMatch({ email: ' Cliente@Example.invalid ', name: 'Cliente Teste', phone: '(11) 91234-5678' });
  expect(match?.em).toBe(createHash('sha256').update('cliente@example.invalid').digest('hex'));
  expect(match?.ph).toBe(createHash('sha256').update('5511912345678').digest('hex'));
  const sdk = vi.fn();
  vi.stubGlobal('fbq', sdk);
  expect(observePurchasePixel('123', 'purchase_example', event, match, false))
    .toEqual({ status: 'queued', reason: 'privacy', fields: [] });
  expect(sdk.mock.calls).toEqual([['trackSingle', '123', 'Purchase', event, { eventID: 'purchase_example' }]]);
});

it('can match a lead with only a phone without changing the purchase contract', async () => {
  const { webcrypto, createHash } = await import('node:crypto');
  const { checkoutMetaMatch } = await import('./checkout-meta-match');
  vi.stubGlobal('crypto', webcrypto);
  const buyer = { email: '', name: '', phone: '(11) 91234-5678' };
  await expect(checkoutMetaMatch(buyer)).resolves.toBeUndefined();
  await expect(checkoutMetaMatch(buyer, { allowWithoutEmail: true })).resolves.toEqual({
    ph: createHash('sha256').update('5511912345678').digest('hex'),
  });
});
