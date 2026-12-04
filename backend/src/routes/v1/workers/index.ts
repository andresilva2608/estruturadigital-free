import { decryptSecret } from '../../../utils/encryption';
import { Router, Request, Response } from 'express';
import { getDb } from '../../../config/firebase';
import { generateSignedUrl, uploadFile } from '../../../config/storage';
import { generateCertificatePdf } from '../../../services/certificate-pdf';
import { publishEvent, TOPICS } from '../../../config/pubsub';
import { insertTrackingEvent } from '../../../config/bigquery';
import { processNotification } from '../../../services/email';
import { NotificationPayload, EmailEvent } from '../../../services/email/types';
import { sendMetaCAPI, metaSourceUrl, hashData, mapEventToMeta } from '../../../services/meta-capi';

const router = Router();

// In-memory cache for project CAPI config to avoid one Firestore read per tracking event.
// TTL: 5 minutes — safe because pixel/token changes are rare and the delay is acceptable.
const projectCapiCache = new Map<string, { data: { fbPixelId?: string; fbAccessToken?: string; enableLdu?: boolean; slug?: string; appDomain?: string } | null; expiresAt: number }>();

function getCachedProjectCapi(key: string) {
  const entry = projectCapiCache.get(key);
  if (entry && Date.now() < entry.expiresAt) return entry.data;
  projectCapiCache.delete(key);
  return undefined; // undefined = not cached; null = cached as "no CAPI config"
}

function setCachedProjectCapi(key: string, data: { fbPixelId?: string; fbAccessToken?: string; slug?: string } | null) {
  projectCapiCache.set(key, { data, expiresAt: Date.now() + 5 * 60 * 1000 });
}

// Pub/Sub push endpoints — these are called by Google Cloud Pub/Sub subscriptions
// They must return 200 to acknowledge the message, or 4xx/5xx to retry

// POST /api/v1/workers/tracking - Process tracking events
router.post('/tracking', async (req: Request, res: Response) => {
  try {
    const message = decodeMessage(req.body);
    if (!message) return res.status(400).json({ error: 'Invalid message' });

    const { type, companyId, projectId, customerId, productId, lessonId, data, timestamp, ip, userAgent, utm } = message;
    const db = getDb();

    // Store event in Firestore
    if (!message.alreadyRecorded) await db.collection('tracking_events').add({
      type,
      companyId,
      projectId,
      customerId,
      productId,
      lessonId,
      data,
      timestamp: timestamp || new Date().toISOString(),
      processedAt: new Date().toISOString(),
    });

    // Update aggregates
    const statsRef = db.collection('aggregates').doc(`companies/${companyId}/projects/${projectId}/stats`);
    const statsDoc = await statsRef.get();

    if (statsDoc.exists) {
      const stats = statsDoc.data()!;
      const updates: Record<string, any> = { lastEventAt: new Date().toISOString() };

      switch (type) {
        case 'page_view':
          updates.pageViews = (stats.pageViews || 0) + 1;
          break;
        case 'purchase':
          updates.purchases = (stats.purchases || 0) + 1;
          updates.revenue = (stats.revenue || 0) + (data?.amount || 0);
          break;
        case 'checkout_start':
          updates.checkoutStarts = (stats.checkoutStarts || 0) + 1;
          break;
        case 'lesson_complete':
          updates.lessonsCompleted = (stats.lessonsCompleted || 0) + 1;
          break;
      }

      await statsRef.update(updates);
    } else {
      await statsRef.set({
        companyId,
        projectId,
        pageViews: type === 'page_view' ? 1 : 0,
        purchases: type === 'purchase' ? 1 : 0,
        revenue: type === 'purchase' ? (data?.amount || 0) : 0,
        checkoutStarts: type === 'checkout_start' ? 1 : 0,
        lessonsCompleted: type === 'lesson_complete' ? 1 : 0,
        lastEventAt: new Date().toISOString(),
      });
    }

    // Forward to BigQuery for heavy analytics
    try {
      await insertTrackingEvent({
        type,
        companyId,
        projectId,
        customerId,
        productId,
        lessonId,
        data,
        timestamp: timestamp || new Date().toISOString(),
        utm: utm as any,
      });
    } catch (bqError) {
      console.warn('BigQuery insert failed (non-blocking):', bqError);
      // Non-blocking: Firestore aggregates are already updated
    }

    if (message.metaHandled || /^purchase$/i.test(type)) return res.json({ processed: true });

    // Process Meta CAPI (project config cached in memory for 5 min to avoid per-event Firestore reads)
    try {
      const capiCacheKey = `${companyId}:${projectId}`;
      let capiConfig = getCachedProjectCapi(capiCacheKey);

      if (capiConfig === undefined) {
        const projectDoc = await db.collection('companies').doc(companyId).collection('projects').doc(projectId).get();
        if (projectDoc.exists) {
          const d = projectDoc.data()!;
          capiConfig = { fbPixelId: d.settings?.fbPixelId, fbAccessToken: d.settings?.fbAccessToken, enableLdu: d.settings?.enableLdu, slug: d.slug, appDomain: d.appDomain };
        } else {
          capiConfig = null;
        }
        setCachedProjectCapi(capiCacheKey, capiConfig);
      }

      if (capiConfig) {
        const projectData = { settings: capiConfig, slug: capiConfig.slug, appDomain: capiConfig.appDomain };
        const settings = capiConfig;
        
        if (settings?.fbPixelId && settings?.fbAccessToken) {
          const metaEventName = mapEventToMeta(type);
          
          if (metaEventName) {
            const userData: any = {
              client_ip_address: ip,
              client_user_agent: userAgent,
            };
            
            // Enrich user data from customer profile if missing in payload
            if ((!data?.email && !data?.phone) && customerId) {
              try {
                const customerDoc = await db.collection('customers').doc(customerId).get();
                if (customerDoc.exists) {
                  const customer = customerDoc.data();
                  if (customer?.email) userData.em = hashData(customer.email);
                  if (customer?.phone) userData.ph = hashData(customer.phone);
                }
              } catch (e) {
                console.warn('Failed to fetch customer for CAPI enrichment', e);
              }
            } else {
              if (data?.email) userData.em = hashData(data.email);
              if (data?.phone) userData.ph = hashData(data.phone);
            }

            if (data?.fbp) userData.fbp = data.fbp;
            if (data?.fbc) userData.fbc = data.fbc;

            const customData: any = {};
            if (data?.value) customData.value = data.value;
            if (data?.currency) customData.currency = data.currency;
            if (data?.orderId) customData.order_id = data.orderId;
            if (productId) {
              customData.content_ids = [productId];
              customData.content_type = 'product';
            }
            if (data?.content_name) customData.content_name = data.content_name;
            
            // Generate deterministic event_id if not provided
            let eventId = data?.eventId || data?.orderId;
            if (!eventId && type === 'lesson_complete' && lessonId && customerId) {
              eventId = `lesson_complete_${lessonId}_${customerId}`;
            }
            if (!eventId) {
              // Fallback event_id for all events (including page_view) to enable deduplication
              const ts = timestamp ? Math.floor(new Date(timestamp).getTime() / 1000) : Math.floor(Date.now() / 1000);
              eventId = `${type}_${customerId || 'anon'}_${ts}`;
            }

            // Use original event timestamp; fallback to now if missing
            const eventTime = timestamp
              ? Math.floor(new Date(timestamp).getTime() / 1000)
              : Math.floor(Date.now() / 1000);

            // event_source_url is required for website events per Meta docs
            const websiteOrigin = projectData?.appDomain ? `https://${projectData.appDomain}` : (process.env.FRONTEND_URL || 'http://localhost:5173');
            const eventSourceUrl = metaSourceUrl(data?.url) || new URL(projectData?.slug ? `/p/${encodeURIComponent(projectData.slug)}` : '/', websiteOrigin).href;
            
            const capiEvent: any = {
              event_name: metaEventName,
              event_time: eventTime,
              event_id: eventId,
              user_data: userData,
              custom_data: customData,
              action_source: 'website',
              event_source_url: eventSourceUrl,
            };

            if (settings.enableLdu) {
              capiEvent.data_processing_options = ['LDU'];
              capiEvent.data_processing_options_country = 0;
              capiEvent.data_processing_options_state = 0;
            }

            await sendMetaCAPI(
              settings.fbPixelId,
              decryptSecret(settings.fbAccessToken),
              [capiEvent]
            );
          }
        }
      }
    } catch (capiError) {
      console.warn('Meta CAPI failed (non-blocking):', capiError);
    }

    res.status(200).json({ processed: true });
  } catch (error) {
    console.error('Tracking worker error:', error);
    res.status(500).json({ error: 'Processing failed' });
  }
});

// POST /api/v1/workers/webhooks - Forward webhook events to configured endpoints
router.post('/webhooks', async (req: Request, res: Response) => {
  try {
    const message = decodeMessage(req.body);
    if (!message) return res.status(400).json({ error: 'Invalid message' });

    const { companyId, projectId, event, payload } = message;
    const db = getDb();

    // Get project's webhook configurations
    const projectDoc = await db
      .collection('companies').doc(companyId)
      .collection('projects').doc(projectId)
      .get();

    if (!projectDoc.exists) {
      console.warn(`Project ${projectId} not found for webhook delivery`);
      return res.status(200).json({ skipped: true, reason: 'project not found' });
    }

    const project = projectDoc.data()!;
    const webhooks: Array<{ url: string; events?: string[]; active?: boolean; enabled?: boolean }> = project.webhooks || [];

    // Filter active webhooks that listen to this event
    const matchingWebhooks = webhooks.filter(
      (wh) => (wh.enabled ?? wh.active ?? true) && (!wh.events || wh.events.includes(event) || wh.events.includes('*'))
    );

    // Deliver to each matching webhook
    const results = await Promise.allSettled(
      matchingWebhooks.map(async (wh) => {
        const response = await fetch(wh.url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Webhook-Event': event,
            'X-Company-Id': companyId,
            'X-Project-Id': projectId,
          },
          body: JSON.stringify({ event, payload, timestamp: new Date().toISOString() }),
        });
        return { url: wh.url, status: response.status };
      })
    );

    // Log delivery results
    await db.collection('webhook_deliveries').add({
      companyId,
      projectId,
      event,
      deliveries: results.map((r) =>
        r.status === 'fulfilled' ? r.value : { error: (r as PromiseRejectedResult).reason?.message }
      ),
      createdAt: new Date().toISOString(),
    });

    res.status(200).json({ processed: true, delivered: results.length });
  } catch (error) {
    console.error('Webhook worker error:', error);
    res.status(500).json({ error: 'Processing failed' });
  }
});

// POST /api/v1/workers/certificates - Generate certificates on course completion
router.post('/certificates', async (req: Request, res: Response) => {
  try {
    const message = decodeMessage(req.body);
    if (!message) return res.status(400).json({ error: 'Invalid message' });

    const { customerId, companyId, projectId, productId } = message;
    const db = getDb();

    // Check if certificate already exists
    const existingCert = await db
      .collection('certificates')
      .where('customerId', '==', customerId)
      .where('productId', '==', productId)
      .limit(1)
      .get();

    if (!existingCert.empty) {
      return res.status(200).json({ skipped: true, reason: 'certificate already exists' });
    }

    // Get customer and product data
    const [customerDoc, productDoc] = await Promise.all([
      db.collection('customers').doc(customerId).get(),
      db.collection('companies').doc(companyId)
        .collection('projects').doc(projectId)
        .collection('products').doc(productId)
        .get(),
    ]);

    if (!customerDoc.exists || !productDoc.exists) {
      return res.status(200).json({ skipped: true, reason: 'customer or product not found' });
    }

    const customer = customerDoc.data()!;
    const product = productDoc.data()!;

    const certId = `CERT-${Date.now()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
    const validationCode = `${Math.random().toString(36).substring(2, 8)}${Date.now().toString(36)}`.toUpperCase();
    const pdfStoragePath = `companies/${companyId}/certificates/${certId}.pdf`;
    const issuedAt = new Date().toISOString();

    // Render the certificate PDF and store it. If this fails, still persist the
    // record (pdfUrl null) so the student sees the certificate and can retry later.
    const BUCKET_FILES = process.env.GCS_BUCKET_FILES || '';
    let pdfUrl: string | null = null;
    try {
      const companyDoc = await db.collection('companies').doc(companyId).get();
      const pdfBuffer = await generateCertificatePdf({
        certId,
        customerName: customer.name,
        productName: product.name,
        issuedAt,
        validationCode,
        companyName: companyDoc.exists ? (companyDoc.data()?.name as string | undefined) : undefined,
      });
      await uploadFile(BUCKET_FILES, pdfStoragePath, pdfBuffer, 'application/pdf');
      pdfUrl = `https://storage.googleapis.com/${BUCKET_FILES}/${pdfStoragePath}`;
    } catch (pdfErr) {
      console.error('Certificate PDF generation failed:', pdfErr);
    }

    const certificateData = {
      certId,
      customerId,
      companyId,
      projectId,
      productId,
      customerName: customer.name,
      customerEmail: customer.email,
      productName: product.name,
      issuedAt,
      status: 'issued',
      validationCode,
      pdfUrl,
      pdfStoragePath,
    };

    await db.collection('certificates').add(certificateData);

    // Publish notification event
    await publishEvent(TOPICS.NOTIFICATIONS, {
      type: 'certificate_issued',
      companyId,
      projectId,
      customerId,
      data: {
        certId,
        productName: product.name,
        customerName: customer.name,
      },
    });

    res.status(200).json({ processed: true, certId });
  } catch (error) {
    console.error('Certificate worker error:', error);
    res.status(500).json({ error: 'Processing failed' });
  }
});

const DEFAULT_PLATFORM_LOGO = process.env.PLATFORM_LOGO_URL || `${process.env.FRONTEND_URL || 'http://localhost:5173'}/estrutura-icon-512.png`;

// POST /api/v1/workers/notifications - Send notifications (email, WhatsApp)
router.post('/notifications', async (req: Request, res: Response) => {
  try {
    const message = decodeMessage(req.body);
    if (!message) return res.status(400).json({ error: 'Invalid message' });

    const { type, companyId, projectId, customerId, data } = message;
    const db = getDb();

    // Build notification payload
    const payload: NotificationPayload = {
      event: (type || data?.event || 'welcome') as EmailEvent,
      tenantId: companyId,
      projectId,
      recipientEmail: data?.customerEmail || data?.recipientEmail || '',
      recipientName: data?.customerName || data?.recipientName || '',
      recipientPhone: data?.customerPhone || data?.recipientPhone,
      variables: {
        student_name: data?.customerName || data?.studentName || '',
        magic_link: data?.magicLink || '',
        product_name: data?.productName || '',
        tenant_name: data?.tenantName || '',
        admin_name: data?.adminName || '',
        student_password: data?.password || '',
      },
    };

    let logoUrl = DEFAULT_PLATFORM_LOGO;

    if (companyId && projectId) {
      try {
        const projectDoc = await db
          .collection('companies')
          .doc(companyId)
          .collection('projects')
          .doc(projectId)
          .get();

        if (projectDoc.exists) {
          const projectData: any = projectDoc.data() || {};
          logoUrl =
            projectData.theme?.logo ||
            projectData.theme?.logoLight ||
            projectData.branding?.logoUrl ||
            projectData.branding?.logo ||
            projectData.logoUrl ||
            projectData.logo ||
            DEFAULT_PLATFORM_LOGO;

          if (!payload.variables.tenant_name) {
            if (projectData.branding?.name) {
              payload.variables.tenant_name = projectData.branding.name;
            } else if (projectData.name) {
              payload.variables.tenant_name = projectData.name;
            }
          }
        }
      } catch (e) {
        console.warn('Failed to resolve project logo for email header:', e);
      }
    }

    payload.variables.logo_url = logoUrl;

    // Skip if no recipient email
    if (!payload.recipientEmail) {
      console.warn('Notification skipped: no recipient email', { type, companyId, customerId });
      return res.status(200).json({ skipped: true, reason: 'no recipient email' });
    }

    // Idempotency: avoid sending duplicate welcome emails for the same student + project
    if (payload.event === 'welcome') {
      try {
        const existingLog = await db
          .collection('email_logs')
          .where('recipientEmail', '==', payload.recipientEmail)
          .where('projectId', '==', projectId)
          .where('event', '==', 'welcome')
          .where('status', '==', 'sent')
          .limit(1)
          .get();

        if (!existingLog.empty) {
          console.log('Welcome email already sent, skipping.', {
            recipientEmail: payload.recipientEmail,
            projectId,
          });

          return res.status(200).json({
            processed: true,
            skipped: true,
            reason: 'welcome_already_sent',
          });
        }
      } catch (e) {
        console.warn('Failed to check existing welcome email log:', e);
      }
    }

    // Send email via provider (with tenant → global fallback)
    const result = await processNotification(payload);

    // Publish to WhatsApp topic if phone is available
    if (payload.recipientPhone) {
      try {
        await publishEvent(TOPICS.WHATSAPP, {
          event: payload.event,
          tenantId: companyId,
          projectId,
          studentName: payload.recipientName,
          studentPhone: payload.recipientPhone,
          productName: payload.variables.product_name,
          magicLink: payload.variables.magic_link,
        });
      } catch (whatsappError) {
        console.warn('WhatsApp publish failed (non-blocking):', whatsappError);
      }
    }

    res.status(200).json({
      processed: true,
      emailResult: {
        success: result.success,
        provider: result.provider,
      },
      whatsappQueued: !!payload.recipientPhone,
    });
  } catch (error) {
    console.error('Notification worker error:', error);
    res.status(500).json({ error: 'Processing failed' });
  }
});

// POST /api/v1/workers/skyads-sync - Sync Meta Ads entities and metrics + drift detection
router.post('/skyads-sync', async (req: Request, res: Response) => {
  try {
    const message = decodeMessage(req.body);
    if (!message) return res.status(400).json({ error: 'Invalid message' });

    const { companyId, accountId, accessToken } = message;
    if (!companyId || !accountId || !accessToken) {
      return res.status(400).json({ error: 'Missing required fields: companyId, accountId, accessToken' });
    }

    const db = getDb();
    const skyadsRef = db.collection('companies').doc(companyId).collection('skyads').doc('data');
    const { getCampaigns, getAdSets, getAds, getInsights } = await import('../../../services/meta-ads');
    const { detectDrift } = await import('../../../services/meta-ads-enhanced');
    const { emitAuditEvent } = await import('../../../services/skyads-audit');

    let driftEvents: any[] = [];

    // Helper: build entity data payload (pure function, no I/O)
    function buildEntityData(entity: any, level: string): Record<string, any> {
      const newData: Record<string, any> = {
        adAccountId: accountId, level, externalId: entity.id,
        name: entity.name, status: entity.status,
        dailyBudget: entity.daily_budget ? Number(entity.daily_budget) / 100 : null,
        lifetimeBudget: entity.lifetime_budget ? Number(entity.lifetime_budget) / 100 : null,
        metadata: entity,
        lastSyncAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      if (level === 'campaign') {
        newData.objective = entity.objective || '';
        newData.bidStrategy = entity.bid_strategy || '';
        newData.buyingType = entity.buying_type || '';
        newData.parentId = null;
      } else if (level === 'adset') {
        newData.parentId = entity.campaign_id;
        newData.bidStrategy = entity.bid_strategy || '';
        newData.optimizationGoal = entity.optimization_goal || '';
      } else if (level === 'ad') {
        newData.parentId = entity.adset_id;
        newData.creativePreview = entity.creative?.thumbnail_url || '';
      }
      return newData;
    }

    // Helper: sync entities with drift detection
    // Optimized: Phase 1 reads in parallel, Phase 2 drift detection, Phase 3 batch writes
    async function syncEntities(entities: any[], level: string) {
      if (entities.length === 0) return;

      // Phase 1: Read all existing entity_cache docs in parallel (was: sequential)
      const cacheRef = skyadsRef.collection('entity_cache');
      const existingDocs = await Promise.all(
        entities.map(e => cacheRef.doc(`${level}_${e.id}`).get())
      );

      // Phase 2: Drift detection (actions_log queries stay sequential to avoid overloading)
      for (let i = 0; i < entities.length; i++) {
        const entity = entities[i];
        const cached = existingDocs[i].exists ? existingDocs[i].data()! : null;
        if (!cached) continue;

        const drifts = detectDrift(cached, entity, level, entity.id);
        for (const drift of drifts) {
          const recentAction = await skyadsRef.collection('actions_log')
            .where('targetId', '==', entity.id)
            .orderBy('createdAt', 'desc').limit(1).get();

          const lastActionTime = recentAction.empty ? 0 :
            new Date(recentAction.docs[0].data().createdAt).getTime();
          const isRecent = Date.now() - lastActionTime < 10 * 60 * 1000; // 10 min

          if (!isRecent) {
            driftEvents.push(drift);
            await emitAuditEvent({
              companyId, adAccountId: accountId,
              eventType: 'external_change_detected',
              severity: 'warning',
              message: `External change on ${level} ${entity.name || entity.id}: ${drift.field} changed`,
              details: { entityId: entity.id, entityName: entity.name, field: drift.field, before: drift.before, after: drift.after },
            });
          }
        }
      }

      // Phase 3: Batch write all entities (was: one .set() per entity, sequential)
      // Firestore batch limit is 500 operations per commit
      const BATCH_SIZE = 499;
      for (let i = 0; i < entities.length; i += BATCH_SIZE) {
        const batch = db.batch();
        for (const entity of entities.slice(i, i + BATCH_SIZE)) {
          batch.set(cacheRef.doc(`${level}_${entity.id}`), buildEntityData(entity, level), { merge: true });
        }
        await batch.commit();
      }
    }

    // Sync campaigns
    const campaignsResult = await getCampaigns(accountId, accessToken);
    const campaigns = campaignsResult.data || [];
    await syncEntities(campaigns, 'campaign');

    // Sync adsets
    const adsetsResult = await getAdSets(accountId, accessToken);
    const adsets = adsetsResult.data || [];
    await syncEntities(adsets, 'adset');

    // Sync ads
    const adsResult = await getAds(accountId, accessToken);
    const ads = adsResult.data || [];
    await syncEntities(ads, 'ad');

    // Sync metrics (last 7 days)
    // Optimized: 3 getInsights calls run in parallel; writes use Firestore batch
    const now = new Date();
    const since = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    const until = now.toISOString().split('T')[0];

    try {
      const metricsRef = skyadsRef.collection('metrics_cache');
      const BATCH_SIZE = 499;

      const insightLevels = ['campaign', 'adset', 'ad'] as const;
      // Fetch all 3 levels in parallel (was: sequential)
      const insightResults = await Promise.all(
        insightLevels.map(level => getInsights(accountId, accessToken, since, until, level))
      );

      for (let li = 0; li < insightLevels.length; li++) {
        const level = insightLevels[li];
        const insights = insightResults[li].data || [];

        for (let i = 0; i < insights.length; i += BATCH_SIZE) {
          const batch = db.batch();
          for (const insight of insights.slice(i, i + BATCH_SIZE)) {
            const entityId = insight[`${level}_id`] || insight.campaign_id;
            const conversions = (insight.actions || []).reduce((sum: number, a: any) =>
              ['purchase', 'complete_registration', 'lead'].includes(a.action_type) ? sum + Number(a.value) : sum, 0);
            const cpa = (insight.cost_per_action_type || []).find((c: any) => c.action_type === 'purchase')?.value || 0;

            batch.set(metricsRef.doc(`${level}_${entityId}_${insight.date_start}`), {
              adAccountId: accountId, level, date: insight.date_start,
              entityId,
              metrics: {
                impressions: Number(insight.impressions || 0),
                clicks: Number(insight.clicks || 0),
                spend: Number(insight.spend || 0),
                conversions, cpa: Number(cpa),
                cpc: Number(insight.cpc || 0),
                cpm: Number(insight.cpm || 0),
                ctr: Number(insight.ctr || 0),
              },
              fetchedAt: new Date().toISOString(),
            }, { merge: true });
          }
          await batch.commit();
        }
      }
    } catch (insightError) {
      console.warn('Insights sync failed (non-blocking):', insightError);
    }

    // Update account last sync timestamp
    const accountQuery = await skyadsRef.collection('ad_accounts')
      .where('accountId', '==', accountId).limit(1).get();
    if (!accountQuery.empty) {
      await accountQuery.docs[0].ref.update({ lastSyncAt: new Date().toISOString() });
    }

    await emitAuditEvent({
      companyId, adAccountId: accountId,
      eventType: 'sync_complete', severity: 'info',
      message: `Sync complete: ${campaigns.length}C/${adsets.length}AS/${ads.length}A, ${driftEvents.length} drifts`,
      details: { campaigns: campaigns.length, adsets: adsets.length, ads: ads.length, drifts: driftEvents.length },
    });

    console.log(`Estrutura Digital Ads sync complete: ${campaigns.length}C, ${adsets.length}AS, ${ads.length}A, ${driftEvents.length} drifts`);
    res.status(200).json({ processed: true, campaigns: campaigns.length, adsets: adsets.length, ads: ads.length, drifts: driftEvents.length });
  } catch (error: any) {
    // Emit error audit
    try {
      const { emitAuditEvent, categorizeMetaError } = await import('../../../services/skyads-audit');
      const message = decodeMessage(req.body);
      if (message?.companyId) {
        const cat = categorizeMetaError(error);
        await emitAuditEvent({
          companyId: message.companyId, adAccountId: message.accountId,
          eventType: 'sync_error', severity: 'critical',
          message: `Sync failed: ${error.message}`,
          details: { error: error.message, category: cat.category },
        });
      }
    } catch { /* best effort */ }
    console.error('Estrutura Digital Ads sync worker error:', error);
    res.status(500).json({ error: 'Sync failed' });
  }
});

// Helper: Decode Pub/Sub push message
function decodeMessage(body: any): Record<string, any> | null {
  try {
    // Pub/Sub sends messages wrapped in { message: { data: base64string } }
    if (body?.message?.data) {
      const decoded = Buffer.from(body.message.data, 'base64').toString('utf-8');
      return JSON.parse(decoded);
    }
    // Direct call (for testing)
    if (body && typeof body === 'object' && !body.message) {
      return body;
    }
    return null;
  } catch {
    return null;
  }
}

export default router;
