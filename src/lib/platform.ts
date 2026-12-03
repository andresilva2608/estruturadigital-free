export const PLATFORM_NAME = 'Estrutura Digital Free';

export const PLATFORM_PALETTES = {
  light: {
    primary: "#18565a",
    secondary: "#426512",
    background: "#f1faf0",
    foreground: "#102f34",
    card: "#ffffff",
  },
  dark: {
    primary: "#c5ef69",
    secondary: "#86c6ad",
    background: "#091c20",
    foreground: "#f1faf0",
    card: "#102f34",
  },
};

export function platformHost(): string {
  const fromEnv = import.meta.env.VITE_PLATFORM_HOST as string | undefined;
  if (fromEnv) return fromEnv.replace(/^https?:\/\//, '').replace(/\/$/, '');
  if (typeof window !== 'undefined') return window.location.host;
  return 'localhost';
}

export function platformOrigin(): string {
  const fromEnv = import.meta.env.VITE_PLATFORM_HOST as string | undefined;
  if (fromEnv) {
    if (fromEnv.startsWith('http')) return fromEnv.replace(/\/$/, '');
    return `https://${fromEnv}`;
  }
  if (typeof window !== 'undefined') return window.location.origin;
  return 'http://localhost:8080';
}

/** Hosts da própria plataforma (não são domínio de tenant). */
export function isPlatformDefaultHost(hostname: string): boolean {
  const configured = (import.meta.env.VITE_PLATFORM_HOST as string | undefined)
    ?.replace(/^https?:\/\//, '')
    .replace(/\/$/, '');
  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    (!!configured && (hostname === configured || hostname === `www.${configured}`)) ||
    hostname.endsWith('.web.app') ||
    hostname.endsWith('.firebaseapp.com') ||
    hostname.endsWith('.workers.dev') ||
    hostname.endsWith('.run.app') ||
    hostname.endsWith('.vercel.app') ||
    hostname.endsWith('.lovable.app') ||
    hostname.endsWith('.lovableproject.com')
  );
}
