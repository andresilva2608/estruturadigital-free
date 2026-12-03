import axios, { AxiosInstance, InternalAxiosRequestConfig } from 'axios';

const baseURL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

const api: AxiosInstance = axios.create({
  baseURL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 30000,
});

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = localStorage.getItem('authToken');
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  // Send tenant context headers from stored user
  const storedUser = localStorage.getItem('user');
  if (storedUser && config.headers) {
    try {
      const user = JSON.parse(storedUser);
      if (user.companyId) {
        config.headers['x-company-id'] = user.companyId;
      }
      if (user.projectId) {
        config.headers['x-project-id'] = user.projectId;
      }
    } catch {
      // ignore parse errors
    }
  }

  return config;
});

// ─── Renovação de sessão ──────────────────────────────────────────────────────
// O backend aceita refresh até de token EXPIRADO (janela de graça), desde que a
// sessão não tenha sido revogada. Aqui: (1) num 401, tenta renovar 1x e repete a
// request antes de pensar em mandar pro login; (2) no boot, renova proativamente
// quando o token já passou da metade da vida. Single-flight: as páginas disparam
// várias requests em paralelo e um 401 em
// cada uma NÃO pode virar uma corrida de refreshes.

let refreshInFlight: Promise<string | null> | null = null;

function refreshAuthToken(): Promise<string | null> {
  if (!refreshInFlight) {
    const current = localStorage.getItem('authToken');
    refreshInFlight = (
      !current
        ? Promise.resolve<string | null>(null)
        : // axios "cru" de propósito: o interceptor deste módulo não pode ver o 401
          // de um refresh que falhou (viraria loop / redirect indevido).
          axios
            .post<{ token?: string }>(`${baseURL}/auth/refresh`, { token: current })
            .then((r) => {
              const token = r.data?.token ?? null;
              if (token) localStorage.setItem('authToken', token);
              return token;
            })
            .catch(() => null)
    ).finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

function decodeJwtPayload(token: string): { iat?: number; exp?: number } | null {
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(base64));
  } catch {
    return null;
  }
}

/** Renova no boot se o token já consumiu mais da metade da vida (ou expirou). */
function maybeRefreshOnBoot() {
  const token = localStorage.getItem('authToken');
  if (!token) return;
  const payload = decodeJwtPayload(token);
  if (!payload?.exp || !payload.iat) return;
  const halfLife = payload.iat + (payload.exp - payload.iat) / 2;
  if (Date.now() / 1000 > halfLife) {
    void refreshAuthToken();
  }
}

if (typeof window !== 'undefined') {
  // Atrasado para não competir com as requests do boot do app.
  setTimeout(maybeRefreshOnBoot, 3000);
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      // Don't redirect if the 401 came from the login endpoint itself
      const requestUrl: string = error.config?.url || '';
      const isLoginRequest = requestUrl.includes('/auth/login') || requestUrl.includes('/auth/verify');
      if (!isLoginRequest) {
        // 1ª tentativa: renovar a sessão em silêncio e repetir a request.
        if (!error.config?._sessionRetry && localStorage.getItem('authToken')) {
          const newToken = await refreshAuthToken();
          if (newToken) {
            error.config._sessionRetry = true;
            return api.request(error.config);
          }
        }

        localStorage.removeItem('authToken');
        localStorage.removeItem('user');

        // Redirect to appropriate login based on current route
        const pathname = window.location.pathname;
        // Fluxos públicos de compra/acesso: um 401 de token velho no storage
        // NÃO pode arrancar o comprador do checkout para a tela de login.
        const isPublicFlow =
          pathname.startsWith('/checkout') ||
          pathname.startsWith('/p/') ||
          pathname.startsWith('/m/') ||
          pathname.startsWith('/auth/callback');
        if (!isPublicFlow) {
          const loginPath = pathname.startsWith('/admin')
            ? '/admin/login'
            : '/student/login';

          window.location.href = loginPath;
        }
      }
    }
    return Promise.reject(error);
  }
);

export default api;
