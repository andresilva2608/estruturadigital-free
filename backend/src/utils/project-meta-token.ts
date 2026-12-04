import { encryptSecret, isEncrypted } from './encryption';

// Older dashboards round-trip this field when saving unrelated settings.
const savedToken = '••••••••';

export function adminProject<T extends { settings?: any }>(project: T): T {
  if (!project.settings?.fbAccessToken) return project;
  return { ...project, settings: { ...project.settings, fbAccessToken: savedToken } };
}

export function storeMetaToken(settings: Record<string, unknown>, existing?: string) {
  const value = settings.fbAccessToken;
  if (value === savedToken || value === undefined) {
    const { fbAccessToken, ...rest } = settings;
    return typeof existing === 'string' && existing ? { ...rest, fbAccessToken: isEncrypted(existing) ? existing : encryptSecret(existing) } : rest;
  }
  if (typeof value !== 'string') throw new Error('Invalid Meta token');
  const trimmed = value.trim();
  return { ...settings, fbAccessToken: trimmed ? encryptSecret(trimmed) : '' };
}
