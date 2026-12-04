import { beforeEach, expect, it, vi } from 'vitest';
import { createCheckoutLead } from './checkout-lead';

beforeEach(() => sessionStorage.clear());

it('pairs the Pixel and API ID once and keeps it across a retry and reload', async () => {
  const pixel = vi.fn(() => true);
  const send = vi.fn().mockRejectedValueOnce(new Error('temporary')).mockResolvedValue(undefined);
  const lead = createCheckoutLead('store/project/offer', () => 'same-id');
  await expect(lead.report(send, pixel)).rejects.toThrow('temporary');
  const reloaded = createCheckoutLead('store/project/offer', () => 'new-id');
  await reloaded.report(send, pixel);
  await reloaded.report(send, pixel);
  expect(pixel.mock.calls).toEqual([['same-id']]);
  expect(send.mock.calls).toEqual([['same-id'], ['same-id']]);
  await createCheckoutLead('store/project/second-offer', () => 'second-id').report(send, pixel);
  expect(send).toHaveBeenLastCalledWith('second-id');
});

it('ignores overlapping reports and calls the API if the SDK throws', async () => {
  let finish: () => void = () => {};
  const send = vi.fn(() => new Promise<void>(resolve => { finish = resolve; }));
  const lead = createCheckoutLead('store/project/offer', () => 'same-id');
  const run = lead.report(send, () => { throw new Error('SDK unavailable'); });
  await lead.report(send);
  finish();
  await run;
  expect(send).toHaveBeenCalledExactlyOnceWith('same-id');
});
