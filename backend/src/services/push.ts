import webpush from 'web-push';
import crypto from 'crypto';
import { getDb } from '../config/firebase';

const VAPID_SUBJECT = process.env.VAPID_SUBJECT || 'mailto:suporte@example.invalid';

let configured = false;
let publicKeyCache: string | null = null;

// VAPID keys are generated once and persisted in Firestore (config/webpush) so we
// don't need to manage them as Cloud Run secrets. Private key never leaves the server.
async function ensureVapid(): Promise<string> {
  if (configured && publicKeyCache) return publicKeyCache;
  const db = getDb();
  const ref = db.collection('config').doc('webpush');
  const snap = await ref.get();
  let keys = (snap.exists ? snap.data() : null) as { publicKey?: string; privateKey?: string } | null;

  if (!keys?.publicKey || !keys?.privateKey) {
    const generated = webpush.generateVAPIDKeys();
    keys = { publicKey: generated.publicKey, privateKey: generated.privateKey };
    await ref.set({ ...keys, createdAt: new Date().toISOString() }, { merge: true });
  }

  webpush.setVapidDetails(VAPID_SUBJECT, keys.publicKey, keys.privateKey);
  publicKeyCache = keys.publicKey;
  configured = true;
  return publicKeyCache;
}

export async function getVapidPublicKey(): Promise<string> {
  return ensureVapid();
}

function subId(endpoint: string): string {
  return crypto.createHash('sha256').update(endpoint).digest('hex').slice(0, 40);
}

export interface PushSubscriptionJSON {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

export async function saveSubscription(
  companyId: string,
  sub: PushSubscriptionJSON,
  meta?: {
    userId?: string;
    userAgent?: string;
    role?: 'admin' | 'superadmin' | 'student';
    projectId?: string;
    customerId?: string;
  }
): Promise<string> {
  const db = getDb();
  const id = subId(sub.endpoint);
  await db.collection('companies').doc(companyId).collection('push_subscriptions').doc(id).set(
    {
      endpoint: sub.endpoint,
      keys: sub.keys,
      userId: meta?.userId || null,
      userAgent: meta?.userAgent || null,
      role: meta?.role || null,
      projectId: meta?.projectId || null,
      customerId: meta?.customerId || null,
      active: true,
      updatedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    },
    { merge: true }
  );
  return id;
}

export async function removeSubscription(companyId: string, endpoint: string): Promise<void> {
  const db = getDb();
  await db.collection('companies').doc(companyId).collection('push_subscriptions').doc(subId(endpoint)).delete();
}

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  image?: string;
  trackUrl?: string;
}

export type PushSendResult = { success: boolean; gone?: boolean; error?: string };

/** Envio unitário reutilizado pelas campanhas. Nunca expõe as chaves VAPID. */
export async function sendToSubscription(
  subscription: PushSubscriptionJSON,
  payload: PushPayload,
): Promise<PushSendResult> {
  try {
    await ensureVapid();
    // Campanhas e testes precisam chegar enquanto ainda são relevantes. A
    // urgência alta evita postergação excessiva pelo Apple Web Push quando o
    // iPhone está em economia de energia; TTL curto impede entrega tardia.
    const topic = payload.tag
      ? crypto.createHash('sha256').update(payload.tag).digest('base64url').slice(0, 32)
      : undefined;
    await webpush.sendNotification(
      subscription as webpush.PushSubscription,
      JSON.stringify(payload),
      { TTL: 15 * 60, urgency: 'high', ...(topic ? { topic } : {}) },
    );
    return { success: true };
  } catch (err: unknown) {
    const e = err as { statusCode?: number; body?: string; message?: string };
    return {
      success: false,
      gone: e.statusCode === 404 || e.statusCode === 410,
      error: e.body || e.message || `HTTP ${e.statusCode || 'desconhecido'}`,
    };
  }
}

// Sends a push to every registered admin device of a company. Stale (404/410)
// subscriptions are pruned. Never throws — push is best-effort.
export async function sendToCompany(companyId: string, payload: PushPayload): Promise<{ sent: number; removed: number }> {
  try {
    await ensureVapid();
    const db = getDb();
    const snap = await db.collection('companies').doc(companyId).collection('push_subscriptions').limit(500).get();
    if (snap.empty) return { sent: 0, removed: 0 };

    const data = JSON.stringify(payload);
    let sent = 0;
    let removed = 0;

    await Promise.all(
      snap.docs.map(async (doc) => {
        const s = doc.data() as PushSubscriptionJSON;
        const metadata = s as PushSubscriptionJSON & {
          active?: boolean;
          role?: 'admin' | 'superadmin' | 'student' | null;
          projectId?: string | null;
          customerId?: string | null;
        };
        // Allowlist administrativa: aluno e qualquer perfil desconhecido ficam
        // bloqueados. O fallback cobre somente assinaturas do endpoint antigo,
        // quando a rota aceitava exclusivamente admins e ainda não gravava role.
        const isLegacyAdmin = metadata.role == null && !metadata.projectId && !metadata.customerId;
        const isAdmin = metadata.role === 'admin' || metadata.role === 'superadmin' || isLegacyAdmin;
        if (metadata.active === false || !isAdmin) return;
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys } as webpush.PushSubscription, data);
          sent++;
        } catch (err: unknown) {
          const code = (err as { statusCode?: number })?.statusCode;
          if (code === 404 || code === 410) {
            await doc.ref.delete();
            removed++;
          } else {
            console.warn('Push send failed:', code, (err as { body?: string })?.body);
          }
        }
      })
    );

    return { sent, removed };
  } catch (e) {
    console.error('sendToCompany push error:', e);
    return { sent: 0, removed: 0 };
  }
}
