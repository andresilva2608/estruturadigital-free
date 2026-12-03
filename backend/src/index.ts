import express from 'express';
import paymentsRoutes from './routes/v1/payments';
import leadsRoutes from './routes/v1/leads';
import skyadsRoutes from './routes/v1/skyads';

// Dynamic CORS: cache of custom domains allowed (refreshed every 5 min)
const domainCache = new Map<string, { allowed: boolean; expiresAt: number }>();
const DOMAIN_CACHE_TTL = 5 * 60 * 1000;

async function isCustomDomainAllowed(hostname: string): Promise<boolean> {
  const cached = domainCache.get(hostname);
  if (cached && cached.expiresAt > Date.now()) return cached.allowed;

  try {
    const { getDb } = await import('./config/firebase');
    const db = getDb();
    const hosts = Array.from(new Set([hostname, hostname.replace(/^www\./, ''), hostname.startsWith('www.') ? hostname : `www.${hostname}`]));
    const queries = hosts.flatMap((h) => [
      db.collectionGroup('projects').where('appDomain', '==', h).limit(1).get(),
      db.collectionGroup('projects').where('payDomain', '==', h).limit(1).get(),
      db.collectionGroup('projects').where('domain', '==', h).limit(1).get(),
    ]);
    const snaps = await Promise.all(queries);
    const allowed = snaps.some((s) => !s.empty);
    domainCache.set(hostname, { allowed, expiresAt: Date.now() + DOMAIN_CACHE_TTL });
    return allowed;
  } catch (err) {
    console.error('[CORS] Firestore unavailable for domain check, denying origin:', err);
    return false; // fail closed — deny when Firestore is unavailable
  }
}

const app = express();

// Cloud Run/Firebase Hosting ficam na frente do Express. Sem isso, req.ip vira o
// IP do proxy (igual p/ todos) e os rate limiters por-IP tratam todos os alunos
// como um só cliente — travando login/reset globalmente. `1` confia em 1 hop
// (o front do Cloud Run), que injeta o IP real do cliente no X-Forwarded-For.
app.set('trust proxy', 1);

const jsonMiddleware = express.json({ limit: '100kb' });
// Uploads enviam o arquivo em base64 dentro do JSON (/uploads/direct), então
// precisam de um limite bem maior. Base64 infla ~33%, então 25mb cobre capas/PDFs.
const uploadJsonMiddleware = express.json({ limit: '25mb' });
// Campanhas de e-mail: uma sequência com vários e-mails em HTML passa fácil de
// 100kb no PUT — 2mb cobre 20 mensagens generosas sem abrir a porta dos 25mb.
const campaignJsonMiddleware = express.json({ limit: '2mb' });
const urlencodedMiddleware = express.urlencoded({ extended: true });

app.use((req, res, next) => {
  if (req.path.startsWith('/api/v1/webhooks/stripe')) {
    return next();
  }
  if (req.path.startsWith('/api/v1/uploads')) {
    return uploadJsonMiddleware(req, res, next);
  }
  if (/^\/api\/v1\/(?:agents\/)?skyads\/social\/media$/.test(req.path)) return uploadJsonMiddleware(req, res, next);
  if (/^\/api\/v1\/(?:agents\/)?skyads\/(?:social|funnels)(?:\/|$)/.test(req.path)) return campaignJsonMiddleware(req, res, next);
  if (req.path.startsWith('/api/v1/email-campaigns')) {
    return campaignJsonMiddleware(req, res, next);
  }
  return jsonMiddleware(req, res, next);
});

app.use((req, res, next) => {
  if (req.path.startsWith('/api/v1/webhooks/stripe')) {
    return next();
  }
  return urlencodedMiddleware(req, res, next);
});

// Health check — available immediately, no dependencies
app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || '1.0.0',
  });
});

// Link curto de acesso (ex.: campanha de onboarding por WhatsApp). O JWT do
// magic link deixa a URL com ~500 chars e o WhatsApp corta a linkificação no
// primeiro "." do token — então mandamos /m/{code} e redirecionamos aqui.
// Servido no domínio do app via rewrite "/m/**" → Cloud Run no firebase.json.
app.get('/m/:code', async (req, res) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
  const originFrom = (url?: string) => {
    try {
      if (url) return new URL(url).origin;
    } catch { /* ignore */ }
    const env = (process.env.FRONTEND_URL || '').replace(/\/$/, '');
    if (env) return env;
    const host = String(req.get('x-forwarded-host') || req.get('host') || 'localhost').split(',')[0].trim();
    return `https://${host}`;
  };
  try {
    const code = String(req.params.code || '');
    if (!/^[A-Za-z0-9_-]{6,32}$/.test(code)) {
      return res.redirect(302, `${originFrom()}/student/login?magic=invalid`);
    }
    const { getDb } = await import('./config/firebase');
    const snap = await getDb().collection('magic_short_links').doc(code).get();
    const data = snap.data();
    const origin = originFrom(data?.url);
    // Link de aluno NÃO expira: ignora expiresAt. Autentica pelo código curto
    // (sem JWT na URL — o "." do token quebrava a abertura no WebView).
    if (!snap.exists || (!data?.customerId && !data?.url)) {
      return res.redirect(302, `${origin}/student/login?magic=invalid`);
    }
    const { isSafeStudentRedirect } = await import('./utils/short-links');
    const q = new URLSearchParams({ token: code });
    if (isSafeStudentRedirect(data?.redirect)) q.set('redirect', data.redirect);
    return res.redirect(302, `${origin}/auth/callback?${q.toString()}`);
  } catch (err) {
    console.error('[short-link] erro:', err);
    return res.status(500).send('Erro ao abrir o link. Tente novamente.');
  }
});

// SSR-lite de Open Graph para links compartilhados. A SPA só tem meta tags
// estáticas e crawlers (WhatsApp/Facebook) não rodam JS, então todo link mostrava
// a mesma imagem genérica. Aqui devolvemos o index.html com og:* reescrito pela
// imagem do projeto. Servido via rewrite "/student/lesson/**" e "/p/**" → Cloud Run.
app.get(['/p/:slug', '/p/:slug/:page'], async (req, res) => {
  const { projectPageOgHandler } = await import('./utils/og-render');
  return projectPageOgHandler(req, res);
});
app.get('/checkout/:offerId', async (req, res) => {
  const { checkoutOgHandler } = await import('./utils/og-render');
  return checkoutOgHandler(req, res);
});
app.get('/student/lesson/:id', async (req, res) => {
  const { lessonOgHandler } = await import('./utils/og-render');
  return lessonOgHandler(req, res);
});

// Bootstrap: load middleware & routes ON DEMAND (called by start.js)
export async function bootstrap() {
  const required = ['GOOGLE_PROJECT_ID', 'JWT_SECRET', 'PAYMENTS_ENCRYPTION_KEY', 'META_TOKEN_ENCRYPTION_KEY'];
  const missing = required.filter(name => !process.env[name]);
  if (missing.length) throw new Error(`Configuração obrigatória ausente: ${missing.join(', ')}`);
  for (const name of ['JWT_SECRET', 'PAYMENTS_ENCRYPTION_KEY', 'META_TOKEN_ENCRYPTION_KEY']) {
    if (!/^[a-f0-9]{64}$/i.test(process.env[name] || '')) throw new Error(`${name} deve ter 64 caracteres hexadecimais.`);
  }
  try {
    const helmet = (await import('helmet')).default;
    app.use(helmet());
    console.log('✅ helmet loaded');
  } catch (e: any) {
    console.error('❌ helmet failed to load — security headers unavailable:', e.message);
    if (process.env.NODE_ENV === 'production') {
      throw new Error(`Critical: helmet failed to load in production: ${e.message}`);
    }
  }

  try {
    const cors = (await import('cors')).default;
    const staticOrigins = process.env.ALLOWED_ORIGINS?.split(',').map(o => o.trim()) || ['http://localhost:5173', 'http://127.0.0.1:5173'];
    app.use(cors({
      origin: async (origin, callback) => {
        if (!origin) return callback(null, true); // server-to-server or same-origin
        if (staticOrigins.includes(origin)) return callback(null, true);
        try {
          const hostname = new URL(origin).hostname;
          const allowed = await isCustomDomainAllowed(hostname);
          callback(null, allowed);
        } catch {
          callback(null, false);
        }
      },
      credentials: true,
    }));
    console.log('✅ cors loaded (dynamic custom domains)');
  } catch (e: any) {
    console.error('⚠️ cors failed:', e.message);
  }

  try {
    const { loggerMiddleware } = await import('./middleware/logger');
    app.use(loggerMiddleware);
    console.log('✅ logger loaded');
  } catch (e: any) {
    console.error('⚠️ logger failed:', e.message);
  }

  try {
    const { rateLimitMiddleware } = await import('./middleware/rateLimit');
    app.use(rateLimitMiddleware);
    console.log('✅ rateLimit loaded');
  } catch (e: any) {
    console.error('⚠️ rateLimit failed:', e.message);
  }

  // API routes
  app.use('/api/v1', async (req, res, next) => {
    try {
      const mod = await import('./routes/index');
      mod.default(req, res, next);
    } catch (err) {
      console.error('Route loading error:', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // 404 handler
  app.use((_req: express.Request, res: express.Response) => {
    res.status(404).json({ error: 'Not found' });
  });

  // Error handler
  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('Error:', err.message);
    res.status(500).json({ error: 'Internal server error' });
  });

  console.log('✅ All middleware and routes bootstrapped');
}

export default app;
