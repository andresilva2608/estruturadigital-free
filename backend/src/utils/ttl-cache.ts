// Cache em memória com TTL para respostas de endpoints quentes (Firestore é
// cobrado por leitura de documento; o db-estruturadigital é nomeado e não tem free
// tier, então cada leitura poupada é custo direto).
//
// Características:
// - getOrSet() deduplica chamadas concorrentes guardando a Promise em voo:
//   N requests simultâneos num cold start disparam UMA ida ao Firestore.
// - Valores null/undefined também são cacheados (cache negativo) — protege
//   contra bots sondando /checkout/:offerId com IDs inexistentes.
// - Cache por instância do Cloud Run (max 10). Invalidação só afeta a própria
//   instância; o TTL curto limita a janela de staleness nas demais.
// - LRU simples via ordem de inserção do Map + limite de entradas (512Mi/inst).

const MAX_ENTRIES = 500;

// Marcador interno para resultados nulos (cache negativo).
const NEGATIVE = Symbol('cache-negative');

type Entry = {
  value: unknown;
  expiresAt: number;
};

const store = new Map<string, Entry>();
// Promises em voo, por chave — nunca ficam no store (só valores resolvidos).
const inflight = new Map<string, Promise<unknown>>();

// Entrada válida (não expirada), com touch de LRU. Pode conter NEGATIVE.
function peek(key: string): Entry | undefined {
  const entry = store.get(key);
  if (!entry) return undefined;
  if (entry.expiresAt <= Date.now()) {
    store.delete(key);
    return undefined;
  }
  // LRU: re-insere para virar a entrada mais recente.
  store.delete(key);
  store.set(key, entry);
  return entry;
}

export function cacheGet<T>(key: string): T | undefined {
  const entry = peek(key);
  if (!entry || entry.value === NEGATIVE) return undefined;
  return entry.value as T;
}

export function cacheSet(key: string, value: unknown, ttlMs: number) {
  const now = Date.now();
  if (store.size >= MAX_ENTRIES) {
    for (const [k, e] of store) {
      if (e.expiresAt <= now) store.delete(k);
    }
    // Ainda cheio: descarta as mais antigas (início do Map).
    while (store.size >= MAX_ENTRIES) {
      const oldest = store.keys().next().value;
      if (oldest === undefined) break;
      store.delete(oldest);
    }
  }
  store.delete(key);
  store.set(key, { value, expiresAt: now + ttlMs });
}

/**
 * Retorna o valor cacheado ou executa `fn` e cacheia o resultado.
 * Erros de `fn` NÃO são cacheados; chamadas concorrentes com a mesma chave
 * compartilham a mesma Promise.
 */
export async function getOrSet<T>(key: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
  const entry = peek(key);
  if (entry) return (entry.value === NEGATIVE ? null : entry.value) as T;

  const pending = inflight.get(key);
  if (pending) return pending as Promise<T>;

  const promise = (async () => {
    try {
      const value = await fn();
      cacheSet(key, value === null || value === undefined ? NEGATIVE : value, ttlMs);
      return value;
    } finally {
      inflight.delete(key);
    }
  })();
  inflight.set(key, promise);
  return promise;
}

/** Remove todas as entradas cuja chave começa com o prefixo (e as em voo). */
export function invalidatePrefix(prefix: string) {
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) store.delete(key);
  }
  for (const key of inflight.keys()) {
    if (key.startsWith(prefix)) inflight.delete(key);
  }
}

/** Monta chave de cache com tenant/params na ordem dada. Use SEMPRE que a
 * resposta depender de companyId/projectId ou query params — chave sem tenant
 * vaza dados entre tenants. */
export function cacheKey(...parts: Array<string | number | undefined | null>): string {
  return parts.map((p) => (p === undefined || p === null || p === '' ? '-' : String(p))).join(':');
}
