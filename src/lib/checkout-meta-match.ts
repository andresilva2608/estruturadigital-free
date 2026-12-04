type Buyer = { email: string; name: string; phone: string };
export type CheckoutMetaMatch = Partial<Record<'em' | 'fn' | 'ln' | 'ph', string>>;

export function allowsCheckoutMetaMatch(limitedDataUse: boolean | undefined): boolean {
  const browser = navigator as Navigator & { globalPrivacyControl?: boolean };
  return !limitedDataUse && !browser.globalPrivacyControl && browser.doNotTrack !== '1';
}

/** Hash only the contact fields from the submitted Brazilian checkout, in memory. */
export async function checkoutMetaMatch(buyer: Buyer): Promise<CheckoutMetaMatch | undefined> {
  try {
    const email = buyer.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;
    const values: CheckoutMetaMatch = { em: email };
    const names = buyer.name.normalize('NFC').trim().toLowerCase().split(/\s+/);
    const last = names[names.length - 1];
    const validName = /^\p{L}[\p{L}'’-]*$/u;
    if (validName.test(names[0])) values.fn = names[0];
    if (names.length > 1 && validName.test(last)) values.ln = last;
    const digits = buyer.phone.replace(/\D/g, '');
    if (/^\d{10,11}$/.test(digits)) values.ph = '55' + digits;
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
