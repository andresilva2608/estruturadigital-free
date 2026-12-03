/**
 * Links curtos de acesso (magic link). O JWT deixa a URL com ~500 chars e o
 * WhatsApp corta a linkificação no primeiro "." do token (link chega quebrado);
 * em email também fica mais amigável. Guardamos a URL completa em
 * `magic_short_links/{code}` e entregamos `${baseUrl}/m/{code}`, resolvido por
 * GET /m/:code (src/index.ts) via rewrite "/m/**" → Cloud Run no firebase.json.
 */
import crypto from 'crypto';
import { getDb } from '../config/firebase';

/** Path interno do aluno p/ o magic link cair na tela certa (sem open-redirect). */
export function isSafeStudentRedirect(path: unknown): path is string {
  return typeof path === 'string'
    && path.length > 0
    && path.length <= 200
    && /^\/student(\/[A-Za-z0-9_-]+)*\/?$/.test(path);
}

export async function createShortAccessLink(params: {
  /** URL completa de destino (ex.: `${base}/auth/callback?token=...&tenant=...`). */
  url: string;
  /** Domínio que origina o link curto — o mesmo do app (servido pelo Hosting). */
  baseUrl: string;
  customerId?: string;
  companyId?: string;
  projectId?: string;
  /** De onde veio o link (admin_magic_link, purchase_welcome, password_reset...). */
  source?: string;
  /** Path interno `/student/...` honrado depois do login (ex.: `/student`). */
  redirect?: string;
}): Promise<string> {
  const code = crypto.randomBytes(8).toString('base64url'); // 11 chars URL-safe
  const doc: Record<string, unknown> = {
    url: params.url,
    customerId: params.customerId || null,
    companyId: params.companyId || null,
    projectId: params.projectId || null,
    source: params.source || null,
    createdAt: new Date().toISOString(),
  };
  if (isSafeStudentRedirect(params.redirect)) doc.redirect = params.redirect;
  const write = () => getDb().collection('magic_short_links').doc(code).set(doc);
  try {
    await write();
  } catch (err) {
    try {
      await write();
    } catch (err2) {
      console.warn('[short-links] falha ao criar link curto, usando URL completa:', err2);
      return params.url;
    }
  }
  return `${params.baseUrl.replace(/\/$/, '')}/m/${code}`;
}
