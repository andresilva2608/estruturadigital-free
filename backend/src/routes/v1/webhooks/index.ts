import express, { Router, Request, Response } from 'express';
import crypto from 'crypto';
import { publishEvent, TOPICS } from '../../../config/pubsub';
import { getDb } from '../../../config/firebase';
import { grantCustomerAccess } from '../payments/index';
import { decryptSecret } from '../../../utils/encryption';

const router = Router();

router.post('/whatsapp/:projectId', async (req: Request, res: Response) => {
  await publishEvent(TOPICS.AGENTS, { projectId: req.params.projectId, ...req.body, channel: 'whatsapp' });
  res.json({ received: true });
});

router.post('/hotmart', (_req: Request, res: Response) => res.json({ received: true }));

router.post('/stripe/:companyId', express.raw({ type: 'application/json' }), async (req: Request, res: Response) => {
  try {
    const signature = req.header('stripe-signature');
    if (!signature) {
      return res.status(400).json({ error: 'Missing Stripe-Signature header' });
    }

    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!webhookSecret) {
      console.error('[Stripe Webhook] STRIPE_WEBHOOK_SECRET not configured');
      return res.status(500).json({ error: 'Stripe webhook not configured' });
    }

    const rawBody = (req.body as any) instanceof Buffer ? (req.body as Buffer).toString('utf8') : req.body?.toString?.() || '';

    if (!verifyStripeSignature(rawBody, signature, webhookSecret)) {
      console.warn('[Stripe Webhook] Invalid signature');
      return res.status(400).json({ error: 'Invalid signature' });
    }

    const event = JSON.parse(rawBody);
    const db = getDb();
    const { companyId } = req.params;

    const companyDoc = await db.collection('companies').doc(companyId).get();
    const companyData = companyDoc.exists ? companyDoc.data() || {} : {};
    const rawStripeKey = companyData?.integrations?.stripeSecretKey || process.env.STRIPE_SECRET_KEY || '';
    const tenantStripeKey = rawStripeKey ? decryptSecret(rawStripeKey) : '';

    if (!tenantStripeKey) {
      console.error('[Stripe Webhook] No Stripe secret key configured');
    }

    if (event.type === 'checkout.session.completed') {
      const session = event.data?.object || {};

      const existingOrder = await db.collection('orders')
        .where('stripeSessionId', '==', session.id)
        .limit(1)
        .get();

      if (!existingOrder.empty) {
        console.log('[Stripe Webhook] Session already processed:', session.id);
        return res.status(200).json({ received: true, skipped: true });
      }

      const metadata = session.metadata || {};
      const customerDetails = session.customer_details || {};

      const customerEmail = customerDetails.email || metadata.customerEmail || '';
      const customerName = customerDetails.name || metadata.customerName || '';
      const customerPhone = customerDetails.phone || metadata.customerPhone || '';

      const resolvedCompanyId = metadata.companyId || companyId;
      const projectId = metadata.projectId || '';
      const productId = metadata.productId || '';
      const offerId = metadata.offerId || '';

      const amountTotal = typeof session.amount_total === 'number' ? session.amount_total : 0;
      const currency = typeof session.currency === 'string' ? session.currency.toUpperCase() : 'BRL';

      const orderData: any = {
        offerId: offerId || null,
        productId: productId || null,
        companyId: resolvedCompanyId,
        projectId: projectId || null,
        customerName,
        customerEmail,
        amount: amountTotal / 100,
        currency,
        status: 'paid',
        paymentProvider: 'stripe',
        paymentMethod: 'card',
        stripeSessionId: session.id,
        paidAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const orderRef = await db.collection('orders').add(orderData);

      await grantCustomerAccess(
        db,
        {
          customerEmail,
          customerName,
          companyId: resolvedCompanyId,
          projectId,
          productId,
          orderId: orderRef.id,
          stripeSessionId: session.id,
        },
        {
          id: session.payment_intent || session.id,
          payer: {
            first_name: customerName ? customerName.split(' ')[0] : '',
            phone: {
              number: customerPhone || '',
            },
          },
        }
      );
    }

    res.json({ received: true });
  } catch (error) {
    console.error('[Stripe Webhook] Error:', error);
    res.status(500).json({ error: 'Webhook processing failed' });
  }
});

function verifyStripeSignature(payload: string, header: string, secret: string): boolean {
  const parts = header.split(',');
  let timestamp = '';
  const signatures: string[] = [];

  for (const part of parts) {
    const [key, value] = part.split('=');
    if (key === 't') timestamp = value;
    if (key === 'v1') signatures.push(value);
  }

  if (!timestamp || signatures.length === 0) {
    return false;
  }

  const signedPayload = `${timestamp}.${payload}`;
  const expected = crypto.createHmac('sha256', secret).update(signedPayload, 'utf8').digest('hex');

  const expectedBuffer = Buffer.from(expected, 'hex');

  return signatures.some((sig) => {
    const sigBuffer = Buffer.from(sig, 'hex');
    if (sigBuffer.length !== expectedBuffer.length) {
      return false;
    }
    return crypto.timingSafeEqual(expectedBuffer, sigBuffer);
  });
}

export default router;
