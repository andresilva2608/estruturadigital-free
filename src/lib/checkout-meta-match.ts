type Buyer = { email: string; name: string; phone: string };
export type CheckoutMetaMatch = Partial<Record<'em' | 'fn' | 'ln' | 'ph', string>>;

export function allowsCheckoutMetaMatch(limitedDataUse: boolean | undefined): boolean {
  const browser = navigator as Navigator & { globalPrivacyControl?: boolean };
  return !limitedDataUse && !browser.globalPrivacyControl && browser.doNotTrack !== '1';
}

/** Hash only the contact fields from the submitted Brazilian checkout, in memory. */
export async function checkoutMetaMatch(buyer: Buyer, opts: { allowWithoutEmail?: boolean } = {}): Promise<CheckoutMetaMatch | undefined> {
  try {
    const email = buyer.email.trim().toLowerCase();
    const values: CheckoutMetaMatch = {};
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) values.em = email;
    else if (!opts.allowWithoutEmail) return;
    const names = buyer.name.normalize('NFC').trim().toLowerCase().split(/\s+/);
    const last = names[names.length - 1];
    const validName = /^\p{L}[\p{L}'’-]*$/u;
    if (validName.test(names[0])) values.fn = names[0];
    if (names.length > 1 && validName.test(last)) values.ln = last;
    const digits = buyer.phone.replace(/\D/g, '');
    if (/^\d{10,11}$/.test(digits)) values.ph = '55' + digits;
    if (!values.em && !values.ph) return;
    const hashed: CheckoutMetaMatch = {};
    await Promise.all((Object.keys(values) as (keyof CheckoutMetaMatch)[]).map(async key => {
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(values[key]!));
      hashed[key] = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
    }));
    return hashed;
  } catch {
    // A browser without Web Crypto can still pay and send the ordinary Pixel event.
    return undefined;
  }
}

export interface CheckoutPixelObservation {
  status: 'called' | 'queued' | 'skipped' | 'error';
  reason?: 'purchase_disabled' | 'pixel_missing' | 'sdk_missing' | 'privacy' | 'buyer_unavailable' | 'init_error' | 'track_error';
  fields: string[];
}

export async function createBrowserReceiptProof() {
  try {
    const proof = crypto.randomUUID();
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(proof));
    return { proof, hash: Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('') };
  } catch { return undefined; }
}

export function observePurchasePixel(pixelId: string | undefined, eventId: string, data: Record<string, unknown>,
  match: CheckoutMetaMatch | undefined, allowed: boolean): CheckoutPixelObservation {
  if (!pixelId) return { status: 'skipped', reason: 'pixel_missing', fields: [] };
  const pixel = window.fbq;
  if (typeof pixel !== 'function') return { status: 'skipped', reason: 'sdk_missing', fields: [] };
  let fields: string[] = [];
  let reason: CheckoutPixelObservation['reason'] = allowed ? 'buyer_unavailable' : 'privacy';
  if (match && allowed) {
    try {
      pixel('init', pixelId, match);
      fields = Object.keys(match);
      reason = undefined;
    } catch { reason = 'init_error'; }
  }
  try {
    const payload = match ? { value: data.value, currency: data.currency, num_items: data.num_items } : data;
    const status = typeof pixel.callMethod === 'function' ? 'called' : 'queued';
    pixel('trackSingle', pixelId, 'Purchase', payload, { eventID: eventId });
    return { status, fields, ...(reason && { reason }) };
  } catch { return { status: 'error', fields, reason: 'track_error' }; }
}

/** Keep the report alive during navigation. Retrying never sends another conversion. */
export async function sendCheckoutPixelObservation(orderId: string, proof: string, observation: CheckoutPixelObservation) {
  const base = import.meta.env.VITE_API_BASE_URL || '/api/v1';
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(base + '/tracking/checkout-meta-observation', {
        method: 'POST', credentials: 'omit', keepalive: true,
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orderId, proof, ...observation }),
        signal: AbortSignal.timeout?.(8000),
      });
      if (response.ok || (response.status < 500 && response.status !== 409 && response.status !== 429)) return;
    } catch { /* Network failures must never block the receipt page. */ }
    if (attempt === 0) await new Promise(resolve => setTimeout(resolve, 1200));
  }
}
