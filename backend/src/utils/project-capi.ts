import { checkoutOriginAllowed } from './checkout-meta-origin';
import { isIP } from 'node:net';
import { getDb } from '../config/firebase';
import { hashData, metaBrowserId, metaMatchData, projectMetaSource, sendMetaCAPI, mapEventToMeta } from '../services/meta-capi';
import { decryptSecret } from './encryption';

export async function fireProjectCapi(opts: {
  companyId?: string;
  projectId?: string;
  type: string;
  email?: string;
  phone?: string;
  name?: string;
  customerId?: string;
  ip?: string;
  userAgent?: string;
  fbp?: string;
  fbc?: string;
  url?: string;
  productId?: string;
  value?: number;
  orderId?: string;
  eventId?: string;
  suppressMatching?: boolean;
  checkoutMatch?: unknown;
  checkoutOrigin?: string;
  checkoutStudent?: { email: string; customerId: string };
}): Promise<void> {
  try {
    if (!opts.companyId || !opts.projectId) return;
    const project = (await getDb().collection('companies').doc(opts.companyId)
      .collection('projects').doc(opts.projectId).get()).data();
    const settings = project?.settings;
    if (!settings?.fbPixelId || !settings?.fbAccessToken) return;
    const eventName = mapEventToMeta(opts.type);
    if (!eventName || settings.trackingEvents?.[eventName] === false) return;
    const checkoutEventFlags = settings.checkout?.pixelEvents;
    if (opts.type === 'checkout_interaction' && checkoutEventFlags?.initiateCheckout === false) return;
    if (opts.type === 'add_payment_info' && checkoutEventFlags?.addPaymentInfo === false) return;
    if (eventName === 'Purchase' && checkoutEventFlags?.purchase === false) return;

    const limited = settings.enableLdu === true || opts.suppressMatching === true;
    const ip = typeof opts.ip === 'string' ? opts.ip.split(',')[0].trim() : '';
    const userData = {
      ...(limited ? {} : metaMatchData(opts)),
      client_ip_address: isIP(ip) ? ip : undefined,
      client_user_agent: typeof opts.userAgent === 'string' ? opts.userAgent : undefined,
      fbp: metaBrowserId(opts.fbp),
      fbc: metaBrowserId(opts.fbc),
    };
    if ((opts.type === 'checkout_interaction' || opts.type === 'lead') && !limited && settings.checkout?.browserMetaMatching === true
      && checkoutOriginAllowed(opts.checkoutOrigin, project)) {
      const contact = checkoutContactHashes(opts.checkoutMatch);
      Object.assign(userData, contact);
      if (contact.em && opts.checkoutStudent && contact.em === hashData(opts.checkoutStudent.email)) {
        Object.assign(userData, { external_id: hashData(opts.checkoutStudent.customerId) });
      }
    }
    await sendMetaCAPI(settings.fbPixelId, decryptSecret(settings.fbAccessToken), [{
      event_name: eventName,
      event_time: Math.floor(Date.now() / 1000),
      event_id: opts.eventId || `${opts.type}_${opts.orderId || Date.now()}`,
      action_source: 'website',
      event_source_url: projectMetaSource(project || {}, opts.url),
      ...(limited ? { data_processing_options: ['LDU'], data_processing_options_country: 0, data_processing_options_state: 0 } : {}),
      user_data: userData,
      custom_data: {
        currency: 'BRL',
        value: opts.value,
        order_id: opts.orderId,
        content_ids: opts.productId ? [opts.productId] : undefined,
        content_type: opts.productId ? 'product' : undefined,
      },
    }]);
  } catch {
    console.warn('Não foi possível enviar o evento de conversão.');
  }
}

export function checkoutContactHashes(value: unknown): Record<string, string> {
  if (!value || typeof value !== 'object') return {};
  const fields = value as Record<string, unknown>;
  const hashes: Record<string, string> = {};
  for (const key of ['em', 'ph', 'fn', 'ln']) {
    const hash = fields[key];
    if (typeof hash === 'string' && /^[a-f0-9]{64}$/.test(hash)) hashes[key] = hash;
  }
  return hashes;
}
