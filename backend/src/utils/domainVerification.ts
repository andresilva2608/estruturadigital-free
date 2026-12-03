import { promises as dns } from 'dns';

const PLATFORM_CNAME = 'localhost';

// Strip protocol/path/port so DNS queries hit the bare hostname
export function normalizeHostname(raw: string): string {
  return raw
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '')
    .replace(/:\d+$/, '')
    .toLowerCase();
}

// Bound DNS lookups so a slow resolver can't hang the request
function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error('DNS_TIMEOUT')), ms)),
  ]);
}

export interface DomainVerificationResult {
  verified: boolean;
  method: 'txt' | 'cname' | null;
  hostname: string;
  expected: { txt: string; cname: string };
}

/**
 * Verify ownership of a custom domain.
 * Primary check: TXT record `estruturadigital-verify=<projectId>` (proves DNS control).
 * Fallback: CNAME pointing at the platform (proves routing is in place).
 */
export async function verifyDomainOwnership(domain: string, projectId: string): Promise<DomainVerificationResult> {
  const hostname = normalizeHostname(domain);
  const expectedToken = `estruturadigital-verify=${projectId}`;

  let verified = false;
  let method: 'txt' | 'cname' | null = null;

  try {
    const txt = await withTimeout(dns.resolveTxt(hostname), 5000);
    const flattened = txt.map((chunks) => chunks.join(''));
    if (flattened.includes(expectedToken)) {
      verified = true;
      method = 'txt';
    }
  } catch { /* no TXT records / NXDOMAIN / timeout — fall through */ }

  if (!verified) {
    try {
      const cnames = await withTimeout(dns.resolveCname(hostname), 5000);
      if (cnames.some((c) => normalizeHostname(c) === PLATFORM_CNAME)) {
        verified = true;
        method = 'cname';
      }
    } catch { /* no CNAME (e.g. apex domain) — leave unverified */ }
  }

  return { verified, method, hostname, expected: { txt: expectedToken, cname: PLATFORM_CNAME } };
}
