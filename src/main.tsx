import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { registerSW } from "virtual:pwa-register";
import { restoreTenantThemeFromCache, applyTenantTheme, type TenantTheme } from "./lib/tenant-theme";

const TENANT_THEME_KEY = "estruturadigital:tenant_theme";
const PUSH_NAV_CACHE = "estruturadigital-push-navigation-v1";
const PUSH_NAV_KEY = "/__estruturadigital_push_target__";

function safePushTarget(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value, window.location.origin);
    if (url.protocol !== "https:" && url.origin !== window.location.origin) return null;
    return url.href;
  } catch {
    return null;
  }
}

function openPushTarget(value: unknown): boolean {
  const target = safePushTarget(value);
  if (!target || target === window.location.href) return false;
  window.location.assign(target);
  return true;
}

async function consumePendingPushTarget(): Promise<boolean> {
  if (!("caches" in window)) return false;
  try {
    const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), 400));
    const opened = caches.open(PUSH_NAV_CACHE).then(async (cache) => {
      const key = new URL(PUSH_NAV_KEY, window.location.origin).href;
      const response = await cache.match(key);
      await cache.delete(key);
      return response;
    });
    const response = await Promise.race([opened, timeout]);
    if (!response) return false;
    const pending = await response.json() as { url?: string; clickedAt?: number };
    if (!pending.clickedAt || Date.now() - pending.clickedAt > 5 * 60 * 1000) return false;
    return openPushTarget(pending.url);
  } catch {
    return false;
  }
}

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.addEventListener("message", event => {
    if (event.data?.type !== "ESTRUTURADIGITAL_FREE_PUSH_NAVIGATE") return;
    void (async () => {
      try {
        const cache = await caches.open(PUSH_NAV_CACHE);
        await cache.delete(new URL(PUSH_NAV_KEY, window.location.origin).href);
      } catch { /* o redirecionamento continua mesmo sem limpar o fallback */ }
      openPushTarget(event.data.url);
    })();
  });
}

/** Domínios "padrão" da plataforma — não têm tema de tenant próprio. */
function isDefaultDomain(hostname: string): boolean {
  return (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname.endsWith("localhost") ||
    hostname.endsWith("web.app") ||
    hostname.endsWith("firebaseapp.com") ||
    hostname.endsWith("run.app") ||
    hostname.endsWith("vercel.app") ||
    hostname.endsWith("lovable.app") ||
    hostname.endsWith("lovableproject.com")
  );
}

/** Converte o projectContext do endpoint público em um TenantTheme. */
function contextToTheme(ctx: any): TenantTheme {
  const isDark = document.documentElement.classList.contains("dark");
  return {
    projectSlug: ctx?.slug,
    primaryColor: ctx?.theme?.primaryColor,
    secondaryColor: ctx?.theme?.secondaryColor,
    primaryGradient: ctx?.theme?.primaryGradient,
    secondaryGradient: ctx?.theme?.secondaryGradient,
    colors: ctx?.settings?.colors,
    mode: isDark ? "dark" : "light",
  };
}

/**
 * Em domínio personalizado SEM cache (origem nova = localStorage vazio), resolve
 * o tema pelo domínio ANTES de montar o React, evitando o flash do tema Estrutura Digital.
 * Tem timeout curto: se a API demorar/falhar, segue o boot com o tema padrão.
 */
async function ensureTenantThemeBeforeMount(): Promise<void> {
  // Já há tema em cache? restoreTenantThemeFromCache() já cuidou — nada a fazer.
  try {
    if (localStorage.getItem(TENANT_THEME_KEY)) return;
  } catch {
    return; // storage indisponível — segue com padrão
  }

  const hostname = window.location.hostname;
  if (isDefaultDomain(hostname)) return;

  const base = import.meta.env.VITE_API_BASE_URL || "http://localhost:8080/api/v1";
  const url = `${base}/public/project-by-domain?domain=${encodeURIComponent(hostname)}`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return;
    const ctx = await res.json();
    if (!ctx) return;
    // Cacheia o contexto p/ Login/StudentLayout reaproveitarem (evita refetch).
    try {
      const json = JSON.stringify(ctx);
      localStorage.setItem("projectContext", json);
      sessionStorage.setItem("projectContext", json);
    } catch { /* ignore */ }
    // Aplica o tema (também grava no cache de tema → próximos loads instantâneos).
    applyTenantTheme(contextToTheme(ctx));
  } catch {
    // timeout/erro de rede — segue o boot normalmente com o tema padrão
  }
}

/** Rotas internas da plataforma — SEMPRE identidade Estrutura Digital, nunca tema de tenant. */
function isPlatformRoute(pathname: string): boolean {
  return pathname.startsWith('/admin');
}

/**
 * Aplica a marca do tenant no <head> ANTES do mount: favicon, <title> e o link
 * do manifest (endpoint por tenant). Sem isso, aba/instalação de PWA feitas
 * antes do React trocar os links (Login/StudentLayout) mostravam a marca
 * Estrutura Digital — e o /manifest.json do index.html caía no catch-all do SPA
 * (HTML → "Manifest: Syntax error"). Cosmético e à prova de falhas: qualquer
 * erro aqui NÃO pode impedir o boot do app.
 */
function applyTenantBrandingHead(): void {
  try {
    const raw = localStorage.getItem("projectContext") || sessionStorage.getItem("projectContext");
    if (!raw) return;
    const ctx = JSON.parse(raw);

    const name = ctx?.branding?.name || ctx?.name;
    if (name) document.title = name;

    const favicon = ctx?.theme?.favicon || ctx?.theme?.appIcon || ctx?.theme?.logo;
    if (favicon) {
      let icon = document.querySelector("link[rel~='icon']") as HTMLLinkElement | null;
      if (!icon) {
        icon = document.createElement("link");
        icon.rel = "icon";
        document.head.appendChild(icon);
      }
      icon.href = favicon;
    }

    if (ctx?.companyId && ctx?.projectId) {
      const apiBase = import.meta.env.VITE_API_BASE_URL || "http://localhost:8080/api/v1";
      let manifest = document.querySelector('link[rel="manifest"]') as HTMLLinkElement | null;
      if (!manifest) {
        manifest = document.createElement("link");
        manifest.rel = "manifest";
        document.head.appendChild(manifest);
      }
      // URL estável (sem cache-buster): o Android re-verifica o manifest da
      // instalação por esta URL para atualizar ícone/nome do PWA.
      manifest.href = `${apiBase}/pwa/manifest?companyId=${encodeURIComponent(ctx.companyId)}&projectId=${encodeURIComponent(ctx.projectId)}`;
    }
  } catch {
    // branding nunca bloqueia o boot
  }
}

async function bootstrap() {
  const rootEl = document.getElementById("root");
  if (!rootEl) return;

  try {
    createRoot(rootEl).render(
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    );
    try { sessionStorage.removeItem("estruturadigital:sw_recovered"); } catch { /* ignore */ }
  } catch (err) {
    console.error("Falha ao montar o app", err);
    rootEl.innerHTML = '<p style="color:#fff;font-family:sans-serif;padding:24px">Erro ao carregar a Estrutura Digital. Recarregue a página.</p>';
    return;
  }

  // Deep link de push não pode bloquear o boot.
  void consumePendingPushTarget();

  if (!isPlatformRoute(window.location.pathname)) {
    restoreTenantThemeFromCache();
    void ensureTenantThemeBeforeMount();
    applyTenantBrandingHead();
  }

  if ("serviceWorker" in navigator) {
    const wasControlled = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!wasControlled) return;
      if (window.location.pathname.startsWith("/checkout")) return;
      window.location.reload();
    });
  }

  registerSW({
    immediate: true,
    onRegisteredSW(_swUrl, registration) {
      setInterval(() => registration?.update(), 60 * 60 * 1000);
    },
  });
}

void bootstrap();
