import crypto from 'crypto';

export const signCampaignTrack = (secret: string, data: string) =>
  crypto.createHmac('sha256', secret).update(data).digest('base64url').slice(0, 22);

export function campaignUtms(campaignId: string, messageId: string): Record<string, string> {
  return {
    utm_source: 'email',
    utm_medium: 'email',
    utm_campaign: `em_${campaignId || 'test'}`,
    utm_content: messageId || 'preview',
  };
}

export function appendUtms(url: string, utms: Record<string, string>): string {
  try {
    const u = new URL(url);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return url;
    if (u.searchParams.has('utm_source') || u.searchParams.has('utm_campaign')) {
      if (!u.searchParams.has('utm_source')) u.searchParams.set('utm_source', utms.utm_source);
      if (!u.searchParams.has('utm_medium')) u.searchParams.set('utm_medium', utms.utm_medium);
      return u.toString();
    }
    for (const [k, v] of Object.entries(utms)) u.searchParams.set(k, v);
    return u.toString();
  } catch {
    return url;
  }
}

/**
 * Reescreve href http(s) para o redirect de clique + UTMs (origem=email)
 * e injeta o pixel de abertura.
 */
export function instrumentHtml(opts: {
  html: string;
  qid: string;
  secret: string;
  baseUrl: string;
  campaignId: string;
  messageId: string;
}): string {
  const { qid, secret, baseUrl } = opts;
  const trackBase = `${baseUrl.replace(/\/$/, '')}/api/v1/email-campaigns`;
  const utms = campaignUtms(opts.campaignId, opts.messageId);

  let html = opts.html.replace(
    /href\s*=\s*(["'])(https?:\/\/[^"']+)\1/gi,
    (full, quote: string, url: string) => {
      if (url.startsWith(`${trackBase}/`)) return full;
      if (url.startsWith('mailto:')) return full;
      const isShortLink = url.includes('/m/');
      const dest = isShortLink ? url : appendUtms(url, utms);
      const k = signCampaignTrack(secret, `c:${qid}:${dest}`);
      return `href=${quote}${trackBase}/c/${qid}?u=${encodeURIComponent(dest)}&k=${k}${quote}`;
    },
  );

  const pixel = `<img src="${trackBase}/o/${qid}?k=${signCampaignTrack(secret, `o:${qid}`)}" width="1" height="1" style="display:none;max-width:1px;max-height:1px;" alt="" />`;
  html = html.includes('</body>') ? html.replace('</body>', `${pixel}</body>`) : html + pixel;
  return html;
}
