import { checkoutOriginAllowed } from '../utils/checkout-meta-origin';
import { createHash, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';

const keys = z.enum(['em', 'ph', 'fn', 'ln']);
const reason = z.enum(['purchase_disabled', 'pixel_missing', 'sdk_missing', 'privacy', 'buyer_unavailable', 'init_error', 'track_error']);
export const browserReceiptInput = z.object({
  orderId: z.string().regex(/^[A-Za-z0-9_-]{1,160}$/),
  proof: z.string().uuid(),
  status: z.enum(['called', 'queued', 'skipped', 'error']),
  fields: z.array(keys).max(4).refine(list => new Set(list).size === list.length),
  reason: reason.optional(),
}).strict().refine(v => {
  if (v.status === 'skipped') return v.fields.length === 0 && ['purchase_disabled','pixel_missing','sdk_missing'].includes(v.reason || '');
  if (v.status === 'error') return v.reason === 'track_error';
  return v.fields.length ? !v.reason : ['privacy','buyer_unavailable','init_error'].includes(v.reason || '');
});

export async function recordCheckoutBrowserReceipt(db: FirebaseFirestore.Firestore, input: z.infer<typeof browserReceiptInput>, origin: string | undefined) {
  const ref = db.collection('orders').doc(input.orderId);
  const digest = createHash('sha256').update(input.proof).digest();
  return db.runTransaction(async tx => {
    const order = (await tx.get(ref)).data();
    const expected = order?.tracking?.browserReceiptHash;
    if (!order?.companyId || !order.projectId || typeof expected !== 'string' || !/^[a-f0-9]{64}$/.test(expected)
      || !timingSafeEqual(digest, Buffer.from(expected, 'hex'))) return 404;
    const projectRef = db.collection('companies').doc(order.companyId).collection('projects').doc(order.projectId);
    const project = (await tx.get(projectRef)).data();
    if (!checkoutOriginAllowed(origin, project)) return 403;
    if (order.status !== 'paid') return 409;
    if (!order.conversionDelivery?.metaBrowser) {
      tx.update(ref, { 'conversionDelivery.metaBrowser': {
        observedAt: new Date().toISOString(), eventId: 'purchase_' + input.orderId,
        status: input.status, fields: input.fields, ...(input.reason && { reason: input.reason }),
      } });
    }
    return 204;
  });
}
