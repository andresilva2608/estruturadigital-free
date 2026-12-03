import { PLATFORM_PALETTES } from "./platform";

/**
 * TenantThemeService
 *
 * Responsável por aplicar, restaurar e limpar o tema visual de um tenant
 * (projeto) na área do aluno.
 *
 * ARQUITETURA DE TOKENS (3 camadas):
 *   Layer 1 — Primitivos: valores brutos definidos no index.css
 *   Layer 2 — Semânticos: aliases que apontam para os primitivos (index.css)
 *   Layer 3 — Tenant: sobrescreve a Layer 2 dinamicamente via inline styles
 *             + marca o <html> com [data-tenant] para escopo CSS se necessário
 *
 * Uso:
 *   restoreTenantThemeFromCache()   → chamar antes da primeira renderização
 *   applyTenantTheme(theme)         → chamar ao receber projectConfig da API
 *   clearTenantTheme()              → chamar no logout
 */

const TENANT_THEME_ATTR = 'data-tenant';
const TENANT_THEME_KEY = 'estruturadigital:tenant_theme';

/** Vars CSS que este serviço pode injetar — usadas no cleanup */
const INJECTED_VARS = [
  '--primary',
  '--primary-foreground',
  '--ring',
  '--secondary',
  '--secondary-foreground',
  '--accent',
  '--accent-foreground',
  '--background',
  '--foreground',
  '--card',
  '--gradient-primary',
  '--gradient-glow',
  '--shadow-glow',
  // Semantic aliases (Layer 2 overrides)
  '--color-brand-primary',
  '--color-brand-secondary',
  '--color-bg-app',
  '--color-bg-surface',
  '--color-text-primary',
] as const;

// ─── Types ────────────────────────────────────────────────────────────────────

export interface TenantPalette {
  primary?: string;
  secondary?: string;
  background?: string;
  foreground?: string;
  card?: string;
}

export interface TenantTheme {
  /** Slug do projeto — usado como valor do atributo [data-tenant] */
  projectSlug?: string;
  /** Cor primária em hex (fallback quando palette não está disponível) */
  primaryColor?: string;
  /** Cor secundária em hex (fallback) */
  secondaryColor?: string;
  /** Gradiente primário completo (CSS string) */
  primaryGradient?: string;
  /** Gradiente secundário / glow (CSS string) */
  secondaryGradient?: string;
  /** Paletas completas por modo — preferidas sobre primaryColor/secondaryColor */
  colors?: {
    dark?: TenantPalette;
    light?: TenantPalette;
  };
  /** Modo de cor atual do usuário */
  mode?: 'dark' | 'light';
}

// ─── Internal helpers ─────────────────────────────────────────────────────────

/**
 * Converte cor hex (#RRGGBB) para string HSL no formato do shadcn/ui:
 * "H S% L%" (sem `hsl()` wrapper — o Tailwind aplica via `hsl(var(--*))`)
 */
function hexToHSL(hex: string): string | null {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!result) return null;
  let r = parseInt(result[1], 16) / 255;
  let g = parseInt(result[2], 16) / 255;
  let b = parseInt(result[3], 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
      case g: h = ((b - r) / d + 2) / 6; break;
      case b: h = ((r - g) / d + 4) / 6; break;
    }
  }
  return `${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

/**
 * Calcula a cor de foreground (texto) para uma cor de fundo hex.
 * Retorna HSL string escura ou clara para garantir contraste WCAG AA.
 */
export function contrastForegroundHSL(hexColor: string): string {
  const hex = hexColor.replace('#', '');
  const r = parseInt(hex.substring(0, 2), 16);
  const g = parseInt(hex.substring(2, 4), 16);
  const b = parseInt(hex.substring(4, 6), 16);
  const [red, green, blue] = [r, g, b].map(value => {
    const srgb = value / 255;
    return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  return luminance > 0.179 ? '0 0% 0%' : '0 0% 100%';
}

/**
 * Atualiza a meta theme-color do PWA para refletir a cor primária do tenant
 * na barra do navegador / status bar do dispositivo.
 */
function updatePWAThemeColor(color: string | undefined) {
  if (!color) return;
  let meta = document.querySelector('meta[name="theme-color"]') as HTMLMetaElement | null;
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'theme-color';
    document.head.appendChild(meta);
  }
  meta.content = color;
}

export function updatePlatformThemeColor() {
  const root = document.documentElement;
  if (root.hasAttribute(TENANT_THEME_ATTR)) return;
  const light = root.classList.contains('light');
  updatePWAThemeColor(light ? PLATFORM_PALETTES.light.background : PLATFORM_PALETTES.dark.card);
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Aplica o tema do tenant no elemento raiz do documento.
 *
 * Sobrescreve os tokens semânticos (Layer 2) com os valores do projeto via
 * inline styles no `<html>`, e marca o elemento com [data-tenant] para
 * possível escopo CSS adicional.
 *
 * Deve ser chamado logo que o projectConfig chegar da API.
 */
export function applyTenantTheme(theme: TenantTheme) {
  if (!theme) return;

  const root = document.documentElement;
  INJECTED_VARS.forEach(v => root.style.removeProperty(v));
  root.setAttribute(TENANT_THEME_ATTR, theme.projectSlug || 'active');

  const mode = theme.mode ?? 'dark';
  const palette = theme.colors?.[mode] ?? theme.colors?.light;

  if (palette) {
    // Paleta completa por modo (fonte preferida)
    if (palette.primary) {
      const hsl = hexToHSL(palette.primary);
      if (hsl) {
        root.style.setProperty('--primary', hsl);
        root.style.setProperty('--ring', hsl);
        root.style.setProperty('--primary-foreground', contrastForegroundHSL(palette.primary));
        root.style.setProperty('--color-brand-primary', palette.primary);
      }
    }
    if (palette.secondary) {
      const hsl = hexToHSL(palette.secondary);
      if (hsl) {
        root.style.setProperty('--secondary', hsl);
        root.style.setProperty('--secondary-foreground', contrastForegroundHSL(palette.secondary));
        root.style.setProperty('--color-brand-secondary', palette.secondary);
      }
    }
    if (palette.background) {
      const hsl = hexToHSL(palette.background);
      if (hsl) {
        root.style.setProperty('--background', hsl);
        root.style.setProperty('--color-bg-app', palette.background);
      }
    }
    if (palette.foreground) {
      const hsl = hexToHSL(palette.foreground);
      if (hsl) {
        root.style.setProperty('--foreground', hsl);
        root.style.setProperty('--color-text-primary', palette.foreground);
      }
    }
    if (palette.card) {
      const hsl = hexToHSL(palette.card);
      if (hsl) {
        root.style.setProperty('--card', hsl);
        root.style.setProperty('--color-bg-surface', palette.card);
      }
    }
  } else {
    // Fallback: usar primaryColor / secondaryColor quando paleta completa não existe
    if (theme.primaryColor) {
      const hsl = hexToHSL(theme.primaryColor);
      if (hsl) {
        root.style.setProperty('--primary', hsl);
        root.style.setProperty('--ring', hsl);
        root.style.setProperty('--primary-foreground', contrastForegroundHSL(theme.primaryColor));
        root.style.setProperty('--color-brand-primary', theme.primaryColor);
      }
    }
    if (theme.secondaryColor) {
      const hsl = hexToHSL(theme.secondaryColor);
      if (hsl) {
        root.style.setProperty('--secondary', hsl);
        root.style.setProperty('--secondary-foreground', contrastForegroundHSL(theme.secondaryColor));
        root.style.setProperty('--color-brand-secondary', theme.secondaryColor);
      }
    }
  }

  // Hover e foco de dropdowns, selects e botões ghost usam um tom suave da primária do projeto.
  const effectivePrimary = palette?.primary || theme.primaryColor;
  if (effectivePrimary) {
    const phsl = hexToHSL(effectivePrimary);
    if (phsl) {
      const hue = phsl.split(' ')[0];
      const isLight = mode === 'light';
      root.style.setProperty('--accent', `${hue} ${isLight ? '60% 92%' : '40% 22%'}`);
      root.style.setProperty('--accent-foreground', phsl);
    }
  }

  // Gradientes
  root.style.setProperty(
    '--gradient-primary',
    theme.primaryGradient ?? 'linear-gradient(135deg, hsl(var(--primary)) 0%, hsl(var(--secondary)) 100%)',
  );
  root.style.setProperty(
    '--gradient-glow',
    theme.secondaryGradient ?? 'linear-gradient(135deg, hsl(var(--primary) / 0.2) 0%, hsl(var(--secondary) / 0.2) 100%)',
  );
  root.style.setProperty('--shadow-glow', '0 0 40px -10px hsl(var(--primary) / 0.5)');

  // PWA: atualiza a cor da barra do navegador / status bar
  const rawPrimary = (palette?.primary) ?? theme.primaryColor;
  const defaultColor = mode === 'light' ? PLATFORM_PALETTES.light.background : PLATFORM_PALETTES.dark.card;
  updatePWAThemeColor(rawPrimary || defaultColor);

  // Cache para restauração rápida sem flash no próximo reload.
  // localStorage persiste entre relançamentos do PWA (sessionStorage não).
  try {
    const json = JSON.stringify(theme);
    localStorage.setItem(TENANT_THEME_KEY, json);
    sessionStorage.setItem(TENANT_THEME_KEY, json);
  } catch (_) { /* storage indisponível (modo privado/quota) — ignorar */ }
}

/**
 * Restaura o tema do cache de sessão.
 * Deve ser chamado o mais cedo possível (antes da primeira renderização visual)
 * para evitar flash de tema padrão ao recarregar a página.
 */
export function restoreTenantThemeFromCache() {
  try {
    const cached = localStorage.getItem(TENANT_THEME_KEY) || sessionStorage.getItem(TENANT_THEME_KEY);
    if (cached) applyTenantTheme(JSON.parse(cached));
  } catch (_) { /* storage indisponível (modo privado/quota) — ignorar */ }
}

/**
 * Remove as variáveis injetadas SEM apagar o cache (localStorage).
 * Uso: áreas admin/superadmin, que devem sempre usar a identidade Estrutura Digital —
 * o cache fica intacto para a área do aluno continuar abrindo sem flash.
 */
export function removeTenantThemeVars() {
  const root = document.documentElement;
  root.removeAttribute(TENANT_THEME_ATTR);
  INJECTED_VARS.forEach(v => root.style.removeProperty(v));
  updatePlatformThemeColor();
}

/**
 * Remove o tema do tenant e restaura os tokens padrão do sistema.
 * Deve ser chamado no logout do aluno.
 */
export function clearTenantTheme() {
  const root = document.documentElement;
  root.removeAttribute(TENANT_THEME_ATTR);
  INJECTED_VARS.forEach(v => root.style.removeProperty(v));

  // Reset PWA theme-color para o padrão do sistema
  updatePlatformThemeColor();

  try {
    localStorage.removeItem(TENANT_THEME_KEY);
    sessionStorage.removeItem(TENANT_THEME_KEY);
  } catch (_) { /* storage indisponível (modo privado/quota) — ignorar */ }
}
