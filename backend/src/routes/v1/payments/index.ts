import Stripe from 'stripe';
import { rateLimit } from 'express-rate-limit';
import { protectKeys, startStripeSession, stripeAccount, stripeCredentials, stripeKeys, usesStripe } from '../../../services/stripe-checkout';
import { projectCheckoutOrigins } from '../../../utils/checkout-meta-origin';
import { FieldValue } from 'firebase-admin/firestore';
import { publicCheckoutSettings, publicProductCheckout, publicTrackingConfig } from '../../../utils/public-project-settings';
import { metaSourceUrl } from '../../../services/meta-capi';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { Router, Request, Response, NextFunction } from 'express';
import { authMiddleware } from '../../../middleware/auth';
import { tenantMiddleware, validateTenantAccess } from '../../../middleware/tenant';
import { getDb } from '../../../config/firebase';
import { publishEvent, TOPICS } from '../../../config/pubsub';
import { sendToCompany } from '../../../services/push';
import { signMagicLink } from '../../../utils/jwt';
import { z } from 'zod';
import { processNotification } from '../../../services/email';
import { createRenewalCheckoutLink, getRenewalCheckoutCustomerId } from '../../../services/checkout-prefill';
import { RENEWAL_REMINDER_DAYS } from '../../../services/renewal-reminder';
import { readRateLimitMiddleware } from '../../../middleware/rateLimit';
import { encryptSecret, decryptSecret } from '../../../utils/encryption';
import { isProductUnavailableForCheckout } from '../../../utils/productVisibility';
import { getOrSet, cacheGet, cacheSet, invalidatePrefix, cacheKey } from '../../../utils/ttl-cache';
import { invalidateCustomersList } from '../customers';
import {
  cancelScheduledInvoiceWebhook,
  INVOICE_DELAY_DAYS,
  processDueInvoiceWebhooks,
  scheduleInvoiceWebhook,
} from '../../../services/invoice-webhook';

const router = Router();

function mercadoPagoNotificationUrl(companyId: string) {
  const origin = process.env.PUBLIC_API_ORIGIN || 'http://localhost:8080';
  return new URL(`/api/v1/payments/webhook/${encodeURIComponent(companyId)}?source_news=webhooks`, origin).toString();
}

function verifiedMercadoPagoResource(req: Request, secret: string) {
  const resource = req.query['data.id'];
  const requestId = req.get('x-request-id');
  if (typeof resource !== 'string' || !/^[a-z0-9_-]{1,100}$/i.test(resource) || !requestId) return null;
  const fields = new URLSearchParams((req.get('x-signature') || '').replace(/\s+/g, '').replace(/,/g, '&'));
  const timestamp = fields.get('ts');
  const signature = fields.get('v1');
  if (!timestamp || !/^\d{1,16}$/.test(timestamp) || !signature || !/^[a-f0-9]{64}$/i.test(signature)) return null;
  const payload = `id:${resource.toLowerCase()};request-id:${requestId};ts:${timestamp};`;
  const expected = createHmac('sha256', secret).update(payload).digest();
  return timingSafeEqual(expected, Buffer.from(signature, 'hex')) ? resource : null;
}

// Helper: safely parse a price value regardless of format ("0,01", "0.01", 0.01)
function parsePrice(value: any): number {
  if (typeof value === 'number') return value;
  const normalized = String(value).replace(',', '.');
  const parsed = parseFloat(normalized);
  return isNaN(parsed) ? 0 : parsed;
}

/**
 * Extrai o valor líquido recebido e a taxa cobrada pela plataforma (Mercado Pago)
 * a partir do objeto de pagamento do MP. É o mesmo "valor descontado" que aparece
 * no painel do Mercado Pago. Retorna apenas os campos com dados reais (sem null),
 * para não sobrescrever valores já gravados em eventos posteriores do webhook.
 */
function extractMpFeeFields(payment: any): { netReceivedAmount?: number; mpFeeAmount?: number } {
  const gross = Number(payment?.transaction_amount) || 0;
  const net = payment?.transaction_details?.net_received_amount;
  const feeDetails = Array.isArray(payment?.fee_details) ? payment.fee_details : [];
  const feeSum = feeDetails.reduce((s: number, f: any) => s + (Number(f?.amount) || 0), 0);

  const out: { netReceivedAmount?: number; mpFeeAmount?: number } = {};
  if (typeof net === 'number') {
    out.netReceivedAmount = net;
    out.mpFeeAmount = feeSum > 0 ? feeSum : Math.max(0, gross - net);
  } else if (feeSum > 0) {
    out.mpFeeAmount = feeSum;
    if (gross > 0) out.netReceivedAmount = Math.max(0, gross - feeSum);
  }
  return out;
}

// Helper: normaliza billingType (aceita legado 'monthly'/'yearly')
function isSubscriptionOffer(offer: any): boolean {
  const bt = offer?.billingType;
  return bt === 'subscription' || bt === 'monthly' || bt === 'yearly';
}

// Helper: número de meses de um período de assinatura.
function periodMonths(offer: any): number {
  const period = offer?.subscriptionConfig?.period
    || (offer?.billingType === 'yearly' ? 'annual' : 'monthly');
  switch (period) {
    case 'quarterly': return 3;
    case 'semiannual': return 6;
    case 'annual': return 12;
    case 'monthly':
    default: return 1;
  }
}

// Helper: converte o período da assinatura no auto_recurring do Mercado Pago.
// O MP só aceita frequency_type 'days' ou 'months'.
function periodToAutoRecurring(offer: any): { frequency: number; frequency_type: 'months' | 'days' } {
  return { frequency: periodMonths(offer), frequency_type: 'months' };
}

// Helper: data de expiração do acesso a partir de agora + N meses (ISO).
function addMonthsISO(base: Date, months: number): string {
  const d = new Date(base.getTime());
  d.setMonth(d.getMonth() + months);
  return d.toISOString();
}


// Helper: localiza uma oferta pelo ID. Caminho rápido via collection plana
// `offer_index/{offerId}` (ponteiro companyId/projectId/productId, gravado na
// criação da oferta) → 4 gets diretos. Fallback: varredura legada por todas as
// companies/projects/products (ofertas antigas), que faz backfill do índice —
// self-healing, sem migração. A varredura era O(companies×projects×products)
// POR CHAMADA na rota pública de checkout e dominava o custo de leituras do
// Firestore (db nomeado, sem free tier).
export async function findOffer(db: any, offerId: string) {
  // Ponteiros nunca mudam (oferta não troca de produto); cache longo. O miss
  // negativo é curto: bots sondam /checkout/:id com IDs aleatórios e cada miss
  // sem cache dispararia a varredura completa.
  const pointer = await getOrSet<{ companyId: string; projectId: string; productId: string } | null>(
    cacheKey('offeridx', offerId),
    10 * 60 * 1000,
    async () => {
      const idxDoc = await db.collection('offer_index').doc(offerId).get();
      if (idxDoc.exists) {
        const { companyId, projectId, productId } = idxDoc.data() || {};
        if (companyId && projectId && productId) return { companyId, projectId, productId };
      }
      return null;
    }
  );

  if (pointer) {
    const resolved = await resolveOfferByPath(db, offerId, pointer);
    if (resolved !== undefined) return resolved;
    // Ponteiro órfão (oferta deletada por fora): remove e cai na varredura.
    await db.collection('offer_index').doc(offerId).delete().catch(() => {});
    invalidatePrefix(cacheKey('offeridx', offerId));
  }

  // Guarda contra varreduras repetidas por ID inexistente (bots no checkout):
  // um scan que não achou nada vale por 60s.
  const missKey = cacheKey('offerscan-miss', offerId);
  if (cacheGet<boolean>(missKey)) return null;
  const found = await findOfferByScan(db, offerId);
  if (!found) cacheSet(missKey, true, 60 * 1000);
  return found;
}

// Resolve a oferta a partir do ponteiro. Retorna undefined se a oferta não
// existe mais nesse caminho (ponteiro órfão); null se existe mas o produto
// está indisponível para checkout (mesmo comportamento da varredura, que pula
// esses produtos).
async function resolveOfferByPath(
  db: any,
  offerId: string,
  ptr: { companyId: string; projectId: string; productId: string }
) {
  const companyRef = db.collection('companies').doc(ptr.companyId);
  const projectRef = companyRef.collection('projects').doc(ptr.projectId);
  const productRef = projectRef.collection('products').doc(ptr.productId);
  const [offerDoc, productDoc, projectDoc, companyDoc] = await Promise.all([
    productRef.collection('offers').doc(offerId).get(),
    productRef.get(),
    projectRef.get(),
    companyRef.get(),
  ]);
  if (!offerDoc.exists || !productDoc.exists) return undefined;
  if (isProductUnavailableForCheckout(productDoc.data())) return null;
  return {
    offer: { id: offerDoc.id, ...offerDoc.data() } as any,
    product: { id: productDoc.id, ...productDoc.data() } as any,
    project: { id: projectDoc.id, ...projectDoc.data() } as any,
    company: { id: companyDoc.id, ...companyDoc.data() } as any,
    companyId: ptr.companyId,
    projectId: ptr.projectId,
  };
}

// Varredura legada (cara). Só roda quando a oferta ainda não está no
// offer_index; ao encontrar, grava o ponteiro para as próximas chamadas.
async function findOfferByScan(db: any, offerId: string) {
  const companiesSnap = await db.collection('companies').get();
  for (const companyDoc of companiesSnap.docs) {
    const projectsSnap = await companyDoc.ref.collection('projects').get();
    for (const projDoc of projectsSnap.docs) {
      const productsSnap = await projDoc.ref.collection('products').get();
      for (const prodDoc of productsSnap.docs) {
        if (isProductUnavailableForCheckout(prodDoc.data())) continue;
        const offerDoc = await prodDoc.ref.collection('offers').doc(offerId).get();
        if (offerDoc.exists) {
          // Backfill do índice (best-effort; a próxima chamada usa o fast path).
          await db.collection('offer_index').doc(offerId).set({
            companyId: companyDoc.id,
            projectId: projDoc.id,
            productId: prodDoc.id,
            createdAt: new Date().toISOString(),
          }).catch(() => {});
          invalidatePrefix(cacheKey('offeridx', offerId));
          return {
            offer: { id: offerDoc.id, ...offerDoc.data() } as any,
            product: { id: prodDoc.id, ...prodDoc.data() } as any,
            project: { id: projDoc.id, ...projDoc.data() } as any,
            company: { id: companyDoc.id, ...companyDoc.data() } as any,
            companyId: companyDoc.id,
            projectId: projDoc.id,
          };
        }
      }
    }
  }
  return null;
}

// ============================================================
// PUBLIC: Checkout & Webhook routes (no auth required)
// ============================================================

// GET /api/v1/payments/checkout/:offerId - Public checkout data
// Private customer data stays out of the cached public checkout response.
router.post('/checkout/:offerId/prefill', readRateLimitMiddleware, (req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  if (req.body?.renewalToken) return next();
  return authMiddleware('student')(req, res, next);
}, async (req: Request, res: Response) => {
  try {
    const db = getDb();
    const resolved = await findOffer(db, req.params.offerId);
    if (!resolved) return res.status(404).json({ error: 'Offer not found' });
    const scope = { companyId: resolved.companyId, projectId: resolved.projectId,
      productId: resolved.product.id, offerId: req.params.offerId };
    let customerId: string | null;
    if (req.body?.renewalToken) {
      customerId = await getRenewalCheckoutCustomerId(db, req.body.renewalToken, scope);
    } else {
      const user = req.user!;
      customerId = user.companyId === scope.companyId && user.projectId === scope.projectId
        ? user.customerId || user.id : null;
    }
    if (!customerId) return res.status(403).json({ error: 'Prefill unavailable' });
    const customer = (await db.collection('customers').doc(customerId).get()).data();
    if (!customer || customer.companyId !== scope.companyId || customer.projectId !== scope.projectId
      || customer.status === 'inactive' || customer.status === 'blocked') {
      return res.status(403).json({ error: 'Prefill unavailable' });
    }
    return res.json({ name: customer.name || '', email: customer.email || '',
      phone: customer.phone || '', cpf: customer.cpf || '' });
  } catch {
    return res.status(500).json({ error: 'Prefill unavailable' });
  }
});

// Payload cacheado 60s (rota pública com tráfego de bots). O preço COBRADO
// nunca usa este cache: create-preference/process/claim-free releem a oferta.
// PUT/DELETE da oferta invalidam a chave (offers/index.ts).
router.get('/checkout/:offerId', async (req: Request, res: Response) => {
  res.set('Cache-Control', 'private, no-store');
  try {
    const { offerId } = req.params;
    const db = getDb();

    const payload = await getOrSet(cacheKey('checkout', offerId), 60 * 1000, () =>
      buildCheckoutPayload(db, offerId)
    );
    if (!payload) {
      return res.status(404).json({ error: 'Offer not found' });
    }
    res.json(payload);
  } catch (error) {
    console.error('Get checkout data error:', error);
    res.status(500).json({ error: 'Failed to load checkout' });
  }
});

// Monta o payload público do checkout (null se a oferta não existe/indisponível).
async function buildCheckoutPayload(db: any, offerId: string) {
    const result = await findOffer(db, offerId);
    if (!result) {
      return null;
    }

    const { offer: offerData, product: productData, project: projectData, company: companyData } = result;

    // Get MP config — prefer product-level override so the public key matches the access token
    const companyMpConfig = companyData?.integrations?.mercadoPago;
    const productMpConfig = productData?.paymentConfig?.mercadoPago;
    const mpPublicKey = productMpConfig?.publicKey || companyMpConfig?.publicKey || '';
    const mpSandbox = companyMpConfig?.sandbox ?? false;

    // Get tracking config from project
    const trackingConfig = projectData?.integrations?.tracking;

    const checkoutConfig = productData.checkoutConfig
      ? (({ paymentSettings: ps, orderBumps, postPurchase, ...rest }) => ({
          ...rest,
          paymentSettings: ps ? (({ mercadoPagoAccessToken, stripeSecretKey, ...safePs }) => safePs)(ps as any) : undefined,
        }))(productData.checkoutConfig as any)
      : undefined;

    // Return public checkout info (no sensitive data)
    return {
      offer: {
        id: offerData.id,
        name: offerData.name,
        price: offerData.price,
        originalPrice: offerData.originalPrice,
        billingType: offerData.billingType,
        description: offerData.description,
        installments: offerData.installments,
        pixDiscount: offerData.pixDiscount,
        period: offerData.subscriptionConfig?.period || (offerData.billingType === 'yearly' ? 'annual' : null),
        trialDays: offerData.subscriptionConfig?.trialDays || 0,
        manualRenewal: offerData.subscriptionConfig?.manualRenewal === true,
      },
      product: {
        id: productData.id,
        name: productData.name,
        description: productData.description,
        thumbnail: productData.thumbnail,
        // Produto grátis: acesso liberado sem pagamento (claim direto, sem Mercado Pago).
        isFree: productData?.settings?.isFree === true,
        checkoutConfig: publicProductCheckout(checkoutConfig),
      },
      project: {
        id: projectData.id,
        name: projectData.name,
        slug: projectData.slug,
        checkoutOrigins: projectCheckoutOrigins(projectData),
        theme: projectData.theme,
        settings: publicCheckoutSettings(projectData.settings),
        branding: projectData.branding,
      },
      company: {
        id: companyData.id,
        name: companyData.name,
      },
      payment: {
        gateway: usesStripe(productData) ? 'stripe' : 'mercadopago',
        publicKey: usesStripe(productData) ? '' : mpPublicKey,
        sandbox: mpSandbox,
      },
      tracking: publicTrackingConfig(trackingConfig),
    };
}

// POST /api/v1/payments/create-preference - Create Mercado Pago payment preference
router.post('/create-preference', async (req: Request, res: Response) => {
  try {
    const schema = z.object({
      offerId: z.string(),
      customerName: z.string().min(2),
      customerEmail: z.string().trim().toLowerCase().email(),
      customerPhone: z.string().optional(),
      customerCpf: z.string().optional(),
    });

    const { offerId, customerName, customerEmail, customerPhone, customerCpf } = schema.parse(req.body);
    const db = getDb();

    const result = await findOffer(db, offerId);
    if (!result) {
      return res.status(404).json({ error: 'Offer not found' });
    }

    const { offer: offerData, product: productData, companyId, projectId } = result;

    if (usesStripe(productData)) {
      return res.status(409).json({ error: 'Esta oferta usa Stripe. Recarregue o checkout.' });
    }
    // Get MP access token: product-level override takes precedence over company global
    const companyDoc = await db.collection('companies').doc(companyId).get();
    const company = companyDoc.data();
    const rawMpToken =
      productData?.paymentConfig?.mercadoPago?.accessToken ||
      company?.integrations?.mercadoPago?.accessToken;
    const mpAccessToken = rawMpToken ? decryptSecret(rawMpToken) : null;

    if (!mpAccessToken) {
      return res.status(400).json({ error: 'Mercado Pago not configured for this company' });
    }

    // Create Mercado Pago preference using the REST API
    const baseUrl = process.env.PUBLIC_API_ORIGIN || 'http://localhost:8080';

    const preferenceBody = {
      items: [{
        id: offerData.id,
        title: `${productData.name} - ${offerData.name}`,
        description: productData.description || offerData.description || '',
        quantity: 1,
        unit_price: parsePrice(offerData.price),
        currency_id: 'BRL',
      }],
      payer: {
        name: customerName.split(' ')[0],
        surname: customerName.split(' ').slice(1).join(' ') || '',
        email: customerEmail,
        phone: customerPhone ? { number: customerPhone } : undefined,
        identification: customerCpf ? { type: 'CPF', number: customerCpf } : undefined,
      },
      back_urls: {
        success: `${baseUrl}/api/v1/payments/callback/success`,
        failure: `${baseUrl}/api/v1/payments/callback/failure`,
        pending: `${baseUrl}/api/v1/payments/callback/pending`,
      },
      auto_return: 'approved',
      notification_url: mercadoPagoNotificationUrl(companyId),
      external_reference: JSON.stringify({
        offerId,
        productId: productData.id,
        companyId,
        projectId,
        customerEmail,
        customerName,
      }),
      payment_methods: {
        installments: 12,
      },
    };

    const mpResponse = await fetch('https://api.mercadopago.com/checkout/preferences', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${mpAccessToken}`,
      },
      body: JSON.stringify(preferenceBody),
    });

    if (!mpResponse.ok) {
      const errBody = await mpResponse.text();
      console.error('Mercado Pago preference error:', errBody);
      return res.status(500).json({ error: 'Failed to create payment preference' });
    }

    const preference = await mpResponse.json() as any;

    // Save order in Firestore
    const orderData = {
      offerId,
      productId: productData.id,
      companyId,
      projectId,
      customerName,
      customerEmail,
      customerPhone,
      customerCpf,
      amount: parsePrice(offerData.price),
      currency: 'BRL',
      status: 'pending',
      paymentProvider: 'mercadopago',
      preferenceId: preference.id,
      tracking: { client_ip: req.ip || null, user_agent: req.get('User-Agent') || null, event_source_url: metaSourceUrl(req.get('Referer')) || null },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const orderRef = await db.collection('orders').add(orderData);

    res.json({
      preferenceId: preference.id,
      initPoint: preference.init_point,
      sandboxInitPoint: preference.sandbox_init_point,
      orderId: orderRef.id,
    });
  } catch (error) {
    console.error('Create preference error:', error);
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid request', details: error.errors });
    }
    res.status(500).json({ error: 'Failed to create payment' });
  }
});

const stripeRequest = z.object({
  offerId: z.string().regex(/^[a-zA-Z0-9_-]{1,128}$/),
  attemptId: z.string().uuid(),
  customerName: z.string().trim().min(2).max(180),
  customerEmail: z.string().trim().toLowerCase().email().max(254),
  customerCpf: z.string().regex(/^\d{11}$/),
  customerPhone: z.string().regex(/^\d{10,15}$/),
  orderBumpIds: z.array(z.string()).max(0).optional(),
  tracking: z.record(z.unknown()).optional(),
}).strict();

router.post('/stripe-session', rateLimit({ windowMs: 60000, max: 20 }), async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const parsed = stripeRequest.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Confira os dados do comprador.' });
  const { attemptId, tracking, orderBumpIds, ...buyer } = parsed.data;
  try {
    const db = getDb();
    const result = await findOffer(db, buyer.offerId);
    if (!result || result.offer.isActive === false || result.product.settings?.isFree || !usesStripe(result.product)) {
      return res.status(409).json({ error: 'Oferta indisponível para Stripe. Recarregue o checkout.' });
    }
    const { offer, product, companyId, projectId } = result;
    const amount = Math.round(parsePrice(offer.price) * 100) / 100;
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ error: 'Valor da oferta inválido.' });
    }
    const account = await stripeAccount(db, companyId);
    if (!account) return res.status(503).json({ error: 'Pagamento por cartão indisponível no momento.' });
    const recurring = isSubscriptionOffer(offer);
    const manualRenewal = recurring && offer.subscriptionConfig?.manualRenewal === true;
    const { browserReceiptHash, ...otherTracking } = tracking || {};
    const observe = result.project.settings?.checkout?.browserMetaMatching === true
      && typeof browserReceiptHash === 'string' && /^[a-f0-9]{64}$/.test(browserReceiptHash);
    const order = {
      ...buyer, companyId, projectId, productId: product.id, amount, originalAmount: amount,
      recurring, manualRenewal, accessDurationMonths: recurring ? periodMonths(offer) : 0,
      period: recurring ? offer.subscriptionConfig?.period || (offer.billingType === 'yearly' ? 'annual' : 'monthly') : null,
      trialDays: recurring && !manualRenewal ? Number(offer.subscriptionConfig?.trialDays || 0) : 0,
      tracking: {
        ...otherTracking, ...(observe && { browserReceiptHash }),
        client_ip: req.ip || null, user_agent: req.get('User-Agent') || null,
        event_source_url: metaSourceUrl(tracking?.event_source_url) || null,
      },
    };
    const session = await startStripeSession(db, account.client, order, attemptId, product.name + ' - ' + offer.name);
    if (!session) return res.status(409).json({ error: 'Sessão encerrada. Confira seu e-mail antes de tentar novamente.' });
    res.json({ ...session, publicKey: account.publicKey });
  } catch {
    res.status(502).json({ error: 'Não foi possível iniciar o pagamento pela Stripe. Tente novamente.' });
  }
});

// POST /api/v1/payments/process - Transparent Checkout (direct payment via MP API v1)
router.post('/process', async (req: Request, res: Response) => {
  try {
    const schema = z.object({
      offerId: z.string(),
      customerName: z.string().min(2),
      customerEmail: z.string().trim().toLowerCase().email(),
      customerCpf: z.string().min(11),
      customerPhone: z.string().optional(),
      paymentMethod: z.enum(['credit_card', 'pix', 'boleto']),
      cardToken: z.string().optional(),
      installments: z.number().optional(),
      issuerId: z.string().optional(),
      orderBumpIds: z.array(z.string()).max(0).optional(),
      tracking: z.record(z.unknown()).optional(),
    });

    const body = schema.parse(req.body);
    const db = getDb();

    const result = await findOffer(db, body.offerId);
    if (!result) {
      return res.status(404).json({ error: 'Offer not found' });
    }

    const { offer: offerData, product: productData, company: companyData, companyId, projectId } = result;
    const { browserReceiptHash, ...paymentTracking } = body.tracking || {};
    const observeBrowser = result.project.settings?.checkout?.browserMetaMatching === true
      && typeof browserReceiptHash === 'string' && /^[a-f0-9]{64}$/.test(browserReceiptHash);

    if (usesStripe(productData)) {
      return res.status(409).json({ error: 'Esta oferta usa Stripe. Recarregue o checkout.' });
    }
    // Get MP access token: product-level override takes precedence over company global
    const rawMpToken2 =
      productData?.paymentConfig?.mercadoPago?.accessToken ||
      companyData?.integrations?.mercadoPago?.accessToken;
    const mpAccessToken = rawMpToken2 ? decryptSecret(rawMpToken2) : null;
    if (!mpAccessToken) {
      return res.status(400).json({ error: 'Mercado Pago not configured for this company' });
    }

    const baseUrl = process.env.PUBLIC_API_ORIGIN || 'http://localhost:8080';

    // Meses de acesso concedidos por esta compra (ofertas de assinatura/plano).
    // PIX/boleto não recorrem no MP → concedem acesso por N meses e expiram.
    const subAccessMonths = isSubscriptionOffer(offerData) ? periodMonths(offerData) : 0;

    // ── Assinatura no CARTÃO (recorrência automática) ──────────────────────
    // Oferta de assinatura paga no cartão: cria preapproval (renova a cada N meses).
    // PIX/boleto caem para o fluxo de pagamento único abaixo (acesso por N meses).
    const manualRenewal = offerData.subscriptionConfig?.manualRenewal === true;
    if (isSubscriptionOffer(offerData) && body.paymentMethod === 'credit_card' && !manualRenewal) {
      if (!body.cardToken) {
        return res.status(400).json({ error: 'Card token is required for subscription payments' });
      }

      const recurringAmount = Math.round(
        parsePrice(offerData.subscriptionConfig?.recurringPrice ?? offerData.price) * 100
      ) / 100;
      if (recurringAmount <= 0) {
        return res.status(400).json({
          error: 'Invalid subscription price',
          detail: 'Configure o valor recorrente da oferta de assinatura.',
        });
      }

      const recurrence = periodToAutoRecurring(offerData);
      const externalReference = JSON.stringify({
        o: body.offerId,
        p: productData.id,
        c: companyId,
        r: projectId,
        e: body.customerEmail,
        sub: 1,
      });

      const trialDays = parseInt(String(offerData.subscriptionConfig?.trialDays ?? 0), 10) || 0;

      const preapprovalBody: any = {
        reason: `${productData.name} - ${offerData.name}`,
        external_reference: externalReference,
        payer_email: body.customerEmail,
        card_token_id: body.cardToken,
        back_url: `${baseUrl}/checkout/success`,
        // Roteia as notificações da assinatura (renovação/cancelamento) para o tenant certo,
        // independente da config de webhook do painel do MP.
        notification_url: mercadoPagoNotificationUrl(companyId),
        status: 'authorized',
        auto_recurring: {
          frequency: recurrence.frequency,
          frequency_type: recurrence.frequency_type,
          transaction_amount: recurringAmount,
          currency_id: 'BRL',
          ...(trialDays > 0
            ? { free_trial: { frequency: trialDays, frequency_type: 'days' } }
            : {}),
        },
      };

      const preapprovalResponse = await fetch('https://api.mercadopago.com/preapproval', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${mpAccessToken}`,
          'X-Idempotency-Key': `${body.offerId}-${body.customerEmail}-sub`,
        },
        body: JSON.stringify(preapprovalBody),
      });

      const preapprovalResult = await preapprovalResponse.json() as any;

      if (!preapprovalResponse.ok) {
        console.error('MP preapproval error status:', preapprovalResponse.status, 'body:', JSON.stringify(preapprovalResult));
        const causeDescription = preapprovalResult.cause?.map((c: any) => `[${c.code}] ${c.description}`).join(', ');
        return res.status(400).json({
          error: 'Subscription failed',
          detail: causeDescription || preapprovalResult.message || 'Não foi possível criar a assinatura.',
        });
      }

      // status do MP: 'authorized' = ativa (cobra imediato), 'pending' = aguardando
      const subStatus = preapprovalResult.status === 'authorized' ? 'active' : 'pending';

      const subscriptionData = {
        preapprovalId: String(preapprovalResult.id),
        offerId: body.offerId,
        productId: productData.id,
        companyId,
        projectId,
        customerName: body.customerName,
        customerEmail: body.customerEmail,
        customerPhone: body.customerPhone || '',
        customerCpf: body.customerCpf,
        amount: recurringAmount,
        currency: 'BRL',
        tracking: {
          ...paymentTracking,
          client_ip: req.ip || null,
          user_agent: req.get('User-Agent') || null,
          event_source_url: metaSourceUrl(body.tracking?.event_source_url) || null,
        },
        period: offerData.subscriptionConfig?.period || 'monthly',
        frequency: recurrence.frequency,
        frequencyType: recurrence.frequency_type,
        trialDays,
        status: subStatus,
        mpStatus: preapprovalResult.status,
        nextPaymentDate: preapprovalResult.next_payment_date || null,
        paymentProvider: 'mercadopago',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const subRef = await db.collection('subscriptions').add(subscriptionData);

      // Se autorizada, o acesso é liberado já (a 1ª cobrança é confirmada via
      // webhook subscription_authorized_payment, mas a assinatura está ativa).
      // O acesso vale pelo período (+ trial); cada renovação no cartão estende a validade.
      if (subStatus === 'active') {
        const accessRef = {
          e: body.customerEmail,
          c: companyId,
          r: projectId,
          p: productData.id,
          customerName: body.customerName,
          customerPhone: body.customerPhone,
          customerCpf: body.customerCpf,
        };
        const accessExpiresAt = addMonthsISO(new Date(), subAccessMonths + Math.ceil(trialDays / 30));
        await grantCustomerAccess(
          db,
          accessRef,
          { transaction_amount: recurringAmount, payer: { first_name: body.customerName } },
          undefined,
          accessExpiresAt,
        );
      }

      return res.json({
        status: subStatus === 'active' ? 'paid' : 'pending',
        subscriptionId: subRef.id,
        preapprovalId: String(preapprovalResult.id),
        recurring: true,
        statusDetail: preapprovalResult.status,
      });
    }
    // ── Fim assinatura ─────────────────────────────────────────────────────

    // Calculate total amount (offer + order bumps)
    let totalAmount = parsePrice(offerData.price);
    const selectedBumps: any[] = [];

    if (body.orderBumpIds && body.orderBumpIds.length > 0 && productData.checkoutConfig?.orderBumps) {
      for (const bumpId of body.orderBumpIds) {
        const bump = productData.checkoutConfig.orderBumps.find((b: any) => b.id === bumpId && b.enabled);
        if (bump) {
          totalAmount += parsePrice(bump.price);
          selectedBumps.push(bump);
        }
      }
    }

    // Apply PIX discount if applicable. O toggle do checkout é autoritativo:
    // se desligado explicitamente, não há desconto (mesmo com pixDiscount na oferta).
    if (body.paymentMethod === 'pix') {
      const ps = productData.checkoutConfig?.paymentSettings;
      const pixDiscount = ps?.enablePixDiscount === false
        ? 0
        : (Number(ps?.pixDiscount) || Number(offerData.pixDiscount) || 0);
      if (pixDiscount > 0) {
        totalAmount = totalAmount * (1 - pixDiscount / 100);
      }
    }

    totalAmount = Math.round(totalAmount * 100) / 100;

    console.log(`[process] offerId=${body.offerId} rawPrice=${offerData.price} totalAmount=${totalAmount}`);

    if (totalAmount <= 0) {
      return res.status(400).json({
        error: 'Invalid offer price',
        detail: `Offer price is invalid (parsed to ${totalAmount} from raw value: "${offerData.price}"). Please check the offer configuration.`,
      });
    }

    // Build items array
    const items: any[] = [{
      id: offerData.id,
      title: `${productData.name} - ${offerData.name}`,
      description: productData.description || offerData.description || '',
      quantity: 1,
      unit_price: parsePrice(offerData.price),
    }];

    for (const bump of selectedBumps) {
      items.push({
        id: bump.id,
        title: bump.name,
        description: bump.description || '',
        quantity: 1,
        unit_price: parsePrice(bump.price),
      });
    }

    // Build MP payment body
    const paymentBody: any = {
      transaction_amount: totalAmount,
      description: `${productData.name} - ${offerData.name}`,
      payment_method_id: body.paymentMethod === 'pix' ? 'pix' : body.paymentMethod === 'boleto' ? 'bolbradesco' : undefined,
      payer: {
        email: body.customerEmail,
        first_name: body.customerName.split(' ')[0],
        last_name: body.customerName.split(' ').slice(1).join(' ') || '',
        identification: {
          type: 'CPF',
          number: body.customerCpf.replace(/\D/g, ''),
        },
        address: {
          zip_code: '06454000', // Default zip code as we don't ask for address yet
          street_name: 'Av. Tamboré',
          street_number: 1,
          neighborhood: 'Tamboré',
          city: 'Barueri',
          federal_unit: 'SP'
        }
      },
      notification_url: mercadoPagoNotificationUrl(companyId),
      external_reference: JSON.stringify({
        // Minimal data to fit 256 chars limit
        o: body.offerId,
        p: productData.id,
        c: companyId,
        r: projectId,
        // A extensão do produto principal já está em accessDurationMonths. Para
        // os demais bumps, envia os IDs curtos da configuração e os resolve ao
        // conceder o acesso. Isso mantém a referência externa abaixo do limite
        // do Mercado Pago mesmo com vários adicionais e e-mails longos.
        b: [...new Set(selectedBumps
          .filter((b: any) => b.productId && b.productId !== productData.id)
          .map((b: any) => b.id)
          .filter(Boolean))],
        e: body.customerEmail
      }),
    };

    if (body.paymentMethod === 'credit_card') {
      if (!body.cardToken) {
        return res.status(400).json({ error: 'Card token is required for credit card payments' });
      }
      paymentBody.token = body.cardToken;
      paymentBody.installments = body.installments || 1;
      if (body.issuerId) {
        paymentBody.issuer_id = body.issuerId;
      }
    }

    // Call MP API v1/payments
    const mpResponse = await fetch('https://api.mercadopago.com/v1/payments', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${mpAccessToken}`,
        'X-Idempotency-Key': `${body.offerId}-${body.customerEmail}-${Date.now()}`,
      },
      body: JSON.stringify(paymentBody),
    });

    const mpResult = await mpResponse.json() as any;

    if (!mpResponse.ok) {
      console.error('MP payment error status:', mpResponse.status, 'body:', JSON.stringify(mpResult));
      console.error('MP payment request amount:', totalAmount, 'method:', body.paymentMethod);
      const causeDescription = mpResult.cause?.map((c: any) => `[${c.code}] ${c.description}`).join(', ');
      return res.status(400).json({
        error: 'Payment failed',
        detail: causeDescription || mpResult.message || 'Unknown error',
      });
    }

    // Map MP status
    const statusMap: Record<string, string> = {
      approved: 'paid',
      pending: 'pending',
      in_process: 'pending',
      rejected: 'failed',
      cancelled: 'cancelled',
    };

    const orderStatus = statusMap[mpResult.status] || 'pending';

    // Save order in Firestore
    const paidAt = mpResult.status === 'approved' ? new Date().toISOString() : null;
    const orderData = {
      offerId: body.offerId,
      productId: productData.id,
      companyId,
      projectId,
      customerName: body.customerName,
      customerEmail: body.customerEmail,
      customerPhone: body.customerPhone,
      customerCpf: body.customerCpf,
      amount: totalAmount,
      originalAmount: parsePrice(offerData.price),
      orderBumps: selectedBumps.map(b => ({
        id: b.id,
        productId: b.productId,
        name: b.name,
        price: parsePrice(b.price),
        ...(Number(b.extensionMonths) > 0 ? { extensionMonths: Number(b.extensionMonths) } : {}),
      })),
      currency: 'BRL',
      status: orderStatus,
      tracking: {
        ...paymentTracking,
        ...(observeBrowser && { browserReceiptHash }),
        client_ip: req.ip || null,
        user_agent: req.get('User-Agent') || null,
        event_source_url: metaSourceUrl(body.tracking?.event_source_url) || null,
      },
      paymentProvider: 'mercadopago',
      paymentMethod: body.paymentMethod,
      paymentId: String(mpResult.id),
      paymentStatus: mpResult.status,
      paymentStatusDetail: mpResult.status_detail,
      installments: body.installments || 1,
      // Plano pré-pago: concede acesso pelo período e expira. Um bump do mesmo
      // produto pode acrescentar meses (ex.: "+1 ano de acesso").
      accessDurationMonths: (subAccessMonths || 0) + selectedBumps
        .filter((b: any) => b.productId === productData.id)
        .reduce((months: number, b: any) => months + Math.max(0, Number(b.extensionMonths) || 0), 0),
      recurring: subAccessMonths > 0,
      manualRenewal,
      period: subAccessMonths > 0 ? (offerData.subscriptionConfig?.period || 'monthly') : null,
      paidAt,
      ...(paidAt ? scheduleInvoiceWebhook(paidAt) : {}),
      // Valor líquido + taxa real da plataforma (quando o MP já retorna no ato — ex: cartão aprovado)
      ...extractMpFeeFields(mpResult),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const orderRef = await db.collection('orders').add(orderData);

    // If approved immediately (credit card), grant access
    if (orderStatus === 'paid') {
      const accessRef = JSON.parse(paymentBody.external_reference);
      // Ensure we have phone/cpf from body if available
      if (body.customerPhone) accessRef.customerPhone = body.customerPhone;
      if (body.customerCpf) accessRef.customerCpf = body.customerCpf;
      
      await grantCustomerAccess(db, accessRef, mpResult, orderRef.id);
    }

    // Build response
    const response: any = {
      status: orderStatus,
      orderId: orderRef.id,
      statusDetail: mpResult.status_detail,
    };

    // For PIX, include QR code data
    if (body.paymentMethod === 'pix' && mpResult.point_of_interaction?.transaction_data) {
      const txData = mpResult.point_of_interaction.transaction_data;
      response.pixQrCode = txData.qr_code;
      response.pixQrCodeBase64 = txData.qr_code_base64;
      response.pixExpirationDate = mpResult.date_of_expiration;
      response.ticketUrl = mpResult.transaction_details?.external_resource_url;
    }

    // For Boleto, include URL and barcode
    if (body.paymentMethod === 'boleto' && mpResult.transaction_details) {
      response.boletoUrl = mpResult.transaction_details.external_resource_url;
      response.boletoBarcode = mpResult.barcode?.content || '';
    }

    res.json(response);
  } catch (error) {
    console.error('Process payment error:', error);
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid request', details: error.errors });
    }
    res.status(500).json({ error: 'Failed to process payment' });
  }
});

// POST /api/v1/payments/claim-free - Acesso a produto grátis (sem pagamento/Mercado Pago)
router.post('/claim-free', async (req: Request, res: Response) => {
  try {
    const schema = z.object({
      offerId: z.string(),
      customerName: z.string().min(2),
      customerEmail: z.string().trim().toLowerCase().email(),
      customerPhone: z.string().optional(),
      customerCpf: z.string().optional(),
    });

    const body = schema.parse(req.body);
    const db = getDb();

    const result = await findOffer(db, body.offerId);
    if (!result) {
      return res.status(404).json({ error: 'Offer not found' });
    }

    const { offer: offerData, product: productData, companyId, projectId } = result;

    // Só libera grátis se o produto estiver marcado como grátis OU a oferta tiver preço 0.
    // Evita que alguém "reivindique" de graça um produto pago manipulando a chamada.
    const isFree = productData?.settings?.isFree === true || parsePrice(offerData.price) === 0;
    if (!isFree) {
      return res.status(400).json({ error: 'This offer is not free' });
    }

    // Registra o pedido (valor 0, já pago). Reaproveita o fluxo de acesso/magic link.
    const orderData = {
      offerId: body.offerId,
      productId: productData.id,
      companyId,
      projectId,
      customerName: body.customerName,
      customerEmail: body.customerEmail,
      customerPhone: body.customerPhone,
      customerCpf: body.customerCpf,
      amount: 0,
      currency: 'BRL',
      status: 'paid',
      paymentProvider: 'free',
      paymentMethod: 'free',
      accessDurationMonths: 0,
      recurring: false,
      paidAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const orderRef = await db.collection('orders').add(orderData);

    const accessRef: any = {
      o: body.offerId,
      p: productData.id,
      c: companyId,
      r: projectId,
      e: body.customerEmail,
      customerName: body.customerName,
      customerPhone: body.customerPhone,
      customerCpf: body.customerCpf,
    };

    await grantCustomerAccess(db, accessRef, { transaction_amount: 0, payer: {} }, orderRef.id);

    res.json({ status: 'paid', orderId: orderRef.id });
  } catch (error) {
    console.error('Claim free product error:', error);
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid request', details: error.errors });
    }
    res.status(500).json({ error: 'Failed to claim free product' });
  }
});

// GET /api/v1/payments/status/:orderId - Check order status (for PIX polling)
router.get('/status/:orderId', async (req: Request, res: Response) => {
  try {
    const { orderId } = req.params;
    const db = getDb();

    const orderDoc = await db.collection('orders').doc(orderId).get();
    if (!orderDoc.exists) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const order = orderDoc.data();

    // If still pending, check MP for latest status
    if (order.status === 'pending' && order.paymentProvider !== 'stripe' && order.paymentId) {
      const companyDoc = await db.collection('companies').doc(order.companyId).get();
      const rawToken = companyDoc.data()?.integrations?.mercadoPago?.accessToken;
      const mpAccessToken = rawToken ? decryptSecret(rawToken) : null;

      if (mpAccessToken) {
        const mpResponse = await fetch(`https://api.mercadopago.com/v1/payments/${order.paymentId}`, {
          headers: { 'Authorization': `Bearer ${mpAccessToken}` },
        });

        if (mpResponse.ok) {
          const payment = await mpResponse.json() as any;
          const statusMap: Record<string, string> = {
            approved: 'paid', pending: 'pending', in_process: 'pending',
            rejected: 'failed', cancelled: 'cancelled', refunded: 'refunded',
          };
          const newStatus = statusMap[payment.status] || 'pending';

          if (newStatus !== order.status) {
            const paidAt = payment.status === 'approved' ? new Date().toISOString() : order.paidAt;
            await orderDoc.ref.update({
              status: newStatus,
              paymentStatus: payment.status,
              paidAt,
              ...(newStatus === 'paid' && paidAt && order.paymentProvider === 'mercadopago'
                ? scheduleInvoiceWebhook(paidAt)
                : {}),
              ...((newStatus === 'cancelled' || newStatus === 'refunded')
                ? cancelScheduledInvoiceWebhook(`order_${newStatus}`)
                : {}),
              ...extractMpFeeFields(payment),
              updatedAt: new Date().toISOString(),
            });

            const externalRef = payment.external_reference ? JSON.parse(payment.external_reference) : {};

            if (newStatus === 'paid') {
              await grantCustomerAccess(db, externalRef, payment, orderDoc.id);
            } else if (newStatus === 'cancelled' || newStatus === 'refunded') {
              await revokeCustomerAccess(db, externalRef, payment, newStatus);
            }

            return res.json({ 
              status: newStatus, 
              paidAt: payment.status === 'approved' ? new Date().toISOString() : null,

            });
          }
        }
      }
    }

    res.json({
      status: order.fulfillmentUntil !== undefined && order.status === 'paid' && !order.fulfilledAt ? 'pending' : order.status,
      paidAt: order.paidAt || null,

    });
  } catch (error) {
    console.error('Get order status error:', error);
    res.status(500).json({ error: 'Failed to get order status' });
  }
});

// POST /api/v1/payments/webhook/:companyId
router.post('/webhook/:companyId', async (req: Request, res: Response) => {
  try {
    const { companyId } = req.params;
    const secret = process.env.MP_WEBHOOK_SIGNING_SECRET;
    if (!secret) return res.status(503).json({ error: 'Webhook signing key is not configured' });
    const resourceId = verifiedMercadoPagoResource(req, secret);
    if (!resourceId) return res.status(401).json({ error: 'Invalid webhook signature' });
    const eventType: string = req.body?.type || '';

    const db = getDb();

    // Get company's MP access token
    const companyDoc = await db.collection('companies').doc(companyId).get();
    const company = companyDoc.data();
    const rawMpAccessToken = company?.integrations?.mercadoPago?.accessToken;
    const mpAccessToken = rawMpAccessToken ? decryptSecret(rawMpAccessToken) : null;

    if (!mpAccessToken) {
      console.error(`[Webhook MP] No access token for company ${companyId}`);
      return res.status(200).json({ ok: true });
    }

    // ── Assinaturas (recorrência) ──────────────────────────────────────────
    if (eventType === 'subscription_preapproval' || eventType === 'preapproval') {
      await handlePreapprovalEvent(db, mpAccessToken, String(resourceId || ''));
      return res.status(200).json({ ok: true });
    }
    if (eventType === 'subscription_authorized_payment') {
      await handleAuthorizedPaymentEvent(db, mpAccessToken, companyId, String(resourceId || ''));
      return res.status(200).json({ ok: true });
    }

    // Daqui pra baixo: somente pagamentos avulsos.
    if (eventType !== 'payment') {
      return res.status(200).json({ ok: true });
    }

    const paymentId = resourceId;
    if (!paymentId) {
      return res.status(200).json({ ok: true });
    }

    // Fetch payment details from Mercado Pago
    const mpResponse = await fetch(`https://api.mercadopago.com/v1/payments/${paymentId}`, {
      headers: { 'Authorization': `Bearer ${mpAccessToken}` },
    });

    if (!mpResponse.ok) {
      console.error('[Webhook MP] Failed to fetch payment:', await mpResponse.text());
      return res.status(200).json({ ok: true });
    }

    const payment = await mpResponse.json() as any;
    const externalRef = payment.external_reference ? JSON.parse(payment.external_reference) : {};
    if ((externalRef.c || externalRef.companyId) !== companyId) return res.status(200).json({ ok: true });

    // Map MP status to our status
    const statusMap: Record<string, string> = {
      approved: 'paid',
      pending: 'pending',
      in_process: 'pending',
      rejected: 'failed',
      cancelled: 'cancelled',
      refunded: 'refunded',
    };

    const orderStatus = statusMap[payment.status] || 'pending';

    // Idempotency: skip if this payment_id was already processed as 'paid'
    const alreadyProcessedSnap = await db.collection('orders')
      .where('paymentId', '==', String(paymentId))
      .where('companyId', '==', companyId)
      .where('status', '==', 'paid')
      .limit(1)
      .get();

    if (!alreadyProcessedSnap.empty && orderStatus === 'paid') {
      console.log(`[Webhook MP] payment_id=${paymentId} already processed, skipping`);
      return res.status(200).json({ ok: true, skipped: true });
    }

    // Find order: first by preferenceId (redirect flow), then by paymentId (transparent flow)
    let orderDoc: FirebaseFirestore.QueryDocumentSnapshot | null = null;

    if (payment.preference_id) {
      const byPrefSnap = await db.collection('orders')
        .where('preferenceId', '==', payment.preference_id)
        .limit(1)
        .get();
      if (!byPrefSnap.empty) orderDoc = byPrefSnap.docs[0];
    }

    if (!orderDoc) {
      const byPaymentIdSnap = await db.collection('orders')
        .where('paymentId', '==', String(paymentId))
        .limit(1)
        .get();
      if (!byPaymentIdSnap.empty) orderDoc = byPaymentIdSnap.docs[0];
    }

    if (orderDoc) {
      const existingOrder = orderDoc.data();
      const amount = Number(payment.transaction_amount);
      if (existingOrder.companyId !== companyId || payment.currency_id !== (existingOrder.currency || 'BRL') ||
        !Number.isFinite(amount) || Math.round(Number(existingOrder.amount) * 100) !== Math.round(amount * 100)) {
        return res.status(200).json({ ok: true, ignored: true });
      }

      // Claim atômico do grant: o MP dispara eventos quase simultâneos para o
      // mesmo pagamento e ambos passavam na checagem de idempotência acima
      // (os dois leem o pedido ainda 'pending'). O grant duplicado estendia o
      // acesso pré-pago em dobro (3+3 meses). A transação garante que só o
      // webhook que efetivamente vira o status para 'paid' concede o acesso.
      let shouldGrant = false;
      await db.runTransaction(async (tx: FirebaseFirestore.Transaction) => {
        const fresh = await tx.get(orderDoc!.ref);
        const cur = fresh.data() || {};
        shouldGrant = orderStatus === 'paid' && cur.status !== 'paid';
        const paidAt = payment.status === 'approved' ? (cur.paidAt || new Date().toISOString()) : (cur.paidAt || null);
        tx.update(orderDoc!.ref, {
          status: orderStatus,
          paymentId: String(paymentId),
          paymentStatus: payment.status,
          paymentMethod: payment.payment_method_id,
          paidAt,
          ...(shouldGrant && paidAt && cur.paymentProvider === 'mercadopago'
            ? scheduleInvoiceWebhook(paidAt)
            : {}),
          ...((orderStatus === 'cancelled' || orderStatus === 'refunded') && cur.invoiceStatus === 'scheduled'
            ? cancelScheduledInvoiceWebhook(`order_${orderStatus}`)
            : {}),
          // Valor líquido + taxa real da plataforma (o "valor descontado" do painel MP)
          ...extractMpFeeFields(payment),
          updatedAt: new Date().toISOString(),
        });
      });

      // Merge orderBumps from external_reference into order document if missing
      const bumpIds: string[] = externalRef.b || [];
      if (bumpIds.length > 0 && (!existingOrder.orderBumps || existingOrder.orderBumps.length === 0)) {
        // Re-hydrate bump names from product config if possible
        const productId = externalRef.p || externalRef.productId;
        const companyIdRef = externalRef.c || externalRef.companyId;
        const projectIdRef = externalRef.r || externalRef.projectId;
        try {
          const productDoc = await db.collection('companies').doc(companyIdRef)
            .collection('projects').doc(projectIdRef)
            .collection('products').doc(productId).get();
          const configBumps: any[] = productDoc.data()?.checkoutConfig?.orderBumps || [];
          const hydratedBumps = bumpIds.map((bid: string) => {
            const found = configBumps.find((b: any) => b.id === bid);
            return found ? { id: bid, name: found.name, price: found.price } : { id: bid };
          });
          await orderDoc.ref.update({ orderBumps: hydratedBumps });
        } catch (e) {
          console.warn('[Webhook MP] Could not hydrate bumps for order:', e);
        }
      }

      if (orderStatus === 'paid' && shouldGrant) {
        await grantCustomerAccess(db, externalRef, payment, orderDoc.id);
      } else if (orderStatus === 'cancelled' || orderStatus === 'refunded') {
        await revokeCustomerAccess(db, externalRef, payment, orderStatus);
      }
    } else {
      console.warn(`[Webhook MP] No order found for payment_id=${paymentId} preference_id=${payment.preference_id}`);
    }

    res.status(200).json({ ok: true });
  } catch (error) {
    console.error('[Webhook MP] Error:', error);
    res.status(200).json({ ok: true }); // Always return 200 to MP
  }
});

// ── Cron: lembretes de renovação (planos pré-pagos via PIX/boleto) ──────────
// Guard: header x-cron-secret == JOBS_CRON_SECRET (segredo de cron compartilhado)
// ou superadmin autenticado (disparo manual).
function cronGuard(req: Request, res: Response, next: NextFunction) {
  const secret = process.env.JOBS_CRON_SECRET;
  const provided = req.header('x-cron-secret');
  if (secret && provided && provided === secret) return next();
  return authMiddleware('superadmin')(req, res, next);
}

// POST /api/v1/payments/cron/invoice-webhooks
// Envia à DIGISAN somente vendas Mercado Pago feitas pela Estrutura Digital que
// completaram 7 dias e continuam pagas.
router.post('/cron/invoice-webhooks', cronGuard, async (req: Request, res: Response) => {
  try {
    const max = Number(req.query.max || 25);
    const result = await processDueInvoiceWebhooks(getDb(), max);
    return res.json({ ok: true, delayDays: INVOICE_DELAY_DAYS, ...result });
  } catch (error: any) {
    console.error('[invoice-webhooks] erro no processamento:', error);
    return res.status(500).json({ ok: false, error: error?.message || 'Falha ao processar emissões fiscais' });
  }
});

// POST /api/v1/payments/cron/renewal-reminders
// Acessos pré-pagos (autoRenew=false) que expiram nos próximos N dias e ainda não
// receberam lembrete → envia o e-mail de renovação e marca para não repetir.
router.post('/cron/renewal-reminders', cronGuard, async (_req: Request, res: Response) => {
  try {
    const db = getDb();
    const now = new Date();
    const windowEnd = new Date(now.getTime() + RENEWAL_REMINDER_DAYS * 24 * 60 * 60 * 1000);

    let snap;
    try {
      snap = await db.collectionGroup('enrollments')
        .where('expiresAt', '>=', now.toISOString())
        .where('expiresAt', '<=', windowEnd.toISOString())
        .get();
    } catch (idxErr: any) {
      console.error('[renewal-reminders] query falhou (índice collectionGroup em enrollments.expiresAt?):', idxErr?.message);
      return res.status(200).json({ ok: false, error: 'index_required', detail: idxErr?.message });
    }

    let sent = 0, skipped = 0, failed = 0;

    for (const doc of snap.docs) {
      const e = doc.data();
      if (e.autoRenew !== false) { skipped++; continue; }          // cartão renova sozinho
      if (e.renewalReminderSentAt) { skipped++; continue; }        // já lembrado neste ciclo
      if (!e.expiresAt || !e.companyId || !e.projectId || !e.productId || !e.customerId) { skipped++; continue; }

      try {
        const [customerDoc, productDoc, projectDoc] = await Promise.all([
          db.collection('customers').doc(e.customerId).get(),
          db.collection('companies').doc(e.companyId).collection('projects').doc(e.projectId).collection('products').doc(e.productId).get(),
          db.collection('companies').doc(e.companyId).collection('projects').doc(e.projectId).get(),
        ]);
        const customer = customerDoc.data();
        const product = productDoc.data();
        const project = projectDoc.data();
        if (!customer?.email || !product) { skipped++; continue; }

        let offer: any = null;
        if (e.renewalOfferId) {
          const offerDoc = await productDoc.ref.collection('offers').doc(e.renewalOfferId).get();
          offer = offerDoc.data();
        }

        const base = project?.payDomain ? `https://${project.payDomain}`
          : project?.appDomain ? `https://${project.appDomain}`
          : (process.env.FRONTEND_URL || 'http://localhost:5173');
        // Never send a reminder that only points to the home page or a disabled checkout.
        if (!offer || offer.status === 'inactive' || offer.isActive === false) { skipped++; continue; }
        const renewalLink = await createRenewalCheckoutLink(db, {
          baseUrl: base, customerId: e.customerId, companyId: e.companyId,
          projectId: e.projectId, productId: e.productId, offerId: e.renewalOfferId,
        });

        const price = offer?.price != null
          ? `R$ ${Number(offer.price).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
          : '';
        const period = offer?.subscriptionConfig?.period;
        const periodSuffix = period === 'annual' ? '/ano' : period === 'semiannual' ? '/semestre'
          : period === 'quarterly' ? '/trimestre' : period === 'monthly' ? '/mês' : '';

        const daysLeft = Math.max(0, Math.ceil((new Date(e.expiresAt).getTime() - now.getTime()) / (24 * 60 * 60 * 1000)));
        const daysLeftLabel = daysLeft <= 0 ? 'hoje' : daysLeft === 1 ? '1 dia' : `${daysLeft} dias`;

        const result = await processNotification({
          event: 'renewal_reminder',
          tenantId: e.companyId,
          projectId: e.projectId,
          recipientEmail: customer.email,
          recipientName: customer.name || '',
          variables: {
            student_name: (customer.name || '').split(' ')[0] || 'aluno(a)',
            product_name: product.name || 'seu produto',
            tenant_name: project?.name || 'Estrutura Digital',
            days_left: daysLeftLabel,
            renewal_link: renewalLink,
            price,
            period_suffix: periodSuffix,
          },
        });

        if (result.success) {
          await doc.ref.update({ renewalReminderSentAt: now.toISOString(), updatedAt: now.toISOString() });
          sent++;
        } else {
          console.warn('[renewal-reminders] e-mail falhou:', customer.email, result.error);
          failed++;
        }
      } catch (innerErr: any) {
        console.warn('[renewal-reminders] erro ao processar matrícula:', innerErr?.message);
        failed++;
      }
    }

    console.log(`[renewal-reminders] candidatos=${snap.size} enviados=${sent} pulados=${skipped} falhas=${failed}`);
    res.json({ ok: true, candidates: snap.size, sent, skipped, failed });
  } catch (error: any) {
    console.error('[renewal-reminders] error:', error?.message);
    res.status(500).json({ ok: false, error: 'Failed to run renewal reminders' });
  }
});

// Helper: evento de status da assinatura (preapproval).
// Atualiza o status local e revoga acesso se foi cancelada/pausada.
async function handlePreapprovalEvent(db: any, mpAccessToken: string, preapprovalId: string) {
  try {
    if (!preapprovalId) return;

    const mpResponse = await fetch(`https://api.mercadopago.com/preapproval/${preapprovalId}`, {
      headers: { 'Authorization': `Bearer ${mpAccessToken}` },
    });
    if (!mpResponse.ok) {
      console.error('[Webhook MP] Failed to fetch preapproval:', await mpResponse.text());
      return;
    }
    const preapproval = await mpResponse.json() as any;

    const snap = await db.collection('subscriptions')
      .where('preapprovalId', '==', String(preapprovalId))
      .limit(1)
      .get();
    if (snap.empty) {
      console.warn(`[Webhook MP] No subscription found for preapproval ${preapprovalId}`);
      return;
    }
    const subDoc = snap.docs[0];
    const sub = subDoc.data();
    const previousStatus = sub.status;

    // MP: pending | authorized | paused | cancelled
    const localStatus = preapproval.status === 'authorized' ? 'active'
      : preapproval.status === 'cancelled' ? 'cancelled'
      : preapproval.status === 'paused' ? 'paused'
      : 'pending';

    await subDoc.ref.update({
      status: localStatus,
      mpStatus: preapproval.status,
      nextPaymentDate: preapproval.next_payment_date || sub.nextPaymentDate || null,
      updatedAt: new Date().toISOString(),
    });

    // Assinatura encerrada/pausada → revoga o acesso ao produto.
    if (localStatus === 'cancelled' || localStatus === 'paused') {
      const ref = {
        customerEmail: sub.customerEmail,
        companyId: sub.companyId,
        projectId: sub.projectId,
        productId: sub.productId,
      };
      await revokeCustomerAccess(db, ref, {}, localStatus);
    }

    // Ativou agora (ex.: estava pending e o cartão foi aprovado) → concede acesso.
    // O guard evita duplicar com a concessão feita na criação da assinatura.
    if (localStatus === 'active' && previousStatus !== 'active') {
      const ref = {
        e: sub.customerEmail,
        c: sub.companyId,
        r: sub.projectId,
        p: sub.productId,
        customerName: sub.customerName,
        customerPhone: sub.customerPhone,
        customerCpf: sub.customerCpf,
      };
      await grantCustomerAccess(
        db,
        ref,
        { transaction_amount: sub.amount, payer: { first_name: sub.customerName } },
        undefined,
      );
    }
  } catch (err) {
    console.error('[Webhook MP] handlePreapprovalEvent error:', err);
  }
}

// Helper: evento de cobrança recorrente (subscription_authorized_payment).
// Cada renovação gera um authorized_payment; registramos a cobrança e
// (re)concedemos o acesso quando aprovada.
async function handleAuthorizedPaymentEvent(db: any, mpAccessToken: string, companyId: string, authPaymentId: string) {
  try {
    if (!authPaymentId) return;

    const mpResponse = await fetch(`https://api.mercadopago.com/authorized_payments/${authPaymentId}`, {
      headers: { 'Authorization': `Bearer ${mpAccessToken}` },
    });
    if (!mpResponse.ok) {
      console.error('[Webhook MP] Failed to fetch authorized_payment:', await mpResponse.text());
      return;
    }
    const authPayment = await mpResponse.json() as any;
    const preapprovalId = authPayment.preapproval_id;

    const snap = await db.collection('subscriptions')
      .where('preapprovalId', '==', String(preapprovalId))
      .limit(1)
      .get();
    if (snap.empty) {
      console.warn(`[Webhook MP] No subscription for authorized_payment preapproval=${preapprovalId}`);
      return;
    }
    const subDoc = snap.docs[0];
    const sub = subDoc.data();

    // status do authorized_payment: processed | recycling | scheduled | ...
    // payment.status: approved | rejected | ...
    const paymentStatus = authPayment.payment?.status || authPayment.status;
    const approved = authPayment.status === 'processed' || paymentStatus === 'approved';
    const amount = authPayment.transaction_amount ?? sub.amount;

    // Idempotência: não registrar a mesma cobrança duas vezes.
    const dupSnap = await db.collection('orders')
      .where('paymentId', '==', String(authPayment.payment?.id || authPaymentId))
      .limit(1)
      .get();
    if (!dupSnap.empty) {
      console.log(`[Webhook MP] authorized_payment ${authPaymentId} já registrado, pulando`);
      return;
    }

    // Registra a cobrança recorrente como um pedido.
    const paidAt = approved ? new Date().toISOString() : null;
    await db.collection('orders').add({
      offerId: sub.offerId,
      productId: sub.productId,
      companyId: sub.companyId,
      projectId: sub.projectId,
      subscriptionId: subDoc.id,
      preapprovalId: String(preapprovalId),
      customerName: sub.customerName,
      customerEmail: sub.customerEmail,
      customerPhone: sub.customerPhone,
      ...(sub.tracking && !sub.lastPaymentAt ? { tracking: sub.tracking } : {}),
      customerCpf: sub.customerCpf,
      amount,
      currency: 'BRL',
      status: approved ? 'paid' : 'failed',
      recurring: true,
      paymentProvider: 'mercadopago',
      paymentMethod: 'credit_card',
      paymentId: String(authPayment.payment?.id || authPaymentId),
      paymentStatus,
      paidAt,
      ...(paidAt ? scheduleInvoiceWebhook(paidAt) : {}),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    await subDoc.ref.update({
      lastPaymentId: String(authPayment.payment?.id || authPaymentId),
      lastPaymentStatus: paymentStatus,
      lastPaymentAt: approved ? new Date().toISOString() : sub.lastPaymentAt || null,
      nextPaymentDate: authPayment.next_payment_date || sub.nextPaymentDate || null,
      status: approved ? 'active' : sub.status,
      updatedAt: new Date().toISOString(),
    });

    // Renovação aprovada → estende a validade do acesso pelo período (sem reenviar
    // e-mail de boas-vindas nem reconceder do zero). A 1ª concessão (com e-mail) é
    // feita na criação/ativação da assinatura.
    if (approved) {
      const months = periodMonths({ subscriptionConfig: { period: sub.period } });
      await extendEnrollmentAccess(db, sub.companyId, sub.projectId, sub.productId, sub.customerEmail, months);
    }
  } catch (err) {
    console.error('[Webhook MP] handleAuthorizedPaymentEvent error:', err);
  }
}

// Helper: estende a validade do acesso de um aluno por N meses (renovação de assinatura).
// Sem efeitos colaterais (não envia e-mail). A partir da validade atual, se ainda vigente.
async function extendEnrollmentAccess(db: any, companyId: string, projectId: string, productId: string, customerEmail: string, months: number) {
  try {
    if (!customerEmail || !companyId || !productId || months <= 0) return;
    customerEmail = customerEmail.trim().toLowerCase();
    const custSnap = await db.collection('customers')
      .where('email', '==', customerEmail)
      .where('companyId', '==', companyId)
      .limit(1)
      .get();
    if (custSnap.empty) return;
    const customerId = custSnap.docs[0].id;
    const enrollRef = db.collection('customers').doc(customerId)
      .collection('enrollments').doc(productId);
    const enrollDoc = await enrollRef.get();
    const current = enrollDoc.data()?.expiresAt;
    const base = current && new Date(current) > new Date() ? new Date(current) : new Date();
    await enrollRef.set({
      status: 'active',
      expiresAt: addMonthsISO(base, months),
      autoRenew: true,
      renewalReminderSentAt: null,
      updatedAt: new Date().toISOString(),
    }, { merge: true });
  } catch (e) {
    console.warn('[extendEnrollmentAccess] failed:', e);
  }
}

// Helper: Grant customer access after successful payment.
// accessExpiresAt: validade do acesso (planos/assinatura). Se omitido e o pedido tiver
// accessDurationMonths, calcula a partir de agora. null/undefined = acesso vitalício.
// Registra no funil a compra confirmada mesmo sem Pub/Sub. Reentregas do pagamento
// encontram o mesmo documento e não incrementam os totais novamente.
async function recordVerifiedPurchase(
  db: ReturnType<typeof getDb>,
  purchase: { companyId: string; projectId: string; productId: string; orderId: string; value: number; paidAt?: string },
) {
  const { companyId, projectId, productId, orderId, value, paidAt } = purchase;
  const eventId = `purchase_${orderId}`;
  const globalEvent = db.collection('tracking_events').doc(eventId);
  const project = db.collection('companies').doc(companyId).collection('projects').doc(projectId);
  const event = {
    type: 'purchase', companyId, projectId, productId, customerId: null, lessonId: null,
    source: 'checkout_verified', timestamp: paidAt || new Date().toISOString(),
    data: { eventId, orderId, amount: value, source: 'checkout_verified' },
  };
  const first = await db.runTransaction(async transaction => {
    if ((await transaction.get(globalEvent)).exists) return false;
    transaction.create(globalEvent, event);
    transaction.create(project.collection('tracking_events').doc(eventId), event);
    transaction.set(project.collection('aggregates').doc('stats'), {
      purchases: FieldValue.increment(1),
      revenue: FieldValue.increment(value),
      events: { Purchase: FieldValue.increment(1) },
      updatedAt: new Date().toISOString(),
    }, { merge: true });
    return true;
  });
  if (first) await publishEvent(TOPICS.TRACKING, { ...event, alreadyRecorded: true, metaHandled: true });
}

export async function grantCustomerAccess(db: any, ref: any, payment: any, orderId?: string, accessExpiresAt?: string | null) {
  try {
    // Map short keys back to full keys if needed
    const customerEmail = String(ref.e || ref.customerEmail || '').trim().toLowerCase();
    const companyId = ref.c || ref.companyId || ref.cId;
    const projectId = ref.r || ref.projectId || ref.prId;
    const productId = ref.p || ref.productId || ref.pId;
    const customerName = ref.customerName; // Might be missing in short version, use payer info

    if (!customerEmail || !companyId) return;

    // Fetch project early — needed for the domain URL
    const projectDocEarly = await db.collection('companies').doc(companyId)
      .collection('projects').doc(projectId).get();
    const project = projectDocEarly.data();
    const baseUrl = project?.appDomain
      ? `https://${project.appDomain}`
      : project?.domain
        ? `https://${project.domain}`
        : (process.env.FRONTEND_URL || 'http://localhost:5173');

    // Move o card do kanban para "Venda Realizada" (won). Casa e-mail, telefone,
    // CPF ou o mesmo nome (2+ palavras) no mesmo produto — quem troca o e-mail
    // no checkout gerava um 2º card que ficava em Novos Leads.
    let convertedLeadId: string | null = null;
    let leadData: Record<string, any> = {};
    try {
      const fold = (s: string) =>
        String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
      const digits = (s: string) => String(s || '').replace(/\D/g, '');
      const paidEmail = String(customerEmail || '').trim().toLowerCase();
      const paidPhone = digits(payment.payer?.phone?.number || '');
      const paidCpf = digits(payment.payer?.identification?.number || '');
      const paidName = fold(customerName || payment.payer?.first_name || '');

      const leadsSnap = await db.collection('leads')
        .where('productId', '==', productId)
        .get();
      const now = new Date().toISOString();
      const matches = leadsSnap.docs
        .filter((d: any) => {
          const x = d.data();
          if (x.status === 'archived') return false;
          const e = String(x.email || '').trim().toLowerCase();
          if (paidEmail && e === paidEmail) return true;
          const p = digits(x.phone || '');
          if (p.length >= 8 && paidPhone.length >= 8 && p.slice(-8) === paidPhone.slice(-8)) return true;
          const c = digits(x.cpf || '');
          if (c.length === 11 && paidCpf.length === 11 && c === paidCpf) return true;
          const n = fold(x.name || '');
          if (paidName.split(' ').length >= 2 && paidName.length >= 8 && n === paidName) return true;
          return false;
        })
        .sort((a: any, b: any) => {
          const ae = String(a.data().email || '').trim().toLowerCase() === paidEmail ? 0 : 1;
          const be = String(b.data().email || '').trim().toLowerCase() === paidEmail ? 0 : 1;
          if (ae !== be) return ae - be;
          return String(b.data().updatedAt || '').localeCompare(String(a.data().updatedAt || ''));
        });

      for (const [i, leadDoc] of matches.entries()) {
        const d = leadDoc.data();
        for (const k of ['name', 'phone', 'cpf']) {
          if (!leadData[k] && d[k]) leadData[k] = d[k];
        }
        if (i === 0) convertedLeadId = leadDoc.id;
        await leadDoc.ref.update({
          status: i === 0 ? 'won' : 'archived',
          wonAt: now,
          convertedToCustomer: true,
          updatedAt: now,
        });
      }
    } catch (e) {
      console.warn('Failed to mark lead as won on conversion:', e);
    }

    // Resolve best available data: lead form data > payment.payer > fallback
    const resolvedName = customerName || leadData.name || payment.payer?.first_name || '';
    const resolvedPhone = leadData.phone || payment.payer?.phone?.number || '';
    const resolvedCpf = leadData.cpf || payment.payer?.identification?.number || '';

    // Check if customer already exists
    const existingSnap = await db.collection('customers')
      .where('email', '==', customerEmail)
      .where('companyId', '==', companyId)
      .limit(1)
      .get();

    let customerId: string;
    // A Stripe pode reenviar o evento depois de uma falha parcial. Grave cada
    // efeito financeiro e de acesso no mesmo lote que seu marcador no pedido.
    const stripeOrder = payment.provider === 'stripe' && orderId ? db.collection('orders').doc(orderId) : null;
    const processed = stripeOrder ? (await stripeOrder.get()).data() : null;
    if (processed?.accessFlowCompletedAt) return;
    if (processed?.creditedCustomerId) {
      customerId = processed.creditedCustomerId;
    } else if (existingSnap.empty) {
      const customerData = {
        name: resolvedName,
        email: customerEmail,
        phone: resolvedPhone,
        cpf: resolvedCpf,
        companyId,
        projectId,
        status: 'active',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        totalSpent: payment.transaction_amount || 0,
        lastAccessAt: null,
        engagement: 'low',
        ...(convertedLeadId ? { leadId: convertedLeadId, convertedFromLeadAt: new Date().toISOString() } : {}),
      };
      const customerRef = db.collection('customers').doc();
      customerId = customerRef.id;
      if (stripeOrder) {
        const batch = db.batch();
        batch.create(customerRef, customerData);
        batch.update(stripeOrder, { creditedCustomerId: customerId });
        await batch.commit();
      } else {
        await customerRef.set(customerData);
      }
    } else {
      const existingDoc = existingSnap.docs[0];
      const existingData = existingDoc.data();
      customerId = existingDoc.id;

      // Update existing customer — fill in any missing fields using lead data + payment data
      const updates: any = {
        updatedAt: new Date().toISOString(),
        projectId,
        totalSpent: (existingData.totalSpent || 0) + (payment.transaction_amount || 0),
      };

      if (!existingData.name && resolvedName) updates.name = resolvedName;
      if (!existingData.phone && resolvedPhone) updates.phone = resolvedPhone;
      if (!existingData.cpf && resolvedCpf) updates.cpf = resolvedCpf;
      if (convertedLeadId && !existingData.leadId) {
        updates.leadId = convertedLeadId;
        updates.convertedFromLeadAt = new Date().toISOString();
      }


      if (stripeOrder) {
        const batch = db.batch();
        batch.update(existingDoc.ref, { ...updates, totalSpent: FieldValue.increment(payment.transaction_amount || 0) });
        batch.update(stripeOrder, { creditedCustomerId: customerId });
        await batch.commit();
      } else {
        await existingDoc.ref.update(updates);
      }
    }

    // Resolve a validade do acesso: usa accessExpiresAt explícito ou deriva do pedido
    // (accessDurationMonths). Para planos pré-pagos via PIX/boleto, estende a partir
    // da validade atual (se ainda vigente) para não perder dias na renovação.
    // autoRenew: cartão (accessExpiresAt explícito) renova sozinho; PIX/boleto pré-pago não.
    let resolvedExpiresAt: string | null | undefined = accessExpiresAt;
    let autoRenew: boolean | undefined = resolvedExpiresAt !== undefined ? true : undefined;
    if (resolvedExpiresAt === undefined && orderId) {
      try {
        const ordDoc = await db.collection('orders').doc(orderId).get();
        const months = ordDoc.data()?.accessDurationMonths || 0;
        if (months > 0) {
          const existingEnroll = await db.collection('customers').doc(customerId)
            .collection('enrollments').doc(productId).get();
          const current = existingEnroll.data()?.expiresAt;
          const base = current && new Date(current) > new Date() ? new Date(current) : new Date();
          resolvedExpiresAt = addMonthsISO(base, months);
          autoRenew = false; // PIX/boleto pré-pago → renovação manual (lembrete por e-mail)
        }
      } catch (e) {
        if (stripeOrder) throw e;
        console.warn('[grantAccess] Could not resolve access expiry from order:', e);
      }
    }

    // Campos de acesso (só quando há validade). Limpa o flag de lembrete a cada novo
    // período, para permitir um novo lembrete no ciclo seguinte.
    const accessFields: Record<string, any> = {};
    if (resolvedExpiresAt) {
      accessFields.expiresAt = resolvedExpiresAt;
      accessFields.autoRenew = autoRenew === true;
      accessFields.renewalReminderSentAt = null;
      const offerForRenewal = ref.o || ref.offerId || ref.offer;
      if (autoRenew === false && offerForRenewal) accessFields.renewalOfferId = offerForRenewal;
    }

    // Grant product access (enrollment)
    const enrollmentRef = db.collection('customers').doc(customerId)
      .collection('enrollments').doc(productId);

    const enrollmentDoc = await enrollmentRef.get();
    if (stripeOrder) {
      if (!processed?.accessGrantedAt) {
        const now = new Date().toISOString();
        const batch = db.batch();
        batch.set(enrollmentRef, {
          customerId, productId, projectId, companyId, status: 'active', updatedAt: now,
          ...(!enrollmentDoc.exists && { progress: 0, completedLessons: [], createdAt: now }),
          ...accessFields,
        }, { merge: true });
        batch.update(stripeOrder, { accessGrantedAt: now });
        await batch.commit();
      }
    } else if (!enrollmentDoc.exists) {
      await enrollmentRef.set({
        customerId,
        productId,
        projectId,
        companyId,
        status: 'active',
        progress: 0,
        completedLessons: [],
        ...accessFields,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    } else {
      await enrollmentRef.update({
        status: 'active',
        ...accessFields,
        updatedAt: new Date().toISOString(),
      });
    }

    // Lista de alunos do admin é cacheada; a venda deve aparecer na hora.
    invalidateCustomersList(companyId, projectId);

    // Grant access to all order bumps
    const bumpIds: string[] = ref.b || [];
    let configuredBumps: any[] = [];
    try {
      const mainProdDoc = await db.collection('companies').doc(companyId)
        .collection('projects').doc(projectId)
        .collection('products').doc(productId).get();
      configuredBumps = mainProdDoc.data()?.checkoutConfig?.orderBumps || [];
    } catch (e) {
      console.warn(`[grantAccess] Could not load bump configuration for ${productId}:`, e);
    }

    for (const bumpIdOrProductId of bumpIds) {
      // Compatibilidade: referências antigas trazem productId; as novas usam o
      // ID curto do bump para não estourar o limite da referência externa.
      const bumpCfg = configuredBumps.find((b: any) =>
        b.id === bumpIdOrProductId || b.productId === bumpIdOrProductId
      );
      const bumpProductId = bumpCfg?.productId || bumpIdOrProductId;
      if (!bumpProductId || bumpProductId === productId) continue;
      try {
        const bumpEnrollRef = db.collection('customers').doc(customerId)
          .collection('enrollments').doc(bumpProductId);
        const bumpEnrollDoc = await bumpEnrollRef.get();

        // Bump de oferta recorrente: o pagamento foi único (não há preapproval),
        // então o acesso é pré-pago pelo período da oferta — expiresAt +
        // renewalOfferId fazem o cron de renovação avisar no vencimento.
        const bumpAccess: Record<string, any> = {};
        try {
          if (bumpCfg?.offerId) {
            const bumpOfferDoc = await db.collection('companies').doc(companyId)
              .collection('projects').doc(projectId)
              .collection('products').doc(bumpProductId)
              .collection('offers').doc(bumpCfg.offerId).get();
            const bumpOffer = bumpOfferDoc.data();
            if (bumpOffer && isSubscriptionOffer(bumpOffer)) {
              const months = periodMonths(bumpOffer);
              const current = bumpEnrollDoc.data()?.expiresAt;
              const base = current && new Date(current) > new Date() ? new Date(current) : new Date();
              bumpAccess.expiresAt = addMonthsISO(base, months);
              bumpAccess.autoRenew = false;
              bumpAccess.renewalReminderSentAt = null;
              bumpAccess.renewalOfferId = bumpCfg.offerId;
            }
          }
        } catch (e) {
          console.warn(`[grantAccess] Could not resolve bump offer period for ${bumpProductId}:`, e);
        }

        if (!bumpEnrollDoc.exists) {
          await bumpEnrollRef.set({
            customerId,
            productId: bumpProductId,
            projectId,
            companyId,
            status: 'active',
            progress: 0,
            completedLessons: [],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            ...bumpAccess,
          });
          console.log(`[grantAccess] Bump enrollment created: customer=${customerId} product=${bumpProductId}`);
        } else {
          await bumpEnrollRef.update({ status: 'active', updatedAt: new Date().toISOString(), ...bumpAccess });
        }
      } catch (bumpErr) {
        console.warn(`[grantAccess] Failed to grant bump access for product ${bumpProductId}:`, bumpErr);
      }
    }

    // Créditos: se a oferta comprada concede créditos (creditsGranted),
    // credita o aluno no produto. Genérico — funciona para qualquer produto. À prova de falha.
    if (orderId) {
      try {
        const { grantCreditsForPurchase } = await import('../../../services/credits');
        const granted = await grantCreditsForPurchase({ customerId, companyId, projectId, productId, orderId });
        if (granted > 0) console.log(`[grantAccess] +${granted} créditos para customer=${customerId} (produto ${productId})`);
      } catch (creditErr) {
        console.warn('[grantAccess] credits hook failed (non-blocking):', creditErr);
      }
    }

    // Get product details (project already fetched above)
    const productDoc = await db.collection('companies').doc(companyId)
      .collection('projects').doc(projectId)
      .collection('products').doc(productId)
      .get();
    const productName = productDoc.data()?.name || 'Produto';

    // Generate magic link using JWT (compatible with /auth/verify-magic-link)
    const magicToken = await signMagicLink(
      { customerId, companyId, projectId, email: customerEmail, oneTime: false },
    );
    // O link de login é entregue no endereço de e-mail do aluno.
    const { createShortAccessLink } = await import('../../../utils/short-links');
    const magicLink = await createShortAccessLink({
      url: `${baseUrl}/auth/callback?token=${encodeURIComponent(magicToken)}&tenant=${companyId}`,
      baseUrl,
      customerId,
      companyId,
      projectId,
      source: 'purchase_welcome',
    });

    const resolvedCustomerName = customerName || payment.payer?.first_name || '';
    const tenantName = project?.name || '';

    // Try to send welcome email directly (reliable), PubSub as fallback
    try {
      const emailVars: Record<string, string> = {
        student_name: resolvedCustomerName,
        magic_link: magicLink,
        product_name: productName,
        tenant_name: tenantName,
        logo_url: project?.theme?.logo || '',
        student_password: '',
      };

      const emailResult = await processNotification({
        event: 'welcome',
        tenantId: companyId,
        projectId,
        recipientEmail: customerEmail,
        recipientName: resolvedCustomerName,
        variables: emailVars,
      });

      if (!emailResult.success) {
        console.warn('[grantAccess] Welcome email failed:', emailResult.error);
      } else {
        console.log(`[grantAccess] Welcome email sent via ${emailResult.provider} to ${customerEmail}`);
      }
    } catch (directEmailError) {
      console.warn('[grantAccess] Direct email send failed, falling back to PubSub:', directEmailError);
      try {
        await publishEvent(TOPICS.NOTIFICATIONS, {
          type: 'welcome',
          companyId, projectId, customerId,
          data: {
            event: 'welcome',
            email: customerEmail,
            student_name: resolvedCustomerName,
            magic_link: magicLink,
            product_name: productName,
            tenant_name: tenantName,
            student_password: '',
          },
        });
      } catch (notifError) {
        console.warn('[grantAccess] Notification publish failed (non-blocking):', notifError);
      }
    }

    // Push the sale to the company's admin devices (works with screen off). Non-blocking.
    try {
      const valor = `R$ ${Number(payment.transaction_amount || 0).toLocaleString('pt-BR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;
      await sendToCompany(companyId, {
        title: 'Nova venda 🤑',
        body: `${valor}${resolvedCustomerName ? ` — ${resolvedCustomerName}` : ''} · ${productName}`,
        url: '/admin/customers',
        tag: orderId ? `sale-${orderId}` : undefined,
      });
    } catch (pushErr) {
      console.warn('[grantAccess] Sale push failed (non-blocking):', pushErr);
    }

    // Autorizações de assinatura sem um pedido confirmado não são compras.
    if (orderId) {
      try {
        const { fireProjectCapi } = await import('../../../utils/project-capi');
        const order = (await db.collection('orders').doc(orderId).get()).data();
        if (order?.status === 'paid' && order.companyId === companyId && order.projectId === projectId) {
          const tracking = order.tracking || {};
          const value = Number(order.amount ?? payment.transaction_amount ?? 0);
          await Promise.all([fireProjectCapi({
            companyId, projectId, productId, orderId, customerId,
            type: value > 0 ? 'purchase' : 'lead',
            email: customerEmail,
            phone: order.customerPhone || resolvedPhone,
            name: order.customerName || resolvedCustomerName,
            value,
            eventId: value > 0 ? `purchase_${orderId}` : `lead_${orderId}`,
            fbp: tracking.fbp,
            fbc: tracking.fbc,
            ip: tracking.client_ip,
            userAgent: tracking.user_agent,
            url: tracking.event_source_url,
            suppressMatching: tracking.suppress_meta_matching === true,
          }), value > 0 ? recordVerifiedPurchase(db, {
            companyId, projectId, productId, orderId, value, paidAt: order.paidAt,
          }) : undefined]);
        }
      } catch {
        console.warn('[grantAccess] Não foi possível registrar a conversão Meta.');
      }
    }
    if (stripeOrder) await stripeOrder.update({ accessFlowCompletedAt: new Date().toISOString() });
  } catch (err) {
    if (payment.provider === 'stripe') throw err;
    console.error('[Webhook MP] Grant access error:', err);
  }
}

async function revokeCustomerAccess(db: any, ref: any, payment: any, status: string) {
  try {
    const { companyId, projectId, productId } = ref;
    const customerEmail = String(ref.customerEmail || '').trim().toLowerCase();
    if (!customerEmail || !companyId || !productId || !projectId) return;

    const existingSnap = await db.collection('customers')
      .where('email', '==', customerEmail)
      .where('companyId', '==', companyId)
      .limit(1)
      .get();

    if (existingSnap.empty) {
      return;
    }

    const customerDoc = existingSnap.docs[0];
    const customerId = customerDoc.id;

    const customerProductsSnap = await db.collection('customer_products')
      .where('companyId', '==', companyId)
      .where('projectId', '==', projectId)
      .where('productId', '==', productId)
      .where('customerId', '==', customerId)
      .where('status', '==', 'active')
      .limit(1)
      .get();

    if (!customerProductsSnap.empty) {
      const cpDoc = customerProductsSnap.docs[0];
      await cpDoc.ref.update({
        status: 'inactive',
        revokedAt: new Date().toISOString(),
        revokeReason: status,
        updatedAt: new Date().toISOString(),
      });
    }

    const productDoc = await db
      .collection('companies').doc(companyId)
      .collection('projects').doc(projectId)
      .collection('products').doc(productId)
      .get();

    if (!productDoc.exists) {
      return;
    }

    const productData = productDoc.data() || {};
    const appIntegration = (productData as any)?.settings?.appIntegration;

    if (
      productData?.type === 'app' &&
      appIntegration &&
      appIntegration.enabled &&
      appIntegration.baseUrl
    ) {
      try {
        const baseUrl = String(appIntegration.baseUrl).replace(/\/$/, '');
        const revokePathRaw = appIntegration.revokePath || '/api/estruturadigital/revoke';
        const revokePath = String(revokePathRaw).startsWith('/')
          ? String(revokePathRaw)
          : `/${revokePathRaw}`;
        const url = `${baseUrl}${revokePath}`;

        const payload = {
          event: 'revoke',
          customer: {
            id: customerId,
            email: customerEmail,
          },
          product: {
            id: productId,
            name: productData.name || '',
            type: productData.type,
          },
          company: {
            id: companyId,
          },
          project: {
            id: projectId,
          },
          payment: {
            id: payment.id,
            status: payment.status,
            provider: 'mercadopago',
          },
          reason: status,
        };

        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
        };

        if (appIntegration.apiKey) {
          headers.Authorization = `Bearer ${appIntegration.apiKey}`;
        }

        const response = await fetch(url, {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
        });

        if (!response.ok) {
          console.error('[AppIntegration] Revoke request failed', await response.text());
        }
      } catch (integrationError) {
        console.error('[AppIntegration] Revoke error', integrationError);
      }
    }
  } catch (err) {
    console.error('[Webhook MP] Revoke access error:', err);
  }
}

// GET /api/v1/payments/callback/success - Redirect after successful payment
router.get('/callback/success', async (req: Request, res: Response) => {
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
  try {
    const { payment_id, preference_id, external_reference } = req.query as Record<string, string>;
    const db = getDb();
    let orderId: string | null = null;
    let slug = '';

    // Find order by paymentId first, then preferenceId
    if (payment_id) {
      const snap = await db.collection('orders').where('paymentId', '==', payment_id).limit(1).get();
      if (!snap.empty) orderId = snap.docs[0].id;
    }
    if (!orderId && preference_id) {
      const snap = await db.collection('orders').where('preferenceId', '==', preference_id).limit(1).get();
      if (!snap.empty) orderId = snap.docs[0].id;
    }

    // Extract slug from external_reference for fallback login URL
    if (external_reference) {
      try {
        const ref = JSON.parse(external_reference);
        const compId = ref.c || ref.companyId;
        const projId = ref.r || ref.projectId;
        if (compId && projId) {
          const projDoc = await db.collection('companies').doc(compId).collection('projects').doc(projId).get();
          slug = projDoc.data()?.slug || '';
        }
      } catch { /* ignore */ }
    }

    const params = new URLSearchParams();
    if (orderId) params.set('orderId', orderId);
    if (slug) params.set('slug', slug);
    const query = params.toString();
    console.log(`[callback/success] Redirecting with orderId=${orderId} slug=${slug}`);
    return res.redirect(`${frontendUrl}/checkout/success${query ? `?${query}` : ''}`);
  } catch (err) {
    console.error('[callback/success] Error resolving orderId:', err);
    return res.redirect(`${frontendUrl}/checkout/success`);
  }
});

router.get('/callback/failure', (_req: Request, res: Response) => {
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
  res.redirect(`${frontendUrl}/checkout/failure`);
});

router.get('/callback/pending', (_req: Request, res: Response) => {
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
  res.redirect(`${frontendUrl}/checkout/pending`);
});

// ============================================================
// ADMIN: Payment/order management routes
// ============================================================

// GET /api/v1/payments/orders - List orders for the company
router.get('/orders', authMiddleware(['admin', 'superadmin']), tenantMiddleware(false), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const db = getDb();
    const { status, page = '1', limit = '20' } = req.query;
    const pageNum = parseInt(page as string) || 1;
    const limitNum = parseInt(limit as string) || 20;

    let query = db.collection('orders').where('companyId', '==', req.companyId!) as any;
    if (status) {
      query = query.where('status', '==', status);
    }

    // Ordena e limita NO Firestore: este endpoint é consultado por polling
    // (som de venda a cada 60s, Header, RecentSales) e a versão antiga lia
    // TODOS os orders da company a cada chamada para paginar em memória.
    // Exige índice composto orders(companyId, [status,] createdAt DESC); se o
    // índice ainda não existir, cai no caminho legado.
    let orders: any[];
    let total: number;
    try {
      const snapshot = await query
        .orderBy('createdAt', 'desc')
        .limit(pageNum * limitNum)
        .get();
      orders = snapshot.docs.map((doc: any) => ({ id: doc.id, ...doc.data() }));
      // Total real não é conhecido sem ler tudo; nenhum consumidor atual usa.
      total = (pageNum - 1) * limitNum + orders.length;
    } catch (idxErr: any) {
      console.error('[orders] query com índice falhou, usando caminho legado:', idxErr?.message);
      const snapshot = await query.get();
      orders = snapshot.docs.map((doc: any) => ({ id: doc.id, ...doc.data() }));
      orders.sort((a: any, b: any) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      total = orders.length;
    }

    const start = (pageNum - 1) * limitNum;
    const paginated = orders.slice(start, start + limitNum);

    res.json({
      data: paginated.map(({ tracking, ...order }) => {
        if (!tracking?.browserReceiptHash) return { ...order, tracking };
        const { browserReceiptHash, ...safeTracking } = tracking;
        return { ...order, tracking: safeTracking, metaBrowserExpected: true };
      }),
      pagination: { page: pageNum, limit: limitNum, total },
    });
  } catch (error) {
    console.error('Get orders error:', error);
    res.status(500).json({ error: 'Failed to fetch orders' });
  }
});

// GET /api/v1/payments/installments - Real installment plan (with interest) from the
// tenant's connected Mercado Pago account. Used by the offer config / checkout preview
// so the admin sees the TRUE installment value instead of a naive price/N "sem juros".
router.get('/installments', authMiddleware(['admin', 'superadmin']), tenantMiddleware(false), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const amount = parsePrice(req.query.amount);
    if (!amount || amount <= 0) {
      return res.status(400).json({ error: 'amount inválido' });
    }
    const productId = req.query.productId ? String(req.query.productId) : null;
    const db = getDb();

    // Token: override no produto tem precedência sobre o global da empresa.
    const companyDoc = await db.collection('companies').doc(req.companyId!).get();
    const company = companyDoc.data();
    let rawMpToken = company?.integrations?.mercadoPago?.accessToken;
    if (productId) {
      try {
        const projectsSnap = await companyDoc.ref.collection('projects').get();
        for (const projDoc of projectsSnap.docs) {
          const prodDoc = await projDoc.ref.collection('products').doc(productId).get();
          if (prodDoc.exists) {
            const override = prodDoc.data()?.paymentConfig?.mercadoPago?.accessToken;
            if (override) rawMpToken = override;
            break;
          }
        }
      } catch { /* usa o token da empresa */ }
    }
    const mpAccessToken = rawMpToken ? decryptSecret(rawMpToken) : null;
    if (!mpAccessToken) {
      return res.status(400).json({ error: 'Mercado Pago não configurado para esta empresa' });
    }

    // MP exige amount + (bin | payment_method_id). Sem cartão (preview), usamos uma
    // bandeira representativa; no Brasil as taxas de parcelamento são iguais entre
    // Visa/Master. O comprador pode escolher outra bandeira no checkout real.
    const pmId = req.query.paymentMethodId ? String(req.query.paymentMethodId) : 'master';
    const url = `https://api.mercadopago.com/v1/payment_methods/installments?amount=${encodeURIComponent(
      amount
    )}&payment_method_id=${encodeURIComponent(pmId)}&locale=pt-BR`;

    const mpResp = await fetch(url, {
      headers: { Authorization: `Bearer ${mpAccessToken}` },
    });
    if (!mpResp.ok) {
      const detail = await mpResp.text();
      console.error('MP installments error:', mpResp.status, detail);
      return res.status(502).json({ error: 'Falha ao consultar parcelas no Mercado Pago' });
    }
    const data: any = await mpResp.json();
    const method = Array.isArray(data) ? data[0] : null;
    const payerCosts: any[] = method?.payer_costs || [];

    const installments = payerCosts
      .map((pc) => ({
        installments: pc.installments as number,
        installmentAmount: pc.installment_amount as number,
        totalAmount: pc.total_amount as number,
        rate: pc.installment_rate as number,
        hasInterest: (pc.installment_rate ?? 0) > 0,
        message: pc.recommended_message as string,
      }))
      .sort((a, b) => a.installments - b.installments);

    res.json({
      paymentMethodId: method?.payment_method_id || pmId,
      installments,
    });
  } catch (error) {
    console.error('Get installments error:', error);
    res.status(500).json({ error: 'Failed to fetch installments' });
  }
});

// POST /api/v1/payments/config - Save Mercado Pago config for the company
router.post('/config', authMiddleware(['admin', 'superadmin']), tenantMiddleware(false), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const configSchema = z.object({
      accessToken: z.string().min(1),
      publicKey: z.string().optional(),
      sandbox: z.boolean().default(false),
    });

    const config = configSchema.parse(req.body);
    const db = getDb();

    await db.collection('companies').doc(req.companyId!).update({
      'integrations.mercadoPago': {
        ...config,
        accessToken: encryptSecret(config.accessToken),
        updatedAt: new Date().toISOString(),
      },
      updatedAt: new Date().toISOString(),
    });

    res.json({ success: true });
  } catch (error) {
    console.error('Save MP config error:', error);
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid request', details: error.errors });
    }
    res.status(500).json({ error: 'Failed to save configuration' });
  }
});

// GET /api/v1/payments/config - Get Mercado Pago config
router.get('/config', authMiddleware(['admin', 'superadmin']), tenantMiddleware(false), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const db = getDb();
    const doc = await db.collection('companies').doc(req.companyId!).get();
    const company = doc.data();
    const mpConfig = company?.integrations?.mercadoPago;

    const connectionStatus = mpConfig?.accessToken ? 'connected' : 'unconfigured';

    res.json({
      configured: !!mpConfig?.accessToken,
      publicKey: mpConfig?.publicKey || '',
      sandbox: mpConfig?.sandbox ?? false,
      accessTokenSet: !!mpConfig?.accessToken,
      webhookUrl: mercadoPagoNotificationUrl(req.companyId!),
      webhookSigningConfigured: Boolean(process.env.MP_WEBHOOK_SIGNING_SECRET),
      connectionStatus,
      accountName: mpConfig?.accountName || '',
      accountEmail: mpConfig?.accountEmail || '',
      lastValidatedAt: mpConfig?.lastValidatedAt || null,
    });
  } catch (error) {
    console.error('Get MP config error:', error);
    res.status(500).json({ error: 'Failed to fetch configuration' });
  }
});

// POST /api/v1/payments/config/test - Validate MP credentials against the real MP API
router.post('/config/test', authMiddleware(['admin', 'superadmin']), tenantMiddleware(false), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const db = getDb();
    const schema = z.object({ accessToken: z.string().optional() });
    const { accessToken: bodyToken } = schema.parse(req.body);

    // Use provided token (plaintext) or fall back to the saved one (encrypted at rest → descriptografa).
    let tokenToTest = bodyToken;
    if (!tokenToTest) {
      const doc = await db.collection('companies').doc(req.companyId!).get();
      const savedToken = doc.data()?.integrations?.mercadoPago?.accessToken;
      tokenToTest = savedToken ? decryptSecret(savedToken) : undefined;
    }

    if (!tokenToTest) {
      return res.status(400).json({ valid: false, error: 'Nenhum Access Token disponível para testar.' });
    }

    // Call MP API to validate the token
    const mpResponse = await fetch('https://api.mercadopago.com/users/me', {
      headers: { 'Authorization': `Bearer ${tokenToTest}` },
    });

    if (!mpResponse.ok) {
      const errText = await mpResponse.text();
      const tokenPrefix = tokenToTest ? `${tokenToTest.slice(0, 8)}…(${tokenToTest.length} chars)` : '(empty)';
      console.warn(`[MP config/test] Invalid credentials: status=${mpResponse.status} token=${tokenPrefix} body=${errText}`);
      return res.json({ valid: false, error: 'Token inválido ou expirado. Verifique suas credenciais no Mercado Pago.' });
    }

    const mpUser = await mpResponse.json() as any;

    // Persist validation result
    await db.collection('companies').doc(req.companyId!).update({
      'integrations.mercadoPago.lastValidatedAt': new Date().toISOString(),
      'integrations.mercadoPago.accountName': mpUser.full_name || mpUser.nickname || '',
      'integrations.mercadoPago.accountEmail': mpUser.email || '',
    });

    return res.json({
      valid: true,
      account: {
        name: mpUser.full_name || mpUser.nickname || '',
        email: mpUser.email || '',
        id: mpUser.id,
      },
    });
  } catch (error) {
    console.error('MP config test error:', error);
    res.status(500).json({ valid: false, error: 'Erro ao conectar com o Mercado Pago.' });
  }
});

// POST /api/v1/payments/product-config/:productId - Save product-level MP override
router.post('/product-config/:productId', authMiddleware(['admin', 'superadmin']), tenantMiddleware(false), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const { productId } = req.params;
    const schema = z.object({
      accessToken: z.string().optional(),
      publicKey: z.string().optional(),
      clear: z.boolean().optional(),
    });
    const body = schema.parse(req.body);
    const db = getDb();
    const companyId = req.companyId!;

    // Find the product across projects of this company
    const projectsSnap = await db.collection('companies').doc(companyId).collection('projects').get();
    let productRef: any = null;
    for (const projDoc of projectsSnap.docs) {
      const prodDoc = await projDoc.ref.collection('products').doc(productId).get();
      if (prodDoc.exists) { productRef = prodDoc.ref; break; }
    }
    if (!productRef) return res.status(404).json({ error: 'Product not found' });

    if (body.clear) {
      const { FieldValue } = await import('firebase-admin/firestore');
      await productRef.update({ 'paymentConfig': FieldValue.delete() });
      return res.json({ success: true, cleared: true });
    }

    if (!body.accessToken) return res.status(400).json({ error: 'accessToken required' });

    // Validate against MP API
    const mpResponse = await fetch('https://api.mercadopago.com/users/me', {
      headers: { 'Authorization': `Bearer ${body.accessToken}` },
    });
    if (!mpResponse.ok) {
      return res.json({ success: false, valid: false, error: 'Token inválido ou expirado.' });
    }
    const mpUser = await mpResponse.json() as any;

    await productRef.update({
      'paymentConfig.mercadoPago': {
        accessToken: encryptSecret(body.accessToken),
        publicKey: body.publicKey || '',
        accountName: mpUser.full_name || mpUser.nickname || '',
        accountEmail: mpUser.email || '',
        lastValidatedAt: new Date().toISOString(),
      },
    });

    return res.json({
      success: true,
      valid: true,
      account: { name: mpUser.full_name || mpUser.nickname || '', email: mpUser.email || '' },
    });
  } catch (error) {
    console.error('Product config error:', error);
    res.status(500).json({ error: 'Failed to save product config' });
  }
});

// GET /api/v1/payments/product-config/:productId - Get product-level MP override status
router.get('/product-config/:productId', authMiddleware(['admin', 'superadmin']), tenantMiddleware(false), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const { productId } = req.params;
    const db = getDb();
    const companyId = req.companyId!;

    const projectsSnap = await db.collection('companies').doc(companyId).collection('projects').get();
    for (const projDoc of projectsSnap.docs) {
      const prodDoc = await projDoc.ref.collection('products').doc(productId).get();
      if (prodDoc.exists) {
        const cfg = prodDoc.data()?.paymentConfig?.mercadoPago;
        return res.json({
          hasOverride: !!cfg?.accessToken,
          accountName: cfg?.accountName || '',
          lastValidatedAt: cfg?.lastValidatedAt || null,
        });
      }
    }
    return res.status(404).json({ error: 'Product not found' });
  } catch (error) {
    console.error('Get product config error:', error);
    res.status(500).json({ error: 'Failed to get product config' });
  }
});

// POST /api/v1/payments/stripe-config - Save Stripe config for the company
router.post('/stripe-config', authMiddleware(['admin', 'superadmin']), tenantMiddleware(false), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const parsed = stripeKeys.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Confira as três chaves e use o mesmo ambiente.' });
    const keys = parsed.data;
    const stripe = new Stripe(keys.secretKey, { timeout: 10000, maxNetworkRetries: 0 });
    await stripe.balance.retrieve();
    const db = getDb();
    const batch = db.batch();
    batch.set(stripeCredentials(db, req.companyId!), protectKeys(keys));
    batch.update(db.collection('companies').doc(req.companyId!), { 'integrations.stripeSecretKey': FieldValue.delete() });
    await batch.commit();
    res.json({ success: true });
  } catch (error) {
    if (error instanceof Stripe.errors.StripeAuthenticationError) {
      return res.status(400).json({ error: 'A Stripe recusou a chave secreta.' });
    }
    res.status(502).json({ error: 'Não foi possível validar e salvar as chaves da Stripe.' });
  }
});

// GET /api/v1/payments/stripe-config - Get Stripe config status
router.get('/stripe-config', authMiddleware(['admin', 'superadmin']), tenantMiddleware(false), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const config = (await stripeCredentials(getDb(), req.companyId!).get()).data();
    const configured = Boolean(config?.secretKey && config.publicKey && config.webhookSecret);
    const origin = process.env.PUBLIC_API_ORIGIN || 'http://localhost:8080';
    res.json({
      configured,
      sandbox: config?.publicKey?.startsWith('pk_test_') ?? true,
      webhookUrl: new URL('/api/v1/webhooks/stripe/' + encodeURIComponent(req.companyId!), origin).toString(),
    });
  } catch (error) {
    console.error('Get Stripe config error:', error);
    res.status(500).json({ error: 'Failed to fetch Stripe configuration' });
  }
});

// DELETE /api/v1/payments/config - Disconnect Mercado Pago
router.delete('/config', authMiddleware(['admin', 'superadmin']), tenantMiddleware(false), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const db = getDb();
    const { FieldValue } = await import('firebase-admin/firestore');
    await db.collection('companies').doc(req.companyId!).update({
      'integrations.mercadoPago': FieldValue.delete(),
      updatedAt: new Date().toISOString(),
    });
    res.json({ success: true });
  } catch (error) {
    console.error('Disconnect MP error:', error);
    res.status(500).json({ error: 'Failed to disconnect Mercado Pago' });
  }
});

// DELETE /api/v1/payments/stripe-config - Disconnect Stripe
router.delete('/stripe-config', authMiddleware(['admin', 'superadmin']), tenantMiddleware(false), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const db = getDb();
    const { FieldValue } = await import('firebase-admin/firestore');
    const batch = db.batch();
    batch.delete(stripeCredentials(db, req.companyId!));
    batch.update(db.collection('companies').doc(req.companyId!), { 'integrations.stripeSecretKey': FieldValue.delete() });
    await batch.commit();
    res.json({ success: true });
  } catch (error) {
    console.error('Disconnect Stripe error:', error);
    res.status(500).json({ error: 'Failed to disconnect Stripe' });
  }
});

export default router;
