export type Attribution = {
  channel: 'paid' | 'social' | 'organic' | 'direct';
  source: string;
  medium: string;
  campaign: string;
  content?: string;
  term?: string;
  fbclid?: string;
  gclid?: string;
  ttclid?: string;
  referrer?: string;
};

export function inferAttribution(input: {
  utm?: { source?: string; medium?: string; campaign?: string; content?: string; term?: string };
  fbclid?: string;
  gclid?: string;
  ttclid?: string;
  referrer?: string;
}): Attribution {
  const utm = input.utm || {};
  const ref = String(input.referrer || '').toLowerCase();

  if (utm.source || utm.medium || input.fbclid || input.gclid || input.ttclid) {
    let source = utm.source || '';
    let medium = utm.medium || '';
    if (input.fbclid && !source) source = 'facebook';
    if (input.gclid && !source) source = 'google';
    if (input.ttclid && !source) source = 'tiktok';
    if (input.fbclid && !medium) medium = 'paid';
    if (input.gclid && !medium) medium = 'cpc';
    if (input.ttclid && !medium) medium = 'paid';
    const paid = /cpc|ppc|paid|ads|paidsocial|paid_social/i.test(medium) || !!input.fbclid || !!input.gclid || !!input.ttclid;
    return {
      channel: paid ? 'paid' : /social|instagram|facebook|tiktok/i.test(source + medium) ? 'social' : 'organic',
      source: source || 'ads',
      medium: medium || 'paid',
      campaign: utm.campaign || '',
      content: utm.content,
      term: utm.term,
      fbclid: input.fbclid,
      gclid: input.gclid,
      ttclid: input.ttclid,
      referrer: input.referrer,
    };
  }

  if (ref) {
    if (/instagram\.com|l\.instagram/.test(ref)) {
      return { channel: 'social', source: 'instagram', medium: 'social', campaign: '', referrer: input.referrer };
    }
    if (/facebook\.com|fb\.com|l\.facebook|m\.facebook/.test(ref)) {
      return { channel: 'social', source: 'facebook', medium: 'social', campaign: '', referrer: input.referrer };
    }
    if (/tiktok\.com/.test(ref)) {
      return { channel: 'social', source: 'tiktok', medium: 'social', campaign: '', referrer: input.referrer };
    }
    if (/google\.|bing\.|yahoo\./.test(ref)) {
      return { channel: 'organic', source: 'google', medium: 'organic', campaign: '', referrer: input.referrer };
    }
    if (/youtube\.com|youtu\.be/.test(ref)) {
      return { channel: 'social', source: 'youtube', medium: 'social', campaign: '', referrer: input.referrer };
    }
    try {
      const host = new URL(ref.startsWith('http') ? ref : `https://${ref}`).hostname.replace(/^www\./, '');
      return { channel: 'organic', source: host, medium: 'referral', campaign: '', referrer: input.referrer };
    } catch {
      return { channel: 'organic', source: 'referral', medium: 'referral', campaign: '', referrer: input.referrer };
    }
  }

  return { channel: 'direct', source: 'direct', medium: 'none', campaign: '' };
}
