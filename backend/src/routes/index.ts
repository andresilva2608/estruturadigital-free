import { Router, Request, Response } from 'express';
import { getDb } from '../config/firebase';
import { publicDomainRateLimitMiddleware } from '../middleware/rateLimit';

// Returns only the fields the frontend React needs — no secrets, tokens or integrations
function sanitizePublicProject(project: any, projectId: string, companyId: string, type?: string) {
  const s = project.settings || {};
  return {
    ...(type ? { type } : {}),
    projectId,
    companyId,
    slug: project.slug,
    name: project.name,
    theme: {
      primaryColor: project.theme?.primaryColor,
      secondaryColor: project.theme?.secondaryColor,
      primaryGradient: project.theme?.primaryGradient,
      secondaryGradient: project.theme?.secondaryGradient,
      logo: project.theme?.logo,
      logoDark: project.theme?.logoDark,
      favicon: project.theme?.favicon,
      appIcon: project.theme?.appIcon,
      fontFamily: project.theme?.fontFamily,
      banner: project.theme?.banner,
    },
    branding: {
      name: project.branding?.name,
      tagline: project.branding?.tagline,
      description: project.branding?.description,
    },
    settings: {
      vitrineStyle: s.vitrineStyle,
      cardSize: s.cardSize,
      loginLayout: s.loginLayout,
      loginBgUrl: s.loginBgUrl,
      loginWelcomeText: s.loginWelcomeText,
      colors: s.colors,
      support: s.support ? { whatsapp: s.support.whatsapp, email: s.support.email } : undefined,
      loginSupport: s.loginSupport
        ? { whatsapp: s.loginSupport.whatsapp, whatsappMessage: s.loginSupport.whatsappMessage }
        : undefined,
      // Pixel IDs are public identifiers (not secrets)
      fbPixelId: s.fbPixelId,
      gaId: s.gaId,
      gtmId: s.gtmId,
      tiktokPixelId: s.tiktokPixelId,
      kwaiPixelId: s.kwaiPixelId,
      clarityId: s.clarityId,
      // Excluded: fbAccessToken, webhooks, n8nFlows, agents, invoiceWebhook, *Token/*Secret/*Key
    },
  };
}
import authRoutes from './v1/auth/index';
import companiesRoutes from './v1/companies/index';
import projectsRoutes from './v1/projects/index';
import productsRoutes from './v1/products/index';
import offersRoutes from './v1/offers/index';
import customersRoutes from './v1/customers/index';
import lessonsRoutes from './v1/lessons/index';
import progressRoutes from './v1/progress/index';
import certificatesRoutes from './v1/certificates/index';
import commentsRoutes from './v1/comments/index';
import ticketsRoutes from './v1/tickets/index';
import reviewsRoutes from './v1/reviews/index';
import webhooksRoutes from './v1/webhooks/index';
import trackingRoutes from './v1/tracking/index';
import analyticsRoutes from './v1/analytics/index';
import domainsRoutes from './v1/domains/index';
import studentRoutes from './v1/student/index';
import uploadsRoutes from './v1/uploads/index';
import pushRoutes from './v1/push/index';
import workersRoutes from './v1/workers/index';
import paymentsRoutes from './v1/payments/index';
import settingsRoutes from './v1/settings/index';
import skyadsRoutes from './v1/skyads/index';
import leadsRoutes from './v1/leads/index';
import pwaRoutes from './v1/pwa/index';

const router = Router();

// Public: resolve project by custom domain (no auth required)
router.get('/public/project-by-domain', publicDomainRateLimitMiddleware, async (req: Request, res: Response) => {
  try {
    const domain = req.query.domain as string;
    if (!domain) return res.status(400).json({ error: 'domain required' });

    const db = getDb();
    const [appSnap, paySnap] = await Promise.all([
      db.collectionGroup('projects').where('appDomain', '==', domain).limit(1).get(),
      db.collectionGroup('projects').where('payDomain', '==', domain).limit(1).get(),
    ]);

    const snap = !appSnap.empty ? appSnap : !paySnap.empty ? paySnap : null;
    if (!snap) return res.status(404).json({ error: 'Domain not found' });

    const type = !appSnap.empty ? 'app' : 'pay';
    const doc = snap.docs[0];
    const companyId = doc.ref.parent.parent!.id;

    res.set('Cache-Control', 'public, max-age=300');
    return res.json(sanitizePublicProject(doc.data(), doc.id, companyId, type));
  } catch (error) {
    console.error('Project by domain error:', error);
    res.status(500).json({ error: 'Failed to resolve domain' });
  }
});

// Public pixel IDs only (never CAPI token) — used by tracking.js on the sales page
router.get('/public/tracking-config', publicDomainRateLimitMiddleware, async (req: Request, res: Response) => {
  try {
    const projectId = String(req.query.projectId || '').trim();
    const companyIdParam = String(req.query.companyId || '').trim();
    const host = String(req.query.host || '').trim().toLowerCase().replace(/^www\./, '');
    const db = getDb();
    let doc: FirebaseFirestore.QueryDocumentSnapshot | FirebaseFirestore.DocumentSnapshot | null = null;
    let companyId = '';

    if (projectId && companyIdParam) {
      const p = await db.collection('companies').doc(companyIdParam).collection('projects').doc(projectId).get();
      if (p.exists) {
        doc = p;
        companyId = companyIdParam;
      }
    }

    if (!doc && host) {
      const variants = [host, `www.${host}`];
      for (const h of variants) {
        const [d, a, p] = await Promise.all([
          db.collectionGroup('projects').where('domain', '==', h).limit(1).get(),
          db.collectionGroup('projects').where('appDomain', '==', h).limit(1).get(),
          db.collectionGroup('projects').where('payDomain', '==', h).limit(1).get(),
        ]);
        const snap = !d.empty ? d : !a.empty ? a : !p.empty ? p : null;
        if (snap) {
          doc = snap.docs[0];
          companyId = doc.ref.parent.parent!.id;
          break;
        }
      }
    }

    if (!doc || !doc.exists) return res.status(404).json({ error: 'Project not found' });
    const data = doc.data() || {};
    const s = data.settings || {};
    res.set('Cache-Control', 'public, max-age=300');
    res.json({
      projectId: doc.id,
      companyId,
      payDomain: data.payDomain || null,
      appDomain: data.appDomain || null,
      domain: data.domain || null,
      pixels: {
        fbPixelId: s.fbPixelId || '',
        enableLdu: !!s.enableLdu,
        gaId: s.gaId || '',
        gtmId: s.gtmId || '',
        tiktokPixelId: s.tiktokPixelId || '',
        kwaiPixelId: s.kwaiPixelId || '',
        clarityId: s.clarityId || '',
      },
      events: s.trackingEvents || {},
    });
  } catch (error) {
    console.error('tracking-config error:', error);
    res.status(500).json({ error: 'Failed to load tracking config' });
  }
});

// Public: resolve project by slug (no auth required)
router.get('/public/project-by-slug/:slug', publicDomainRateLimitMiddleware, async (req: Request, res: Response) => {
  try {
    const { slug } = req.params;
    const db = getDb();

    const snap = await db.collectionGroup('projects').where('slug', '==', slug).limit(1).get();
    if (snap.empty) return res.status(404).json({ error: 'Project not found' });

    const doc = snap.docs[0];
    const companyId = doc.ref.parent.parent!.id;

    res.set('Cache-Control', 'public, max-age=300');
    return res.json(sanitizePublicProject(doc.data(), doc.id, companyId));
  } catch (error) {
    console.error('Project by slug error:', error);
    res.status(500).json({ error: 'Failed to resolve project' });
  }
});

// Auth (public)
router.use('/auth', authRoutes);

// Payments (public checkout + admin management)
router.use('/payments', paymentsRoutes);

router.use('/companies', companiesRoutes);

// Admin routes
router.use('/projects', projectsRoutes);
router.use('/products', productsRoutes);
router.use('/offers', offersRoutes);
router.use('/customers', customersRoutes);
router.use('/lessons', lessonsRoutes);
router.use('/comments', commentsRoutes);
router.use('/tickets', ticketsRoutes);
router.use('/reviews', reviewsRoutes);
router.use('/webhooks', webhooksRoutes);
// Estrutura Digital Ads bot-facing API (Bearer AGENT_API_KEY). MUST sit before `/agents`
// so it is not swallowed by the chat-agent router.
router.use('/tracking', trackingRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/domains', domainsRoutes);

// Estrutura Digital Ads (feature-gated)
router.use('/skyads', skyadsRoutes);

// Estrutura Digital Ads — Email Marketing (campanhas; pixel/clique/unsubscribe/cron são públicos)

// Estrutura Digital Ads — campanhas push para alunos (tracking/cron públicos e administração protegida)

// Student routes
router.use('/student', studentRoutes);



// Progress (shared)
router.use('/progress', progressRoutes);
router.use('/certificates', certificatesRoutes);

// File uploads
router.use('/uploads', uploadsRoutes);

// Web push notifications (assinaturas de admin e aluno; envio de teste só para admin)
router.use('/push', pushRoutes);

// Settings (email, templates, WhatsApp config)
router.use('/settings', settingsRoutes);

// Pub/Sub worker endpoints (called by Cloud Pub/Sub push subscriptions)
router.use('/workers', workersRoutes);

router.use('/leads', leadsRoutes);

// PWA manifest (public, no auth)
router.use('/pwa', pwaRoutes);

export default router;
