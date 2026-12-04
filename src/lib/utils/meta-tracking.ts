/**
 * Meta Tracking Helpers
 * Capture _fbp cookie, fbclid URL param, and generate deterministic event IDs
 * for browser-server deduplication.
 */

/** Read the Meta Pixel _fbp cookie if present */
export function getMetaFbp(): string | undefined {
  const match = document.cookie.match(/(^|; )_fbp=([^;]+)/);
  return match ? match[2] : undefined;
}

/** Use the existing click ID, or form one from a real fbclid. */
let recordedClick: { click: string; fbc: string } | undefined;
export function getMetaFbc(knownClick?: string | null): string | undefined {
  const cookie = document.cookie.match(/(?:^|; )_fbc=([^;]+)/)?.[1];
  const click = new URLSearchParams(window.location.search).get('fbclid') || knownClick;
  if (cookie && /^fb\.\d+\.\d{10,16}\.[\w.-]{1,512}$/.test(cookie) && (!click || cookie.endsWith('.' + click))) return cookie;
  if (!click || !/^[\w.-]{1,512}$/.test(click)) return;
  if (recordedClick?.click !== click) recordedClick = { click, fbc: `fb.1.${Date.now()}.${click}` };
  return recordedClick.fbc;
}

/** Both Pixel and the server use the same ID for a given event. */
export function generateEventId(type: string): string {
  return type + '_' + (window.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2));
}

/** Build tracking data payload enriched with Meta params */
export function buildTrackingData(
  baseData?: Record<string, unknown>
): Record<string, unknown> {
  return {
    ...baseData,
    fbp: getMetaFbp(),
    fbc: getMetaFbc(),
    url: window.location.origin + window.location.pathname,
    referrer: document.referrer,
  };
}
