import express, { Router, Request, Response } from 'express';
import { publishEvent, TOPICS } from '../../../config/pubsub';
import { getDb } from '../../../config/firebase';
import { grantCustomerAccess } from '../payments/index';
import { handleStripeEvent, stripeAccount } from '../../../services/stripe-checkout';

const router = Router();

router.post('/whatsapp/:projectId', async (req: Request, res: Response) => {
  await publishEvent(TOPICS.AGENTS, { projectId: req.params.projectId, ...req.body, channel: 'whatsapp' });
  res.json({ received: true });
});

router.post('/hotmart', (_req: Request, res: Response) => res.json({ received: true }));

router.post('/stripe/:companyId', express.raw({ type: 'application/json' }), async (req: Request, res: Response) => {
  try {
    const signature = req.header('stripe-signature');
    if (!signature || !Buffer.isBuffer(req.body)) return res.sendStatus(400);
    const { companyId } = req.params;
    const db = getDb();
    const account = await stripeAccount(db, companyId);
    if (!account) return res.sendStatus(404);
    let event;
    try {
      event = account.client.webhooks.constructEvent(req.body, signature, account.webhookSecret);
    } catch {
      return res.sendStatus(400);
    }
    if (event.livemode !== account.publicKey.startsWith('pk_live_')) return res.sendStatus(400);
    await handleStripeEvent(db, account.client, companyId, event, grantCustomerAccess);
    res.json({ received: true });
  } catch {
    res.status(500).json({ error: 'Webhook processing failed' });
  }
});

export default router;
