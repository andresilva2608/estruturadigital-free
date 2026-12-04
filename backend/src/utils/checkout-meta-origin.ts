type CheckoutDomains = { payDomain?: string; appDomain?: string; domain?: string };

function parseCheckoutOrigin(value: unknown): string | undefined {
  if (typeof value !== 'string' || !value.trim()) return;
  const candidate = value.trim();
  try {
    const url = new URL(candidate.includes('://') ? candidate : `https://${candidate}`);
    if (url.username || url.password) return;
    if (url.protocol === 'https:' || (url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))) {
      return url.origin;
    }
  } catch { /* Skip malformed domains from legacy project settings. */ }
}

export function projectCheckoutOrigins(project: CheckoutDomains): string[] {
  const values = [project.payDomain, project.appDomain, project.domain, process.env.FRONTEND_URL,
    ...(process.env.ALLOWED_ORIGINS?.split(',') ?? ['http://localhost:5173', 'http://127.0.0.1:5173'])];
  return [...new Set(values.map(parseCheckoutOrigin).filter((value): value is string => Boolean(value)))];
}

export function checkoutOriginAllowed(origin: string | undefined, project?: CheckoutDomains) {
  return Boolean(origin && project && projectCheckoutOrigins(project).includes(origin));
}
