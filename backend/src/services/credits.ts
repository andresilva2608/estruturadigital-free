/**
 * Sistema GENÉRICO de créditos por aluno/produto.
 *
 * Saldo e histórico ficam em `customers/{customerId}/credits/{productId}` (+ subcoleção `ledger`),
 * exatamente o mesmo formato que o "a plataforma" usava — agora compartilhado por qualquer produto.
 *
 * Conceito: o aluno compra ofertas-pacote que concedem créditos (offer.creditsGranted) e os créditos
 * são consumidos ao usar recursos (ex.: IA) segundo uma fórmula configurada no produto.
 */
import { getDb } from '../config/firebase';

export class InsufficientCreditsError extends Error {
  balance: number;
  constructor(balance: number) {
    super('insufficient_credits');
    this.balance = balance;
    this.name = 'InsufficientCreditsError';
  }
}

export type LedgerType = 'search' | 'refund' | 'grant' | 'purchase' | 'usage';

function creditsRef(customerId: string, productId: string) {
  return getDb().collection('customers').doc(customerId).collection('credits').doc(productId);
}

/** Saldo atual de créditos do aluno naquele produto (0 se inexistente). */
export async function getCredits(customerId: string, productId: string): Promise<number> {
  const snap = await creditsRef(customerId, productId).get();
  return snap.exists ? (snap.data()!.balance ?? 0) : 0;
}

/**
 * Aplica `delta` ao saldo de forma atômica e registra no ledger.
 * Lança InsufficientCreditsError se um débito deixaria o saldo negativo.
 * Retorna o saldo após a operação.
 */
export async function changeCredits(
  customerId: string,
  productId: string,
  delta: number,
  type: LedgerType,
  meta: Record<string, unknown> = {}
): Promise<number> {
  const db = getDb();
  const ref = creditsRef(customerId, productId);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const balance = snap.exists ? (snap.data()!.balance ?? 0) : 0;
    if (delta < 0 && balance + delta < 0) {
      throw new InsufficientCreditsError(balance);
    }
    const balanceAfter = balance + delta;
    tx.set(ref, { balance: balanceAfter, productId, updatedAt: new Date() }, { merge: true });
    tx.set(ref.collection('ledger').doc(), { type, delta, balanceAfter, ...meta, createdAt: new Date() });
    return balanceAfter;
  });
}

/**
 * Resumo de consumo p/ exibir no painel do aluno:
 * saldo atual, total já concedido e total já consumido (somando o ledger).
 */
export async function getCreditsSummary(
  customerId: string,
  productId: string
): Promise<{ balance: number; totalGranted: number; totalUsed: number }> {
  const ref = creditsRef(customerId, productId);
  const [doc, ledgerSnap] = await Promise.all([
    ref.get(),
    ref.collection('ledger').get(),
  ]);
  let totalGranted = 0;
  let totalUsed = 0;
  ledgerSnap.docs.forEach((d) => {
    const delta = Number(d.data().delta || 0);
    if (delta > 0) totalGranted += delta;
    else totalUsed += -delta;
  });
  const balance = doc.exists ? (doc.data()!.balance ?? 0) : 0;
  return { balance, totalGranted, totalUsed };
}

/**
 * Hook de pagamento genérico: se a oferta comprada concede créditos
 * (campo `creditsGranted`), credita o aluno.
 * No-op se a oferta não conceder créditos. Retorna quantos créditos foram dados.
 */
export async function grantCreditsForPurchase(params: {
  customerId: string;
  companyId: string;
  projectId: string;
  productId: string;
  orderId: string;
}): Promise<number> {
  const db = getDb();
  const orderSnap = await db.collection('orders').doc(params.orderId).get();
  const offerId = orderSnap.data()?.offerId;
  if (!offerId) return 0;

  const offerSnap = await db
    .collection('companies').doc(params.companyId)
    .collection('projects').doc(params.projectId)
    .collection('products').doc(params.productId)
    .collection('offers').doc(offerId)
    .get();

  const data = offerSnap.data() || {};
  const credits = Number(data.creditsGranted ?? 0);
  if (credits <= 0) return 0;

  await changeCredits(params.customerId, params.productId, credits, 'purchase', {
    offerId,
    orderId: params.orderId,
  });
  return credits;
}

/**
 * Converte tokens de IA consumidos em créditos a debitar, segundo a fórmula do produto:
 * ceil(tokens / tokensPerCredit). Mínimo de 1 crédito por uso quando houve consumo.
 */
export function tokensToCredits(tokensUsed: number, tokensPerCredit: number): number {
  if (tokensUsed <= 0) return 0;
  const per = tokensPerCredit > 0 ? tokensPerCredit : 1000;
  return Math.max(1, Math.ceil(tokensUsed / per));
}

export interface ProductCreditsConfig {
  enabled?: boolean;
  tokensPerCredit?: number;
}

/**
 * Lê a config de créditos de um produto (settings.credits): se está habilitada e a fórmula (tokensPerCredit).
 */
export async function getProductCreditsConfig(
  companyId: string,
  projectId: string,
  productId: string
): Promise<{ enabled: boolean; tokensPerCredit: number }> {
  const doc = await getDb()
    .collection('companies').doc(companyId)
    .collection('projects').doc(projectId)
    .collection('products').doc(productId)
    .get();
  const cfg = (doc.data()?.settings?.credits || {}) as ProductCreditsConfig;
  return {
    enabled: !!cfg.enabled,
    tokensPerCredit: Number(cfg.tokensPerCredit) > 0 ? Number(cfg.tokensPerCredit) : 1000,
  };
}

/**
 * Garante saldo antes de uma ação de IA cobrada por crédito.
 * Se créditos estão habilitados no produto e o saldo é 0, lança InsufficientCreditsError.
 * Retorna a config (para o caller depois debitar com debitAiUsage) ou null se não há cobrança.
 */
export async function ensureCreditsForAi(params: {
  customerId: string;
  companyId: string;
  projectId: string;
  productId: string;
}): Promise<{ tokensPerCredit: number } | null> {
  const cfg = await getProductCreditsConfig(params.companyId, params.projectId, params.productId);
  if (!cfg.enabled) return null; // produto não cobra créditos -> sem bloqueio
  const balance = await getCredits(params.customerId, params.productId);
  if (balance <= 0) throw new InsufficientCreditsError(balance);
  return { tokensPerCredit: cfg.tokensPerCredit };
}

/**
 * Debita os créditos correspondentes ao consumo de tokens de uma ação de IA já executada.
 * No-op se a cobrança não estiver ativa (cfg null) ou não houve tokens. Nunca lança por saldo
 * (o saldo pode ficar negativo numa última chamada — preferimos não derrubar a resposta já gerada).
 */
export async function debitAiUsage(params: {
  customerId: string;
  productId: string;
  tokensUsed: number;
  tokensPerCredit: number;
  meta?: Record<string, unknown>;
}): Promise<number> {
  const credits = tokensToCredits(params.tokensUsed, params.tokensPerCredit);
  if (credits <= 0) return 0;
  const db = getDb();
  const ref = creditsRef(params.customerId, params.productId);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const balance = snap.exists ? (snap.data()!.balance ?? 0) : 0;
    const balanceAfter = balance - credits;
    tx.set(ref, { balance: balanceAfter, productId: params.productId, updatedAt: new Date() }, { merge: true });
    tx.set(ref.collection('ledger').doc(), {
      type: 'usage', delta: -credits, balanceAfter,
      tokensUsed: params.tokensUsed, ...(params.meta || {}), createdAt: new Date(),
    });
    return balanceAfter;
  });
}
