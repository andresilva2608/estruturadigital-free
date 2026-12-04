import { readRateLimitMiddleware } from '../../../middleware/rateLimit';
import { browserReceiptInput, recordCheckoutBrowserReceipt } from '../../../services/checkout-meta-browser-receipt';
import { randomUUID } from 'node:crypto';
import { isIP } from 'node:net';
import { getOrSet, cacheKey } from '../../../utils/ttl-cache';
import { decryptSecret } from '../../../utils/encryption';
import { metaSourceUrl, projectMetaSource, sendMetaCAPI } from '../../../services/meta-capi';
import { Router, Request, Response } from 'express';
import { authMiddleware, optionalAuth } from '../../../middleware/auth';
import { tenantMiddleware, validateTenantAccess } from '../../../middleware/tenant';
import { publishEvent, TOPICS } from '../../../config/pubsub';
import { getDb } from '../../../config/firebase';
import { FieldValue } from 'firebase-admin/firestore';
import { paginationSchema } from '../../../utils/validation';
import { inferAttribution } from '../../../utils/attribution';
import { fireProjectCapi } from '../../../utils/project-capi';

const router = Router();

router.post('/checkout-meta-observation', readRateLimitMiddleware, async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const input = browserReceiptInput.safeParse(req.body);
  if (!input.success) return res.sendStatus(400);
  try {
    return res.sendStatus(await recordCheckoutBrowserReceipt(getDb(), input.data, req.get('origin')));
  } catch {
    return res.sendStatus(503);
  }
});

// POST /api/v1/tracking/events - Track an event (public with optional auth)
router.post('/events', optionalAuth(), async (req: Request, res: Response) => {
  try {
    const { type, productId, lessonId, data, utm } = req.body;

    if (!type) return res.status(400).json({ error: 'type is required' });

    // Browser analytics cannot confirm payments or create a server-side purchase.
    if (/^purchase$/i.test(type)) return res.json({ success: true });
    const ip = req.ip || req.socket.remoteAddress;
    const userAgent = req.get('User-Agent');
    const referer = (data && data.referrer) || req.get('Referer');
    const offerId = req.body.offerId || data?.offerId;
    let projectId = req.body.projectId || req.projectId;
    let companyId = req.body.companyId || (projectId === req.projectId ? req.companyId : undefined);
    let catalogProductId: string | undefined;
    const db = getDb();
    if (typeof offerId === 'string' && /^[\w-]{1,150}$/.test(offerId)) {
      const pointer = await getOrSet(cacheKey('trackingOffer', offerId), 60_000, async () =>
        (await db.collection('offer_index').doc(offerId).get()).data() ?? null);
      if (pointer) {
        projectId = pointer.projectId;
        companyId = pointer.companyId;
        catalogProductId = pointer.productId;
      }
    }
    const sameTenant = req.companyId === companyId && req.projectId === projectId;
    const resolvedProductId = catalogProductId || productId || data?.productId;
    if (companyId && projectId) {
      if (![companyId, projectId].every(id => typeof id === 'string' && /^[\w-]{1,150}$/.test(id))) {
        return res.status(400).json({ error: 'Projeto inválido.' });
      }
      const exists = await getOrSet(cacheKey('trackingProject', companyId, projectId), 60_000, async () =>
        (await db.collection('companies').doc(companyId).collection('projects').doc(projectId).get()).exists);
      if (!exists) return res.status(404).json({ error: 'Projeto não encontrado.' });
    }
    const attribution = inferAttribution({
      utm, fbclid: data?.fbclid, gclid: data?.gclid, ttclid: data?.ttclid,
      referrer: typeof referer === 'string' ? referer : undefined,
    });
    const pageUrl = metaSourceUrl(data?.url) || metaSourceUrl(data?.href) || metaSourceUrl(referer) || null;
    const safeData = { ...data, url: pageUrl } as Record<string, unknown>;
    for (const key of ['email', 'phone', 'name', 'cpf', 'customerEmail', 'customerPhone', 'checkoutMatch']) delete safeData[key];
    if (safeData.href) safeData.href = metaSourceUrl(safeData.href) || null;
    if (safeData.referrer) safeData.referrer = metaSourceUrl(safeData.referrer) || null;
    const eventDoc: Record<string, unknown> = {
      type,
      companyId: companyId || null,
      projectId: projectId || null,
      customerId: sameTenant ? req.user?.customerId || null : null,
      productId: resolvedProductId || null,
      offerId: offerId || null,
      lessonId: lessonId || null,
      url: pageUrl,
      pageTitle: data?.title || null,
      source: data?.source || null,
      data: safeData,
      utm: utm || null,
      attribution: Object.fromEntries(Object.entries(attribution).filter(([, value]) => value !== undefined)),
      ip: ip || null,
      userAgent: userAgent || null,
      timestamp: new Date().toISOString(),
    };

    if (projectId) {
      eventDoc.companyId = companyId || null;
      eventDoc.projectId = projectId;
      const writes = [db.collection('tracking_events').add(eventDoc)];
      if (companyId) {
        writes.push(
          db.collection('companies').doc(String(companyId))
            .collection('projects').doc(String(projectId))
            .collection('tracking_events').add(eventDoc),
        );
      }
      await Promise.all(writes);
      const src = String((data && data.source) || '');
      if (src !== 'admin_test' && companyId) {
        const statsRef = db.collection('companies').doc(String(companyId))
          .collection('projects').doc(String(projectId))
          .collection('aggregates').doc('stats');
        const inc: Record<string, unknown> = { updatedAt: new Date().toISOString() };
        const t = String(type);
        if (t === 'PageView' || t === 'page_view') {
          inc.pageViews = FieldValue.increment(1);
          inc['events.PageView'] = FieldValue.increment(1);
        } else if (t === 'checkout_start' || t === 'InitiateCheckout') {
          inc.checkoutStarts = FieldValue.increment(1);
          inc['events.InitiateCheckout'] = FieldValue.increment(1);
        } else if (t === 'lead' || t === 'Lead') {
          inc['events.Lead'] = FieldValue.increment(1);
        } else if (t === 'ViewContent') {
          inc['events.ViewContent'] = FieldValue.increment(1);
        } else if (t === 'ClickCTA') {
          inc['events.ClickCTA'] = FieldValue.increment(1);
        }
        if (Object.keys(inc).length > 1) {
          statsRef.set(inc, { merge: true }).catch(() => {});
        }
      }
    }

    const directTypes = ['page_view', 'PageView', 'view_content', 'ViewContent', 'checkout_start', 'InitiateCheckout',
      'checkout_interaction', 'lead', 'Lead', 'AddPaymentInfo', 'add_payment_info', 'AddToCart', 'add_to_cart'];
    const direct = directTypes.includes(type);
    const checkoutView = type === 'checkout_start' && data?.step === 'checkout_view';
    const limited = data?.suppressMetaMatching === true || req.get('sec-gpc') === '1' || req.get('dnt') === '1';
    const checkoutContact = (type === 'checkout_interaction' || type === 'lead') && catalogProductId && !limited;
    const sendDirect = direct && !checkoutView && companyId && projectId
      && data?.source !== 'admin_test' && data?.metaDispatch !== false;
    const delivery = sendDirect ? fireProjectCapi({
      companyId, projectId, type, productId: resolvedProductId,
      ip, userAgent, fbp: data?.fbp, fbc: data?.fbc, url: pageUrl || undefined,
      customerId: sameTenant && type !== 'checkout_interaction' && type !== 'lead' ? req.user?.customerId : undefined,
      checkoutMatch: checkoutContact ? req.body.checkoutMatch : undefined,
      checkoutOrigin: checkoutContact ? req.get('origin') : undefined,
      checkoutStudent: checkoutContact && sameTenant && req.user?.role === 'student' && req.user.email && req.user.customerId
        ? { email: req.user.email, customerId: req.user.customerId } : undefined,
      value: typeof data?.amount === 'number' ? data.amount : undefined,
      eventId: typeof data?.eventId === 'string' && data.eventId.length <= 160 ? data.eventId : undefined,
      suppressMatching: limited,
    }) : undefined;
    await Promise.all([
      publishEvent(TOPICS.TRACKING, {
        ...eventDoc, alreadyRecorded: Boolean(projectId),
        metaHandled: direct || data?.source === 'admin_test' || ['ClickCTA', 'ScrollComplete'].includes(type),
      }),
      delivery,
    ]);

    res.json({ success: true, attribution });
  } catch (error) {
    console.error('Track event error:', error);
    res.status(500).json({ error: 'Failed to track event' });
  }
});

// GET /api/v1/tracking/events - List tracked events (admin only)
router.get('/events', authMiddleware(['admin', 'superadmin']), tenantMiddleware(false), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const { limit } = paginationSchema.parse(req.query);
    const projectId = String(req.query.projectId || req.projectId || '').trim();
    const type = typeof req.query.type === 'string' && req.query.type !== 'all' ? req.query.type : '';
    const offerId = typeof req.query.offerId === 'string' ? req.query.offerId.trim() : '';
    const source = typeof req.query.source === 'string' && req.query.source !== 'all' ? req.query.source.trim() : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const startDate = typeof req.query.startDate === 'string' ? req.query.startDate : '';
    const endDate = typeof req.query.endDate === 'string' ? req.query.endDate : '';
    const companyId = req.companyId;

    if (!companyId) return res.status(400).json({ error: 'Company ID is required' });
    if (!projectId) return res.status(400).json({ error: 'Project ID is required' });

    const db = getDb();
    const take = Math.min(Math.max(limit, 1), 80);
    const windowSize = Math.min(150, Math.max(take * 3, 80));
    const scoped = db.collection('companies').doc(companyId)
      .collection('projects').doc(projectId)
      .collection('tracking_events');

    let docs: Array<{ id: string; data: () => Record<string, unknown> }> = [];
    try {
      const snap = await scoped.orderBy('timestamp', 'desc').limit(windowSize).get();
      docs = snap.docs;
    } catch {
      const snap = await scoped.limit(windowSize).get();
      docs = snap.docs;
    }

    if (docs.length === 0) {
      const snapshot = await db.collection('tracking_events')
        .where('projectId', '==', projectId)
        .limit(windowSize)
        .get();
      docs = snapshot.docs;
    }

    const since = startDate ? new Date(`${startDate}T00:00:00.000Z`).toISOString() : '';
    const until = endDate ? new Date(`${endDate}T23:59:59.999Z`).toISOString() : '';

    const events = docs
      .map(doc => ({ id: doc.id, ...doc.data() } as Record<string, any>))
      .filter((ev) => {
        if (ev.companyId && ev.companyId !== companyId) return false;
        if (type && String(ev.type) !== type) return false;
        const evOffer = String(ev.offerId || ev.data?.offerId || '');
        if (offerId && evOffer !== offerId && !String(ev.url || ev.data?.url || '').includes(offerId)) return false;
        const evSource = String(ev.utm?.source || ev.attribution?.source || ev.data?.channel || ev.data?.source || ev.source || '').toLowerCase();
        const evChannel = String(ev.attribution?.channel || ev.data?.channel || '').toLowerCase();
        if (source) {
          const want = source.toLowerCase();
          if (want === 'organic') {
            if (!['organic', 'google', 'referral'].includes(evSource) && evChannel !== 'organic') return false;
          } else if (want === 'paid') {
            if (evChannel !== 'paid' && !['paid', 'cpc', 'ppc', 'ads'].includes(evSource)) return false;
          } else if (evSource !== want && evChannel !== want) {
            return false;
          }
        }
        const ts = String(ev.timestamp || ev.createdAt || '');
        if (since && ts && ts < since) return false;
        if (until && ts && ts > until) return false;
        if (q) {
          const blob = [ev.type, ev.url, ev.pageTitle, ev.offerId, ev.offerName, ev.productId, ev.productName, ev.data?.url, ev.data?.href, evSource]
            .map((x) => String(x || '').toLowerCase())
            .join(' ');
          if (!blob.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));

    res.json({
      data: events.slice(0, take),
      total: events.length,
    });
  } catch (error) {
    console.error('Get tracking events error:', error);
    res.status(500).json({ error: 'Failed to fetch events' });
  }
});

async function fetchText(url: string, timeoutMs = 12000): Promise<{ ok: boolean; status: number; body: string; error?: string }> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(url, {
      redirect: 'follow',
      signal: ctrl.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; EstruturaDigitalBot/1.0; +https://localhost) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml',
      },
    });
    const body = await r.text();
    return { ok: r.ok, status: r.status, body: body.slice(0, 500_000) };
  } catch (e) {
    return { ok: false, status: 0, body: '', error: e instanceof Error ? e.message : 'fetch failed' };
  } finally {
    clearTimeout(t);
  }
}

function hostFromUrl(raw?: string) {
  if (!raw) return '';
  return String(raw).replace(/^https?:\/\//, '').replace(/\/.*$/, '').trim();
}

function salesHostsFromProject(p: Record<string, any>): string[] {
  const hosts: string[] = [];
  const add = (h?: string) => {
    const clean = hostFromUrl(h);
    if (!clean) return;
    hosts.push(clean);
    const apex = clean.replace(/^www\./, '');
    hosts.push(apex);
    hosts.push(`www.${apex}`);
  };
  add(p.domain);
  add(p.salesDomain);
  add(p.settings?.salesUrl);
  const pay = hostFromUrl(p.payDomain);
  if (pay.startsWith('pay.')) add(pay.slice(4));
  return [...new Set(hosts.filter((h) => h && !h.startsWith('pay.') && !h.startsWith('app.')))];
}

function checkOnPage(html: string, id: string) {
  if (!id) return false;
  return html.includes(id);
}

// Testa apenas o Pixel salvo no projeto do administrador.
router.post('/meta-test', authMiddleware(['admin', 'superadmin']), tenantMiddleware(false), validateTenantAccess(), async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  const { projectId, testEventCode } = req.body;
  if (typeof projectId !== 'string' || !/^[\w-]{1,150}$/.test(projectId)
    || typeof testEventCode !== 'string' || !/^TEST[A-Z0-9]{1,32}$/.test(testEventCode)) {
    return res.status(400).json({ error: 'Informe o projeto e o código da aba Testar eventos da Meta.' });
  }
  try {
    const project = (await getDb().collection('companies').doc(req.companyId!).collection('projects').doc(projectId).get()).data();
    if (!project) return res.sendStatus(404);
    const settings = project.settings || {};
    if (!/^\d+$/.test(settings.fbPixelId || '') || !settings.fbAccessToken) {
      return res.status(400).json({ error: 'Salve o Pixel e o token antes do teste.' });
    }
    const ip = req.ip || '';
    const eventId = randomUUID();
    const result = await sendMetaCAPI(settings.fbPixelId, decryptSecret(settings.fbAccessToken), [{
      event_name: 'EstruturaDigitalFreeConnectionTest', event_time: Math.floor(Date.now() / 1000), event_id: eventId,
      action_source: 'website', event_source_url: projectMetaSource(project),
      user_data: { client_user_agent: req.get('User-Agent'), client_ip_address: isIP(ip) ? ip : undefined },
      ...(settings.enableLdu ? { data_processing_options: ['LDU'], data_processing_options_country: 0, data_processing_options_state: 0 } : {}),
    }], testEventCode);
    if (!result?.success || result.data?.events_received !== 1) {
      return res.status(502).json({ error: 'A Meta não confirmou o teste. Confira o código, o Pixel e as permissões do token.' });
    }
    return res.json({ received: 1, eventId });
  } catch {
    return res.status(503).json({ error: 'Não foi possível concluir o teste agora.' });
  }
});

// GET /api/v1/tracking/verify — confirma script/pixels no site de vendas
router.get('/verify', authMiddleware(['admin', 'superadmin']), tenantMiddleware(false), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const projectId = String(req.query.projectId || req.projectId || '').trim();
    const companyId = req.companyId;
    if (!companyId || !projectId) return res.status(400).json({ error: 'projectId is required' });

    const db = getDb();
    const proj = await db.collection('companies').doc(companyId).collection('projects').doc(projectId).get();
    if (!proj.exists) return res.status(404).json({ error: 'Project not found' });
    const p = proj.data() || {};
    const s = p.settings || {};

    const uniqueHosts = salesHostsFromProject(p);

    let salesHtml = '';
    let salesUrl = '';
    let salesOk = false;
    const tried: string[] = [];
    for (const h of uniqueHosts) {
      const url = `https://${h}/`;
      const r = await fetchText(url);
      tried.push(`${url} → ${r.status || r.error || 'erro'}`);
      if (r.ok && r.body) {
        salesHtml = r.body;
        salesUrl = url;
        salesOk = true;
        break;
      }
    }

    const appHost = String(p.appDomain || '').replace(/^https?:\/\//, '');
    let scriptFileOk = false;
    if (appHost) {
      const js = await fetchText(`https://${appHost}/tracking.js`);
      scriptFileOk = js.ok && /ESTRUTURA DIGITAL tracking\.js|estruturadigital_tracking_/.test(js.body);
    }

    const fbId = String(s.fbPixelId || '');
    const clarity = String(s.clarityId || '');
    const ga = String(s.gaId || '');
    const tt = String(s.tiktokPixelId || '');
    const token = String(s.fbAccessToken || '');

    const hasNewScript = /tracking\.js/i.test(salesHtml) && !/cdn\.estruturadigital\.com\.br\/tracking\.js/i.test(salesHtml.replace(/cdn\.estruturadigital\.com\.br\/tracking\.js/gi, ''));
    const hasNewScriptStrict = /tracking\.js/i.test(salesHtml) && /data-project/i.test(salesHtml);
    const hasOldScript = /cdn\.estruturadigital\.com\.br\/tracking\.js/.test(salesHtml);

    const checks = [
      {
        id: 'script_file',
        label: 'Arquivo tracking.js no app',
        ok: scriptFileOk,
        detail: scriptFileOk ? `https://${appHost}/tracking.js responde` : 'Arquivo tracking.js não encontrado no domínio do app',
      },
      {
        id: 'script_sales',
        label: 'Script ESTRUTURA DIGITAL na página de vendas',
        ok: salesOk && hasNewScriptStrict,
        detail: !salesOk
          ? (uniqueHosts.length
            ? `Não abri o site de vendas (${tried.join('; ')})`
            : 'Cadastre o domínio de vendas no projeto (ex.: localhost)')
          : hasNewScriptStrict
            ? `Script novo encontrado em ${salesUrl}${hasOldScript ? ' (ainda há o script antigo — pode remover o localhost)' : ''}`
            : hasOldScript
              ? 'Ainda está só o script antigo (localhost). Troque pelo da aba Script.'
              : 'Script novo não encontrado no HTML da home',
      },
      {
        id: 'facebook',
        label: 'Meta Pixel',
        ok: !!fbId && (!salesOk || checkOnPage(salesHtml, fbId) || /fbq\s*\(\s*['"]init['"]/.test(salesHtml)),
        detail: !fbId
          ? 'Pixel ID não salvo no projeto'
          : salesOk && checkOnPage(salesHtml, fbId)
            ? `Pixel ${fbId} encontrado no site`
            : fbId
              ? `Salvo no projeto (${fbId}). ${salesOk ? 'Confira se o ID aparece no HTML da landing.' : ''}`
              : '',
      },
      {
        id: 'capi',
        label: 'API de Conversões (token)',
        ok: token.length > 20,
        detail: token.length > 20 ? 'Token cadastrado. Use o teste de conexão para confirmar o recebimento.' : 'Falta o Access Token da API de Conversões',
      },
      {
        id: 'clarity',
        label: 'Microsoft Clarity',
        ok: !!clarity && (!salesOk || checkOnPage(salesHtml, clarity) || /clarity\.ms/.test(salesHtml)),
        detail: !clarity
          ? 'Clarity ID não salvo'
          : salesOk && (checkOnPage(salesHtml, clarity) || /clarity\.ms/.test(salesHtml))
            ? `Clarity ${clarity} encontrado no site`
            : `Salvo (${clarity})`,
      },
      {
        id: 'google',
        label: 'Google Analytics / Ads',
        ok: !!ga && (!salesOk || checkOnPage(salesHtml, ga) || /gtag\/js/.test(salesHtml)),
        detail: !ga ? 'ID não salvo (opcional)' : salesOk && checkOnPage(salesHtml, ga) ? `${ga} no site` : `Salvo (${ga})`,
        optional: !ga,
      },
      {
        id: 'tiktok',
        label: 'TikTok Pixel',
        ok: !tt || checkOnPage(salesHtml, tt) || /tiktok/.test(salesHtml),
        detail: !tt ? 'Não configurado (opcional)' : `Salvo (${tt})`,
        optional: !tt,
      },
    ];

    res.json({
      salesUrl,
      salesOk,
      checks,
    });
  } catch (error) {
    console.error('Tracking verify error:', error);
    res.status(500).json({ error: 'Failed to verify tracking' });
  }
});

export default router;
