export const PLATFORM_NAME = process.env.PLATFORM_NAME || 'Estrutura Digital Free';

export function platformOrigin(): string {
  return (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');
}

export function platformHost(): string {
  try {
    return new URL(platformOrigin()).host;
  } catch {
    return 'localhost';
  }
}

export const DOMAIN_VERIFY_PREFIX = process.env.DOMAIN_VERIFY_PREFIX || 'estruturadigital-verify';
