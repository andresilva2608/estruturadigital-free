import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { browserReceiptInput, recordCheckoutBrowserReceipt } from './checkout-meta-browser-receipt';

const proof = randomUUID();
const origin = 'https://pay.example.invalid';
const input = browserReceiptInput.parse({ orderId: 'order', proof, status: 'called', fields: ['em','ph'] });
const base = { status: 'paid', companyId: 'merchant', projectId: 'project',
  tracking: { browserReceiptHash: createHash('sha256').update(proof).digest('hex') } };
function fixture(order: Record<string, unknown>) {
  const writes: any[] = [];
  const orderRef = {};
  const projectRef = {};
  const db = {
    collection: (group: string) => ({
      doc: () => group === 'orders' ? orderRef : { collection: () => ({ doc: () => projectRef }) },
    }),
    runTransaction: (handler: any) => handler({
      get: async (ref: unknown) => ({ data: () => ref === projectRef ? { payDomain: 'pay.example.invalid' } : order }),
      update: (_ref: unknown, data: any) => {
        writes.push(data);
        order.conversionDelivery = { metaBrowser: data['conversionDelivery.metaBrowser'] };
      },
    }),
  } as any;
  return { db, writes };
}
test('binds the browser observation to its paid order, without storing proof or identifier values', async () => {
  const { db, writes } = fixture({...base});
  assert.equal(await recordCheckoutBrowserReceipt(db, input, origin),204);
  assert.equal(await recordCheckoutBrowserReceipt(db,input,origin),204);
  assert.equal(writes.length,1);
  const saved = writes[0]['conversionDelivery.metaBrowser'];
  assert.deepEqual(saved,{ observedAt: saved.observedAt, eventId:'purchase_order',status:'called',fields:['em','ph'] });
});
test('rejects wrong order proof and unpaid orders', async () => {
  for (const [order, credential, status] of [[base,randomUUID(),404],[{...base,tracking:{}},proof,404],
    [{...base,status:'pending'},proof,409]] as const) {
    const {db,writes} = fixture({...order});
    assert.equal(await recordCheckoutBrowserReceipt(db,{...input,proof:credential},origin),status); assert.equal(writes.length,0);
  }
});
test('rejects a receipt outside the store origin', async () => {
  const { db, writes } = fixture({ ...base });
  assert.equal(await recordCheckoutBrowserReceipt(db, input, 'https://other.example.invalid'), 403);
  assert.equal(writes.length, 0);
});
test('accepts field names only and validates diagnostic reasons', () => {
  for (const item of [{fields:['ana@example.test']},{email:'x'},{status:'skipped'},{fields:[],reason:'track_error'}]) {
    assert.equal(browserReceiptInput.safeParse({...input,...item}).success,false);
  }
});
