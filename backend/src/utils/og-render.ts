/**
 * SSR-lite de Open Graph para links compartilhados (WhatsApp/Facebook/Twitter).
 *
 * O app é uma SPA: crawlers de redes sociais NÃO executam JS, então só leem as
 * meta tags estáticas do index.html — por isso todo link mostrava a mesma imagem
 * genérica. Aqui interceptamos as rotas de share (aula, checkout e página do projeto),
 * resolvemos o tenant pelo domínio e devolvemos o MESMO index.html porém com as
 * meta tags og:* reescritas com a imagem do projeto (appIcon → logo) e o título/
 * descrição da página. Humanos recebem a SPA normal; crawlers veem o preview certo.
 *
 * Servido via rewrite no firebase.json: "/student/lesson/**" e "/p/**" → Cloud Run.
 */
import type { Request, Response } from 'express';
import { getDb } from '../config/firebase';

const DEFAULT_OG_IMAGE = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/estrutura-icon-512.png`;

// Host canônico p/ buscar o index.html. O dist é IDÊNTICO em todos os domínios do
// Hosting (mesmo bundle), e o Firebase nem sempre repassa o domínio do cliente ao
// Cloud Run — então não dependemos do host da requisição p/ pegar o shell.
const FRONTEND_ORIGIN = new URL(process.env.FRONTEND_URL || 'http://localhost:5173').origin;

// index.html canônico (com os hashes de assets corretos), buscado do Hosting e
// cacheado. Muda só a cada deploy do frontend, então 5 min é seguro.
const htmlCache = new Map<string, { html: string; expiresAt: number }>();
// Última cópia boa por host — usada se um fetch novo falhar (evita degradar em
// blips de rede). Nunca expira; sobrescrita a cada fetch bem-sucedido.
const lastGoodHtml = new Map<string, string>();
const HTML_TTL = 5 * 60 * 1000;

// Projeto resolvido por domínio, cacheado por host.
const projectCache = new Map<string, { project: any | null; expiresAt: number }>();
const PROJECT_TTL = 5 * 60 * 1000;

/**
 * "Host" da requisição. ATENÇÃO: o Firebase Hosting NÃO repassa o domínio do
 * tenant ao reescrever p/ Cloud Run — `x-forwarded-host` vem como `localhost`
 * (domínio canônico) e `host` é o próprio Cloud Run. Por isso a resolução de
 * tenant/projeto é feita pelo IDENTIFICADOR DO PATH (slug/IDs), nunca por domínio.
 * Este valor serve só p/ montar a `og:url` de fallback.
 */
function resolveHost(req: Request): string {
  const xfh = req.headers['x-forwarded-host'];
  const raw = (Array.isArray(xfh) ? xfh[0] : xfh) || req.headers.host || '';
  return String(raw).split(',')[0].trim().split(':')[0].toLowerCase();
}

async function getBaseHtml(): Promise<string> {
  const host = FRONTEND_ORIGIN;
  const cached = htmlCache.get(host);
  if (cached && cached.expiresAt > Date.now()) return cached.html;
  try {
    // `/index.html` é arquivo estático no Hosting (não cai no rewrite p/ Cloud Run),
    // então isto não causa loop.
    const resp = await fetch(`${FRONTEND_ORIGIN}/index.html`, {
      headers: { 'User-Agent': 'estruturadigital-free-og-renderer' },
    });
    if (!resp.ok) throw new Error(`index.html ${resp.status}`);
    const html = await resp.text();
    htmlCache.set(host, { html, expiresAt: Date.now() + HTML_TTL });
    lastGoodHtml.set(host, html);
    return html;
  } catch (err) {
    const stale = lastGoodHtml.get(host);
    if (stale) {
      console.warn('[og] fetch de index.html falhou, usando última cópia boa:', err);
      return stale;
    }
    throw err;
  }
}

/**
 * Fallback sem loop quando nunca houve cópia boa do index.html: HTML minimal só
 * com as meta tags (o crawler já fica feliz) e refresh p/ a home `/` — que é
 * servida estaticamente pelo Hosting, então não reentra no rewrite do Cloud Run.
 */
function minimalHtml(meta: { title: string; description: string; image: string; url: string }): string {
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8" />
<title>${escapeText(meta.title)}</title>
<meta name="description" content="${escapeAttr(meta.description)}" />
<meta property="og:title" content="${escapeAttr(meta.title)}" />
<meta property="og:description" content="${escapeAttr(meta.description)}" />
<meta property="og:type" content="website" />
<meta property="og:image" content="${escapeAttr(meta.image)}" />
<meta property="og:url" content="${escapeAttr(meta.url)}" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:image" content="${escapeAttr(meta.image)}" />
<meta http-equiv="refresh" content="0; url=/" />
</head><body></body></html>`;
}

async function resolveProjectById(companyId: string, projectId: string): Promise<any | null> {
  const key = `id:${companyId}/${projectId}`;
  const cached = projectCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.project;
  let project: any | null = null;
  try {
    const doc = await getDb()
      .collection('companies').doc(companyId)
      .collection('projects').doc(projectId)
      .get();
    if (doc.exists) project = doc.data();
  } catch (err) {
    console.warn('[og] falha ao resolver projeto por id:', err);
  }
  projectCache.set(key, { project, expiresAt: Date.now() + PROJECT_TTL });
  return project;
}

async function resolveProjectBySlug(slug: string): Promise<any | null> {
  const key = `slug:${slug}`;
  const cached = projectCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.project;
  let project: any | null = null;
  try {
    const snap = await getDb()
      .collectionGroup('projects')
      .where('slug', '==', slug)
      .limit(1)
      .get();
    if (!snap.empty) project = snap.docs[0].data();
  } catch (err) {
    console.warn('[og] falha ao resolver projeto por slug:', err);
  }
  projectCache.set(key, { project, expiresAt: Date.now() + PROJECT_TTL });
  return project;
}

function projectImage(project: any | null, host: string): string {
  const raw: string | undefined = project?.theme?.appIcon || project?.theme?.logo;
  if (!raw) return DEFAULT_OG_IMAGE;
  if (/^https?:\/\//i.test(raw)) return raw;
  return `https://${host}${raw.startsWith('/') ? '' : '/'}${raw}`;
}

function escapeAttr(s: string): string {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeText(s: string): string {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Reescreve as meta tags conhecidas no <head> do index.html. */
function injectMeta(
  html: string,
  meta: { title: string; description: string; image: string; url: string },
): string {
  const setMetaProp = (h: string, prop: string, value: string) => {
    const re = new RegExp(`(<meta\\s+property="${prop}"\\s+content=")[^"]*(")`, 'i');
    return re.test(h)
      ? h.replace(re, `$1${escapeAttr(value)}$2`)
      : h.replace(/<\/head>/i, `    <meta property="${prop}" content="${escapeAttr(value)}" />\n  </head>`);
  };
  const setMetaName = (h: string, name: string, value: string) => {
    const re = new RegExp(`(<meta\\s+name="${name}"\\s+content=")[^"]*(")`, 'i');
    return re.test(h)
      ? h.replace(re, `$1${escapeAttr(value)}$2`)
      : h.replace(/<\/head>/i, `    <meta name="${name}" content="${escapeAttr(value)}" />\n  </head>`);
  };

  let out = html;
  out = out.replace(/<title>[^<]*<\/title>/i, `<title>${escapeText(meta.title)}</title>`);
  out = setMetaName(out, 'description', meta.description);
  out = setMetaProp(out, 'og:title', meta.title);
  out = setMetaProp(out, 'og:description', meta.description);
  out = setMetaProp(out, 'og:image', meta.image);
  out = setMetaProp(out, 'og:url', meta.url);
  out = setMetaName(out, 'twitter:image', meta.image);
  out = setMetaName(out, 'twitter:title', meta.title);
  out = setMetaName(out, 'twitter:description', meta.description);
  return out;
}

type OgMeta = { title: string; description: string; image: string; url?: string };

async function send(
  req: Request,
  res: Response,
  build: (host: string) => Promise<OgMeta>,
) {
  const host = resolveHost(req);
  const fallbackUrl = `https://${host}${req.path}`;

  // Computa as meta tags (com fallback Estrutura Digital Free, nunca Lovable).
  let meta: Required<OgMeta>;
  try {
    const m = await build(host);
    meta = { ...m, url: m.url || fallbackUrl };
  } catch (err) {
    console.warn('[og] enriquecimento falhou, usando default:', err);
    meta = {
      title: 'Estrutura Digital Free',
      description: 'Sua área de membros profissional em minutos.',
      image: DEFAULT_OG_IMAGE,
      url: fallbackUrl,
    };
  }

  res.set('Content-Type', 'text/html; charset=utf-8');
  res.set('Cache-Control', 'public, max-age=300');
  try {
    const html = injectMeta(await getBaseHtml(), meta);
    return res.send(html);
  } catch (err) {
    // Sem shell e sem cópia boa: serve HTML minimal (crawler ok; humano cai na home).
    console.warn('[og] shell indisponível, servindo HTML minimal:', err);
    return res.send(minimalHtml(meta));
  }
}

/** URL pública preferindo o domínio do projeto (appDomain) sobre o host da req. */
function publicUrl(project: any | null, host: string, originalUrl: string): string {
  const base = project?.appDomain || host;
  return `https://${base}${originalUrl}`;
}

const lessonCache = new Map<string, { data: { project: any | null; title: string; description: string } | null; expiresAt: number }>();

async function resolveLessonMeta(lessonId: string): Promise<{ project: any | null; title: string; description: string } | null> {
  const cached = lessonCache.get(lessonId);
  if (cached && cached.expiresAt > Date.now()) return cached.data;
  let data: { project: any | null; title: string; description: string } | null = null;
  try {
    const db = getDb();
    // Fast path indexado pelo campo `id` (não varre todas as aulas).
    let lessonDoc: FirebaseFirestore.QueryDocumentSnapshot | undefined;
    const snap = await db.collectionGroup('lessons').where('id', '==', lessonId).limit(1).get();
    lessonDoc = snap.docs[0];
    // Fallback (aulas antigas, anteriores ao backfill do campo `id`): a URL usa o
    // DOC ID. collectionGroup+documentId não aceita id puro, então varremos uma vez
    // (resultado fica cacheado por PROJECT_TTL). Mesmo comportamento de student/lessons/:id.
    if (!lessonDoc) {
      const all = await db.collectionGroup('lessons').get();
      lessonDoc = all.docs.find((d) => d.id === lessonId);
    }
    if (lessonDoc) {
      const lesson = lessonDoc.data();
      const parts = lessonDoc.ref.path.split('/');
      const pi = parts.indexOf('projects');
      let project: any | null = null;
      if (pi >= 0) {
        const projDoc = await db.doc(parts.slice(0, pi + 2).join('/')).get();
        if (projDoc.exists) project = projDoc.data();
      }
      data = {
        project,
        title: lesson?.title || lesson?.name || project?.name || 'Estrutura Digital Free',
        description: lesson?.description || project?.branding?.description || 'Acesse o conteúdo na plataforma.',
      };
    }
  } catch (err) {
    console.warn('[og] falha ao resolver aula por id:', err);
  }
  lessonCache.set(lessonId, { data, expiresAt: Date.now() + PROJECT_TTL });
  return data;
}

/** GET /student/lesson/:id — preview de uma aula (imagem = logo do projeto dono). */
export async function lessonOgHandler(req: Request, res: Response) {
  return send(req, res, async (host) => {
    const lessonId = String(req.params.id || '');
    const meta = lessonId ? await resolveLessonMeta(lessonId) : null;
    const project = meta?.project || null;
    return {
      title: meta?.title || 'Estrutura Digital Free',
      description: meta?.description || 'Sua área de membros profissional em minutos.',
      image: projectImage(project, host),
      url: publicUrl(project, host, req.originalUrl),
    };
  });
}

/** Páginas de status do checkout (não são ofertas) — não enriquecemos. */
const CHECKOUT_NON_OFFER = new Set(['success', 'pending', 'failure']);

/** GET /checkout/:offerId — preview do link de venda (resolvido pela oferta→produto→projeto). */
export async function checkoutOgHandler(req: Request, res: Response) {
  return send(req, res, async (host) => {
    const offerId = String(req.params.offerId || '');
    const checkout = {
      title: 'Checkout | Estrutura Digital Free',
      description: 'Página de pagamento.',
      image: DEFAULT_OG_IMAGE,
    };
    if (!offerId || CHECKOUT_NON_OFFER.has(offerId)) return checkout;

    const { findOffer } = await import('../routes/v1/payments');
    const result = await findOffer(getDb(), offerId);
    if (!result) return {
      ...checkout,
      title: 'Checkout não encontrado | Estrutura Digital Free',
      description: 'Este link de pagamento está indisponível.',
    };

    const { product, project, offer } = result;
    const checkoutHost = project?.payDomain || host;
    return {
      title: product?.name || offer?.name || checkout.title,
      description: product?.description || offer?.description || project?.branding?.description || checkout.description,
      image: product?.thumbnail || projectImage(project, checkoutHost),
      url: `https://${checkoutHost}${req.path}`,
    };
  });
}

/** GET /p/:slug[/:page] — página pública do projeto (resolvido pelo slug). */
export async function projectPageOgHandler(req: Request, res: Response) {
  return send(req, res, async (host) => {
    const slug = String(req.params.slug || '');
    const project = slug ? await resolveProjectBySlug(slug) : null;
    const image = projectImage(project, host);
    const name: string = project?.name || project?.branding?.name || 'Estrutura Digital Free';
    const description: string =
      project?.branding?.description ||
      project?.branding?.tagline ||
      'Sua área de membros profissional em minutos.';
    return { title: name, description, image, url: publicUrl(project, host, req.originalUrl) };
  });
}
