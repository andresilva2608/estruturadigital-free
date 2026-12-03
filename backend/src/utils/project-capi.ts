import { getDb } from '../config/firebase';
import { sendMetaCAPI, hashData, mapEventToMeta } from '../services/meta-capi';

/** Dispara CAPI direto (sem Pub/Sub). Nunca lança — não pode quebrar checkout/aula. */
export async function fireProjectCapi(opts: {
  companyId?: string;
  projectId?: string;
  type: string;
  email?: string;
  phone?: string;
  ip?: string;
  userAgent?: string;
  fbp?: string;
  fbc?: string;
  url?: string;
  productId?: string;
  value?: number;
  orderId?: string;
  eventId?: string;
}): Promise<void> {
  try {
    if (!opts.companyId || !opts.projectId) return;
    const db = getDb();
    const projectDoc = await db.collection('companies').doc(opts.companyId)
      .collection('projects').doc(opts.projectId).get();
    if (!projectDoc.exists) return;
    const settings = projectDoc.data()?.settings || {};
    if (!settings.fbPixelId || !settings.fbAccessToken) return;

    const eventName = mapEventToMeta(opts.type) || opts.type;
    const userData: Record<string, unknown> = {
      client_ip_address: opts.ip,
      client_user_agent: opts.userAgent,
    };
    if (opts.email) userData.em = hashData(opts.email);
    if (opts.phone) userData.ph = hashData(String(opts.phone).replace(/\D/g, ''));
    if (opts.fbp) userData.fbp = opts.fbp;
    if (opts.fbc) userData.fbc = opts.fbc;

    await sendMetaCAPI(settings.fbPixelId, settings.fbAccessToken, [{
      event_name: eventName,
      event_time: Math.floor(Date.now() / 1000),
      event_id: opts.eventId || `${opts.type}_${opts.orderId || Date.now()}`,
      action_source: 'website',
      event_source_url: opts.url || `https://${projectDoc.data()?.payDomain || projectDoc.data()?.domain || 'localhost'}`,
      user_data: userData,
      custom_data: {
        currency: 'BRL',
        value: opts.value,
        order_id: opts.orderId,
        content_ids: opts.productId ? [opts.productId] : undefined,
        content_type: opts.productId ? 'product' : undefined,
      },
    }]);
  } catch (e) {
    console.warn('[CAPI] skipped:', e);
  }
}
