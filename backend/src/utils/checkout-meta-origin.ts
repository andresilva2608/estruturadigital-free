import { metaSourceUrl } from '../services/meta-capi';

export function checkoutOriginAllowed(origin: string | undefined, project: { payDomain?: string; appDomain?: string; domain?: string } = {}) {
  if (!origin) return false;
  const candidates = [project.payDomain, project.appDomain, project.domain, process.env.FRONTEND_URL,
    ...(process.env.ALLOWED_ORIGINS?.split(',') ?? ['http://localhost:5173', 'http://127.0.0.1:5173'])];
  return candidates.some(candidate => {
    if (!candidate?.trim()) return false;
    const value = candidate.trim();
    return metaSourceUrl(/^https?:\/\//i.test(value) ? value : 'https://' + value)?.replace(/\/$/, '') === origin;
  });
}
