import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import type Stripe from 'stripe';
import { matchesSession, sessionParams, stripeKeys, stripeOrderId, usesStripe } from './stripe-checkout';

const order = {
  companyId: 'example', projectId: 'project', productId: 'product', offerId: 'offer',
  customerName: 'Aluno Exemplo', customerEmail: 'aluno@example.invalid', customerCpf: '00000000000',
  customerPhone: '00000000000', paymentProvider: 'stripe', stripeSessionId: 'cs_example',
  amount: 39.99, originalAmount: 39.99, recurring: false, manualRenewal: false, accessDurationMonths: 0,
};
const params = sessionParams(order, 'order', 'Curso');
const session = {
  metadata: params.metadata, client_reference_id: 'order', mode: 'payment', id: order.stripeSessionId,
  amount_total: 3999, currency: 'brl', status: 'complete', payment_status: 'paid',
} as Stripe.Checkout.Session;

test('Stripe é opcional, exige chaves do mesmo ambiente e não recebe CPF no metadata', () => {
  assert.equal(usesStripe({}), false);
  assert.equal(usesStripe({ checkoutConfig: { paymentSettings: { gateway: 'stripe' } } }), true);
  assert.equal(stripeKeys.safeParse({ publicKey: 'pk_live_x', secretKey: 'sk_test_x', webhookSecret: 'whsec_x' }).success, false);
  assert.equal(params.ui_mode, 'embedded_page');
  assert.equal(params.line_items[0].price_data.unit_amount, 3999);
  assert.equal(params.mode, 'payment');
  assert.equal(JSON.stringify(params).includes(order.customerCpf), false);
  assert.notEqual(stripeOrderId('a', 'attempt'), stripeOrderId('b', 'attempt'));
});

test('só confirma a sessão paga da mesma empresa, oferta e valor', () => {
  assert.ok(matchesSession(order, 'example', session));
  assert.equal(matchesSession(order, 'other', session), false);
  for (const change of [{ currency: 'usd' }, { amount_total: 1 }, { payment_status: 'unpaid' },
    { id: 'cs_other' }, { mode: 'subscription' }, { status: 'expired' }, { client_reference_id: 'wrong' },
    { metadata: { ...session.metadata, productId: 'other' } }]) {
    assert.equal(matchesSession(order, 'example', { ...session, ...change } as Stripe.Checkout.Session), false);
  }
});

test('assinatura automática, período de teste e plano manual', () => {
  const sub = { ...order, recurring: true, accessDurationMonths: 3, trialDays: 7 };
  const recurring = sessionParams(sub, 'order', 'Curso');
  assert.equal(recurring.mode, 'subscription');
  assert.equal(recurring.line_items[0].price_data.recurring.interval_count, 3);
  assert.equal(recurring.subscription_data.trial_period_days, 7);
  const trial = { ...session, mode: 'subscription', amount_total: 0, payment_status: 'no_payment_required' } as Stripe.Checkout.Session;
  assert.ok(matchesSession(sub, 'example', trial));
  assert.equal(matchesSession({ ...sub, trialDays: 0 }, 'example', trial), false);
  const manual = sessionParams({ ...sub, manualRenewal: true }, 'order', 'Curso');
  assert.equal(manual.mode, 'payment');
  assert.equal(manual.subscription_data, undefined);
  assert.equal(manual.line_items[0].price_data.recurring, undefined);
});

// Optional integration test. Never use a default database or an external provider.
const host = process.env.STRIPE_TEST_EMULATOR;
test('emulador: sessão, assinatura do webhook, pedido, matrícula e reentrega', { skip: !host }, async t => {
  assert.match(host!, /^127\.0\.0\.1:\d+$/);
  assert.equal(process.env.GOOGLE_PROJECT_ID, 'demo-estrutura-free-test');
  process.env.FIRESTORE_EMULATOR_HOST = host;
  process.env.JWT_SECRET = randomBytes(32).toString('hex');
  process.env.PAYMENTS_ENCRYPTION_KEY = randomBytes(32).toString('hex');
  process.env.PUBSUB_ENABLED = 'false';
  const { getDb } = await import('../config/firebase');
  const { protectKeys, stripeCredentials, stripeAccount, startStripeSession, handleStripeEvent } = await import('./stripe-checkout');
  const { default: express } = await import('express');
  const { default: webhooks } = await import('../routes/v1/webhooks');
  const { default: payments } = await import('../routes/v1/payments');
  const db = getDb();
  const companyId = randomUUID();
  const company = db.collection('companies').doc(companyId);
  const project = company.collection('projects').doc(order.projectId);
  const product = project.collection('products').doc(order.productId);
  const offerId = randomUUID();
  await company.set({ name: 'Demo' });
  await project.set({ name: 'Projeto' });
  await product.set({ name: 'Curso', checkoutConfig: { paymentSettings: { gateway: 'stripe' } } });
  await product.collection('offers').doc(offerId).set({ price: order.amount, name: 'Curso' });
  await db.collection('offer_index').doc(offerId).set({ companyId, projectId: project.id, productId: product.id });
  const app = express();
  app.use('/webhooks', webhooks);
  app.use('/payments', express.json(), payments);
  const server = app.listen(0, '127.0.0.1');
  t.after(() => { server.close(); });
  await new Promise(resolve => server.once('listening', resolve));
  const url = 'http://127.0.0.1:' + (server.address() as { port: number }).port;
  const attempt = randomUUID();
  const buyer = { offerId, attemptId: attempt, customerName: order.customerName, customerEmail: order.customerEmail,
    customerPhone: order.customerPhone, customerCpf: order.customerCpf };
  const post = (path: string, data: object) => fetch(url + '/payments/' + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
  });
  assert.equal((await post('stripe-session', buyer)).status, 503);
  assert.equal((await post('stripe-session', { ...buyer, amount: 1 })).status, 400);
  assert.equal((await post('process', { ...buyer, paymentMethod: 'credit_card' })).status, 409);
  const keys = { secretKey: 'sk_test_x', publicKey: 'pk_test_x', webhookSecret: 'whsec_' + randomBytes(24).toString('hex') };
  await stripeCredentials(db, companyId).set(protectKeys(keys));
  const account = await stripeAccount(db, companyId);
  const checkout = await (await fetch(url + '/payments/checkout/' + offerId)).json() as any;
  assert.equal(checkout.payment.gateway, 'stripe');
  assert.equal(checkout.payment.publicKey, '');
  assert.equal(JSON.stringify(checkout).includes(keys.secretKey), false);
  const mock = { checkout: { sessions: { create: async () => ({ id: session.id, status: 'open', client_secret: 'demo' }) } } } as unknown as Stripe;
  const data = { ...order, companyId, offerId };
  const created = await startStripeSession(db, mock, data, attempt, 'Curso');
  const ref = db.collection('orders').doc(created.orderId);
  const metadata = sessionParams(data, ref.id, 'Curso').metadata;
  const payload = (status: string) => JSON.stringify({ type: 'checkout.session.completed', livemode: false,
    created: Math.floor(Date.now() / 1000), data: { object: { ...session, metadata, client_reference_id: ref.id, payment_status: status } } });
  const deliver = (body: string, secret = keys.webhookSecret) => fetch(url + '/webhooks/stripe/' + companyId, {
    method: 'POST', body, headers: { 'Content-Type': 'application/json',
      'stripe-signature': account.client.webhooks.generateTestHeaderString({ payload: body, secret }) },
  });
  assert.equal((await deliver(payload('paid'), 'incorrect')).status, 400);
  assert.equal((await deliver(payload('unpaid'))).status, 200);
  assert.equal((await ref.get()).get('status'), 'pending');
  assert.equal((await deliver(payload('paid'))).status, 200);
  assert.equal((await deliver(payload('paid'))).status, 200);
  assert.ok((await ref.get()).get('fulfilledAt'));
  const customers = await db.collection('customers').where('companyId', '==', companyId).get();
  assert.equal(customers.size, 1);
  assert.equal(customers.docs[0].get('totalSpent'), order.amount);
  const enrollment = await customers.docs[0].ref.collection('enrollments').doc(order.productId).get();
  assert.equal(enrollment.get('status'), 'active');
  assert.equal((await db.collection('magic_short_links').where('companyId', '==', companyId).get()).size, 1);
  const { grantCustomerAccess } = await import('../routes/v1/payments');
  const recurring = { ...data, recurring: true, period: 'monthly', accessDurationMonths: 1 };
  const subAttempt = randomUUID();
  const subId = stripeOrderId(companyId, subAttempt);
  const subMetadata = sessionParams(recurring, subId, 'Plano').metadata;
  const now = Math.floor(Date.now() / 1000);
  const until = now + 30 * 86400;
  const subscription = 'sub_example';
  const client = {
    checkout: { sessions: { create: async () => ({ id: 'cs_sub', status: 'open', client_secret: 'demo' }) } },
    subscriptions: { retrieve: async () => ({ metadata: subMetadata, status: 'active', items: { data: [{ current_period_end: until }] } }) },
  } as unknown as Stripe;
  await startStripeSession(db, client, recurring, subAttempt, 'Plano');
  const completed = { type: 'checkout.session.completed', created: now, data: { object: {
    ...session, mode: 'subscription', subscription, id: 'cs_sub', client_reference_id: subId, metadata: subMetadata,
  } } } as Stripe.Event;
  await assert.rejects(handleStripeEvent(db, client, companyId, completed, async (...args) => {
    await grantCustomerAccess(...args);
    throw new Error('falha após matrícula');
  }), /falha após matrícula/);
  await handleStripeEvent(db, client, companyId, completed, grantCustomerAccess);
  assert.equal((await enrollment.ref.get()).get('expiresAt'), new Date(until * 1000).toISOString());
  assert.equal((await customers.docs[0].ref.get()).get('totalSpent'), 79.98);
  assert.equal((await db.collection('magic_short_links').where('companyId', '==', companyId).get()).size, 2);
  const end = until + 30 * 86400;
  const renewal = { type: 'invoice.paid', created: until, data: { object: {
    id: 'in_example', billing_reason: 'subscription_cycle', currency: 'brl', status: 'paid', amount_paid: 3999,
    parent: { subscription_details: { subscription, metadata: subMetadata } },
    lines: { data: [{ period: { end }, parent: { subscription_item_details: { subscription } } }] },
  } } } as unknown as Stripe.Event;
  await handleStripeEvent(db, client, companyId, renewal, grantCustomerAccess);
  await handleStripeEvent(db, client, companyId, renewal, grantCustomerAccess);
  assert.equal((await enrollment.ref.get()).get('expiresAt'), new Date(end * 1000).toISOString());
  assert.equal(Math.round((await customers.docs[0].ref.get()).get('totalSpent') * 100), 11997);
  await stripeCredentials(db, companyId).delete();
  assert.equal(await stripeAccount(db, companyId), null);
});
