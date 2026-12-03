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

/** Read fbclid from current URL */
export function getMetaFbc(): string | undefined {
  const params = new URLSearchParams(window.location.search);
  return params.get("fbclid") || undefined;
}

/** Generate a deterministic event ID for deduplication */
export function generateEventId(type: string): string {
  return `${type}_${window.location.pathname}_${Date.now()}`;
}

/** Build tracking data payload enriched with Meta params */
export function buildTrackingData(
  baseData?: Record<string, unknown>
): Record<string, unknown> {
  return {
    ...baseData,
    fbp: getMetaFbp(),
    fbc: getMetaFbc(),
    url: window.location.href,
    referrer: document.referrer,
  };
}
