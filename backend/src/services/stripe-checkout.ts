import Stripe from 'stripe';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { FieldValue, type Firestore, type DocumentData } from 'firebase-admin/firestore';
import { decryptSecret, encryptSecret } from '../utils/encryption';

export const stripeKeys = z.object({
  publicKey: z.string().trim().regex(/^pk_(test|live)_[a-zA-Z0-9]+$/),
  secretKey: z.string().trim().regex(/^sk_(test|live)_[a-zA-Z0-9]+$/),
  webhookSecret: z.string().trim().regex(/^whsec_[a-zA-Z0-9]+$/),
}).refine(keys => keys.publicKey.split('_')[1] === keys.secretKey.split('_')[1]);

export function stripeCredentials(db: Firestore, companyId: string) {
  return db.collection('companies').doc(companyId).collection('private').doc('stripe');
}

export function protectKeys(keys: z.infer<typeof stripeKeys>) {
  return {
    publicKey: keys.publicKey,
    secretKey: encryptSecret(keys.secretKey),
    webhookSecret: encryptSecret(keys.webhookSecret),
  };
}

export async function stripeAccount(db: Firestore, companyId: string) {
  const data = (await stripeCredentials(db, companyId).get()).data();
  if (!data?.secretKey || !data.publicKey || !data.webhookSecret) return null;
  return {
    client: new Stripe(decryptSecret(data.secretKey), { timeout: 10000, maxNetworkRetries: 1 }),
    webhookSecret: decryptSecret(data.webhookSecret),
    publicKey: String(data.publicKey),
  };
}

export function usesStripe(product: DocumentData) {
  return product.checkoutConfig?.paymentSettings?.gateway === 'stripe';
}

export function stripeOrderId(companyId: string, attemptId: string) {
  return 'stripe_' + createHash('sha256').update(companyId + ':' + attemptId).digest('hex');
}

export function sessionParams(order: DocumentData, orderId: string, title: string): Stripe.Checkout.SessionCreateParams {
  const recurring = order.recurring && !order.manualRenewal;
  const metadata = {
    orderId, companyId: order.companyId, projectId: order.projectId,
    productId: order.productId, offerId: order.offerId,
  };
  return {
    mode: recurring ? 'subscription' : 'payment',
    ui_mode: 'embedded_page',
    redirect_on_completion: 'never',
    allowed_payment_method_types: ['card'],
    locale: 'pt-BR',
    customer_email: order.customerEmail,
    client_reference_id: orderId,
    metadata,
    line_items: [{
      quantity: 1,
      price_data: {
        currency: 'brl',
        unit_amount: Math.round(order.amount * 100),
        product_data: { name: title.slice(0, 250) },
        ...(recurring && { recurring: { interval: 'month' as const, interval_count: order.accessDurationMonths } }),
      },
    }],
    ...(recurring && { subscription_data: {
      metadata,
      ...(order.trialDays > 0 && { trial_period_days: order.trialDays }),
    } }),
  };
}

// The client secret is returned only to the buyer. Never store it on an order.
export async function startStripeSession(
  db: Firestore, client: Stripe, order: DocumentData, attemptId: string, title: string,
) {
  const ref = db.collection('orders').doc(stripeOrderId(order.companyId, attemptId));
  const params = sessionParams(order, ref.id, title);
  const session = await client.checkout.sessions.create(params, { idempotencyKey: ref.id });
  if (!session.client_secret || session.status !== 'open') return null;
  await db.runTransaction(async tx => {
    const existing = await tx.get(ref);
    if (existing.exists) {
      if (existing.get('stripeSessionId') !== session.id || existing.get('status') !== 'pending') {
        throw new Error('Stripe attempt already used');
      }
      return;
    }
    const now = new Date().toISOString();
    tx.create(ref, {
      ...order, paymentProvider: 'stripe', paymentMethod: 'credit_card', installments: 1,
      stripeSessionId: session.id, currency: 'BRL', status: 'pending', paidAt: null,
      createdAt: now, updatedAt: now,
    });
  });
  return { orderId: ref.id, clientSecret: session.client_secret };
}

type GrantAccess = (db: Firestore, order: DocumentData, payment: DocumentData, orderId: string, expiresAt?: string) => Promise<void>;

function belongsTo(order: DocumentData, companyId: string, metadata: Stripe.Metadata) {
  return order.paymentProvider === 'stripe' && order.companyId === companyId && metadata.companyId === companyId
    && ['projectId', 'productId', 'offerId'].every(key => order[key] && order[key] === metadata[key]);
}

export function matchesSession(order: DocumentData, companyId: string, session: Stripe.Checkout.Session) {
  const metadata = session.metadata;
  const subscription = order.recurring && !order.manualRenewal;
  const trial = subscription && order.trialDays > 0;
  return Boolean(metadata && belongsTo(order, companyId, metadata)
    && session.client_reference_id === metadata.orderId && session.id === order.stripeSessionId
    && session.mode === (subscription ? 'subscription' : 'payment')
    && session.status === 'complete' && session.currency === 'brl'
    && (trial ? session.payment_status === 'no_payment_required' && session.amount_total === 0
      : session.payment_status === 'paid' && session.amount_total === Math.round(order.amount * 100)));
}

// Compatibilidade com Checkout externo: só importa uma compra avulsa paga
// com oferta identificada e preço conferido no catálogo da própria empresa.
async function externalPayment(db: Firestore, companyId: string, session: Stripe.Checkout.Session) {
  const meta = session.metadata;
  if (!meta || meta.orderId || (meta.companyId && meta.companyId !== companyId)
    || session.mode !== 'payment' || session.status !== 'complete' || session.payment_status !== 'paid'
    || session.currency !== 'brl' || !session.amount_total) return;
  const { projectId, productId, offerId } = meta;
  if (![projectId, productId, offerId].every(id => id && /^[a-zA-Z0-9_-]{1,128}$/.test(id))) return;
  const email = session.customer_details?.email || meta.customerEmail;
  if (!email || !z.string().email().safeParse(email).success) return;
  const product = db.collection('companies').doc(companyId).collection('projects').doc(projectId)
    .collection('products').doc(productId);
  const offer = (await product.collection('offers').doc(offerId).get()).data();
  if (!offer || ['subscription', 'monthly', 'yearly'].includes(offer.billingType)
    || Math.round(Number(String(offer.price).replace(',', '.')) * 100) !== session.amount_total) return;
  const ref = db.collection('orders').doc(stripeOrderId(companyId, session.id));
  const previous = await db.collection('orders').where('stripeSessionId', '==', session.id).limit(1).get();
  if (!previous.empty && previous.docs[0].id !== ref.id) return;
  const now = new Date().toISOString();
  await db.runTransaction(async tx => {
    if ((await tx.get(ref)).exists) return;
    tx.create(ref, {
      companyId, projectId, productId, offerId, stripeSessionId: session.id, paymentProvider: 'stripe',
      paymentMethod: 'card', customerEmail: email.trim().toLowerCase(),
      customerName: session.customer_details?.name || meta.customerName || '',
      customerPhone: session.customer_details?.phone || meta.customerPhone || '',
      amount: session.amount_total / 100, currency: 'BRL', status: 'pending', createdAt: now, updatedAt: now,
    });
  });
  return { ...session, client_reference_id: ref.id, metadata: { ...meta, companyId, orderId: ref.id } };
}

export async function handleStripeEvent(
  db: Firestore, client: Stripe, companyId: string, event: Stripe.Event, grant: GrantAccess,
) {
  if (event.type === 'invoice.paid') {
    const invoice = event.data.object;
    if (invoice.billing_reason !== 'subscription_cycle' || invoice.status !== 'paid' || invoice.currency !== 'brl') return;
    const details = invoice.parent?.subscription_details;
    const metadata = details?.metadata;
    if (!metadata?.orderId || !/^stripe_[a-f0-9]{64}$/.test(metadata.orderId) || metadata.companyId !== companyId || typeof details.subscription !== 'string') return;
    const initial = (await db.collection('orders').doc(metadata.orderId).get()).data();
    if (!initial || !belongsTo(initial, companyId, metadata) || initial.stripeSubscriptionId !== details.subscription
      || invoice.amount_paid !== Math.round(initial.originalAmount * 100)) return;
    const line = invoice.lines.data.find(item => item.parent?.subscription_item_details?.subscription === details.subscription);
    if (!line?.period.end) return;
    const expiresAt = new Date(line.period.end * 1000).toISOString();
    const ref = db.collection('orders').doc(stripeOrderId(companyId, invoice.id));
    const customers = await db.collection('customers').where('companyId', '==', companyId)
      .where('email', '==', initial.customerEmail).limit(1).get();
    if (customers.empty) throw new Error('Missing subscription customer');
    const customer = customers.docs[0].ref;
    const enrollment = customer.collection('enrollments').doc(initial.productId);
    await db.runTransaction(async tx => {
      if ((await tx.get(ref)).exists) return;
      const current = await tx.get(enrollment);
      const now = new Date().toISOString();
      const { productId, projectId, offerId, customerName, customerEmail, customerPhone, customerCpf, period } = initial;
      tx.create(ref, {
        companyId, productId, projectId, offerId, customerName, customerEmail, customerPhone, customerCpf, period,
        stripeSubscriptionId: details.subscription, paymentId: invoice.id, amount: invoice.amount_paid / 100,
        currency: 'BRL', paymentProvider: 'stripe', paymentMethod: 'credit_card', recurring: true,
        status: 'paid', paidAt: new Date(event.created * 1000).toISOString(), createdAt: now, updatedAt: now,
      });
      tx.update(customer, { totalSpent: FieldValue.increment(invoice.amount_paid / 100) });
      if (!current.get('expiresAt') || current.get('expiresAt') < expiresAt) {
        tx.update(enrollment, { expiresAt, status: 'active', autoRenew: true, updatedAt: now });
      }
    });
    return;
  }

  if (event.type !== 'checkout.session.completed' && event.type !== 'checkout.session.async_payment_succeeded'
    && event.type !== 'checkout.session.expired' && event.type !== 'checkout.session.async_payment_failed') return;
  const original = event.data.object;
  const session = original.metadata?.orderId ? original : await externalPayment(db, companyId, original);
  if (!session) return;
  const metadata = session.metadata;
  if (!metadata?.orderId || metadata.companyId !== companyId || !/^stripe_[a-f0-9]{64}$/.test(metadata.orderId)) return;
  const ref = db.collection('orders').doc(metadata.orderId);
  const order = (await ref.get()).data();
  if (!order || !belongsTo(order, companyId, metadata) || order.stripeSessionId !== session.id || order.fulfilledAt) return;
  if (event.type === 'checkout.session.expired' || event.type === 'checkout.session.async_payment_failed') {
    await db.runTransaction(async tx => {
      if ((await tx.get(ref)).get('status') === 'pending') {
        tx.update(ref, { status: event.type === 'checkout.session.expired' ? 'cancelled' : 'failed', updatedAt: new Date().toISOString() });
      }
    });
    return;
  }
  if (!matchesSession(order, companyId, session)) return;
  let expiresAt: string | undefined;
  if (session.mode === 'subscription') {
    if (typeof session.subscription !== 'string') return;
    const sub = await client.subscriptions.retrieve(session.subscription);
    if (sub.metadata.orderId !== ref.id) return;
    if (sub.status === 'incomplete') throw new Error('Subscription awaiting activation');
    if (!['active', 'trialing'].includes(sub.status)) return;
    expiresAt = new Date(sub.items.data[0].current_period_end * 1000).toISOString();
  }

  // Repeated deliveries and concurrent workers must claim the same order only once.
  const paidAt = new Date(event.created * 1000).toISOString();
  const paymentId = String(session.payment_intent || session.invoice || session.id);
  const amount = session.amount_total / 100;
  const claimed = await db.runTransaction(async tx => {
    const current = (await tx.get(ref)).data();
    if (!current || current.fulfilledAt || !['pending', 'paid'].includes(current.status)) return false;
    if (current.fulfillmentUntil > Date.now()) throw new Error('Order processing');
    tx.update(ref, {
      status: 'paid', paidAt, paymentId, amount, paymentStatus: session.payment_status,
      stripeSubscriptionId: session.subscription || null, fulfillmentUntil: Date.now() + 120000,
      updatedAt: new Date().toISOString(),
    });
    return true;
  });
  if (!claimed) return;
  try {
    await grant(db, order, {
      id: paymentId, transaction_amount: amount, provider: 'stripe',
      payer: { first_name: order.customerName, phone: { number: order.customerPhone }, identification: { number: order.customerCpf } },
    }, ref.id, expiresAt);
    await ref.update({ fulfilledAt: new Date().toISOString(), fulfillmentUntil: FieldValue.delete() });
  } catch (error) {
    await ref.update({ fulfillmentUntil: 0 });
    throw error;
  }
}
