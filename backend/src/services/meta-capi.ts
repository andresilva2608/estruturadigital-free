
import crypto from 'crypto';

interface UserData {
  em?: string; // email (hashed)
  ph?: string; // phone (hashed)
  client_ip_address?: string;
  client_user_agent?: string;
  fbc?: string;
  fbp?: string;
  [key: string]: any;
}

interface CustomData {
  value?: number;
  currency?: string;
  content_name?: string;
  content_ids?: string[];
  content_type?: string;
  order_id?: string;
  [key: string]: any;
}

interface MetaCAPIEvent {
  event_name: string;
  event_time: number;
  event_id?: string;
  user_data: UserData;
  custom_data?: CustomData;
  event_source_url?: string;
  action_source: 'website';
  data_processing_options?: string[];
  data_processing_options_country?: number;
  data_processing_options_state?: number;
}

export async function sendMetaCAPI(
  pixelId: string,
  accessToken: string,
  events: MetaCAPIEvent[],
  testEventCode?: string
) {
  if (!/^\d+$/.test(pixelId) || !accessToken || !events.length) return;

  const url = `https://graph.facebook.com/v22.0/${pixelId}/events`;
  
  const payload = {
    data: events,
    access_token: accessToken,
    ...(testEventCode ? { test_event_code: testEventCode } : {}),
  };

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(4_000),
    });

    const result = await response.json() as { events_received?: number; error?: { code?: number } };
    
    if (!response.ok) {
      console.warn('Meta CAPI recusou o envio:', response.status, result?.error?.code);
      return { success: false, error: result };
    }

    return { success: true, data: result };
  } catch {
    console.warn('Meta CAPI indisponível.');
    return { success: false };
  }
}

export function hashData(data: string): string {
  return crypto.createHash('sha256').update(data.trim().toLowerCase()).digest('hex');
}

export function mapEventToMeta(type: string): string | null {
  if (['PageView', 'ViewContent', 'InitiateCheckout', 'Purchase', 'Lead', 'AddToCart', 'AddPaymentInfo'].includes(type)) {
    return type;
  }
  const map: Record<string, string> = {
    'page_view': 'PageView',
    'purchase': 'Purchase',
    'checkout_start': 'InitiateCheckout',
    'checkout_interaction': 'InitiateCheckout',
    'add_payment_info': 'AddPaymentInfo',
    'add_to_cart': 'AddToCart',
    'view_content': 'ViewContent',
    'ClickCTA': 'ViewContent',
    'ScrollComplete': 'ViewContent',
    'lead': 'Lead',
    'complete_registration': 'CompleteRegistration',
    'lesson_complete': 'LessonComplete',
  };
  return map[type] || null;
}

/** The checkout collects a Brazilian DDD + line, or an explicitly international number. */
export function metaPhone(raw: unknown): string | undefined {
  if (typeof raw !== 'string' || !/^[+()\d\s.-]+$/.test(raw.trim())) return;
  const international = /^(\+|00)/.test(raw.trim());
  let digits = raw.replace(/\D/g, '');
  if (international) digits = digits.replace(/^00/, '');
  else if (/^[1-9]\d{9,10}$/.test(digits)) digits = '55' + digits;
  else if (!/^55[1-9]\d{9,10}$/.test(digits)) return;
  if (/^[1-9]\d{7,14}$/.test(digits)) return digits;
}

export function metaMatchData(input: { email?: string; phone?: string; name?: string; customerId?: string }) {
  const data: UserData = {};
  if (typeof input.email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) data.em = hashData(input.email);
  const phone = metaPhone(input.phone);
  if (phone) data.ph = hashData(phone);
  if (input.customerId) data.external_id = hashData(input.customerId);
  const names = typeof input.name === 'string' ? input.name.normalize('NFC').trim().toLowerCase().split(/\s+/) : [];
  const first = names[0], last = names.length > 1 ? names[names.length - 1] : '';
  if (first && /^\p{L}[\p{L}'’-]*$/u.test(first)) data.fn = hashData(first);
  if (last && /^\p{L}[\p{L}'’-]*$/u.test(last)) data.ln = hashData(last);
  return data;
}

// Checkout links can carry renewal credentials and prefilled buyer details.
export function metaSourceUrl(value: unknown) {
  try {
    const url = new URL(String(value));
    if (url.protocol === 'https:' || url.protocol === 'http:') return url.origin + (/^\/(?:m|auth\/callback)(?:\/|$)/i.test(url.pathname) ? '/' : url.pathname);
  } catch { /* Missing or malformed URL. */ }
}

export function metaBrowserId(value: unknown) {
  return typeof value === 'string' && /^fb\.\d+\.\d{10,16}\.[\w.-]{1,512}$/.test(value) ? value : undefined;
}

export function projectMetaSource(project: { payDomain?: string; appDomain?: string; domain?: string }, source?: unknown) {
  const host = project.payDomain || project.appDomain || project.domain;
  return metaSourceUrl(source) || metaSourceUrl(host && (/^https?:\/\//i.test(host) ? host : `https://${host}`))
    || metaSourceUrl(process.env.FRONTEND_URL || 'http://localhost:5173');
}
