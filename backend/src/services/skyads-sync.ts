import { getDb } from '../config/firebase';
import * as metaAds from './meta-ads-enhanced';
import { emitAuditEvent } from './skyads-audit';
import { getMajorityObjective, resolveObjective, type EstruturaDigitalAdsObjectiveCategory } from './skyads-objectives';
import { getAccountToken, pullInsightsForAccount, skyadsBase } from './skyads-insights';
import { cacheKey, invalidatePrefix } from '../utils/ttl-cache';

const BATCH = 400;

export function findObsoleteEntityDocs<T extends { id: string; data(): any }>(
  docs: T[], accountId: string, currentIds: Set<string>,
): T[] {
  const normalizedAccount = accountId.replace(/^act_/, '');
  return docs.filter(doc => {
    const data = doc.data();
    return String(data.adAccountId || '').replace(/^act_/, '') === normalizedAccount
      && ['campaign', 'adset', 'ad'].includes(data.level)
      && !currentIds.has(doc.id);
  });
}

export function extractDestinationUrl(entity: any): string {
  const creative = entity?.creative || {};
  return String(
    creative.object_story_spec?.link_data?.link
    || creative.asset_feed_spec?.link_urls?.[0]?.website_url
    || creative.link_url
    || entity.destinationUrl
    || entity.landingUrl
    || '',
  );
}

export type SyncAdAccountResult = {
  accountId: string;
  docId: string;
  counts: { campaigns: number; adsets: number; ads: number };
  defaultObjective: EstruturaDigitalAdsObjectiveCategory;
  insightsWritten: number;
  error?: string;
};

async function commitInChunks(
  db: FirebaseFirestore.Firestore,
  writes: Array<(batch: FirebaseFirestore.WriteBatch) => void>,
) {
  for (let i = 0; i < writes.length; i += BATCH) {
    const batch = db.batch();
    for (const write of writes.slice(i, i + BATCH)) write(batch);
    await batch.commit();
  }
}

/**
 * Sync de entidades + insights 7d de uma conta Meta.
 * Reusado pelo admin (`POST /skyads/accounts/:id/sync`) e pela API de agentes.
 */
export async function syncAdAccount(companyId: string, accountDocId: string): Promise<SyncAdAccountResult> {
  const creds = await getAccountToken(companyId, accountDocId);
  if (!creds) {
    const err: any = new Error('Account not found or token missing');
    err.code = 'not_found';
    throw err;
  }

  const db = getDb();
  const cacheRef = db.collection(`${skyadsBase(companyId)}/entity_cache`);
  const accountRef = db.collection(`${skyadsBase(companyId)}/ad_accounts`).doc(creds.docId);
  const attemptedAt = new Date().toISOString();

  let campaignsRes: any;
  let adsetsRes: any;
  let adsRes: any;
  try {
    campaignsRes = await metaAds.getEntities(creds.accountId, 'campaign', creds.token);
    adsetsRes = await metaAds.getEntities(creds.accountId, 'adset', creds.token);
    adsRes = await metaAds.getEntities(creds.accountId, 'ad', creds.token);
  } catch (error: any) {
    const invalidToken = error?.metaCode === 190
      || /invalid oauth access token|cannot parse access token/i.test(String(error?.message || ''));
    const publicError = invalidToken
      ? 'Meta access token is invalid or expired'
      : [4, 17, 32, 613, 80004].includes(error?.metaCode)
        ? 'Meta rate limit reached; retry later'
        : 'Meta entity sync failed';
    await accountRef.set({
      syncStatus: 'error',
      lastSyncAttemptAt: attemptedAt,
      lastSyncError: publicError,
      ...(invalidToken ? { status: 'reauth_required' } : {}),
      updatedAt: attemptedAt,
    }, { merge: true });
    await emitAuditEvent({
      companyId,
      adAccountId: creds.accountId,
      eventType: 'sync_error',
      severity: invalidToken ? 'critical' : 'warning',
      message: `Manual sync failed: ${publicError}`,
    });
    throw error;
  }

  const campaigns = campaignsRes?.data || [];
  const adsets = adsetsRes?.data || [];
  const ads = adsRes?.data || [];

  // Reconcile only after all three Meta traversals completed successfully.
  // Old imports used campaign_<id>/adset_<id>/ad_<id>; keeping them beside
  // canonical IDs leaves duplicates and obsolete ACTIVE statuses in the UI.
  const previous = await cacheRef.where('adAccountId', 'in', [
    creds.accountId.replace(/^act_/, ''), `act_${creds.accountId.replace(/^act_/, '')}`,
  ]).limit(10001).get();
  if (previous.size > 10000) throw new Error('Entity reconciliation exceeds 10000 cached records; no cache changes applied');
  const currentIds = new Set<string>([...campaigns, ...adsets, ...ads].map(entity => String(entity.id)));
  const obsolete = findObsoleteEntityDocs(previous.docs, creds.accountId, currentIds);

  const campaignObjectiveMap: Record<string, { raw: string; normalized: EstruturaDigitalAdsObjectiveCategory; confidence: string; source: string }> = {};
  const allObjectiveCategories: EstruturaDigitalAdsObjectiveCategory[] = [];

  campaigns.forEach((c: any) => {
    const resolved = resolveObjective({
      objective: c.objective,
      effective_objective: c.effective_objective,
      optimization_goal: c.optimization_goal,
    });
    campaignObjectiveMap[c.id] = {
      raw: resolved.raw,
      normalized: resolved.normalized,
      confidence: resolved.confidence,
      source: resolved.source,
    };
    allObjectiveCategories.push(resolved.normalized);
  });

  const accountDefaultObjective = getMajorityObjective(allObjectiveCategories);
  const now = new Date().toISOString();
  const writes: Array<(batch: FirebaseFirestore.WriteBatch) => void> = [];

  campaigns.forEach((entity: any) => {
    const objData = campaignObjectiveMap[entity.id] || { raw: '', normalized: 'traffic' as const, confidence: 'low', source: 'fallback_default' };
    writes.push((batch) => {
      batch.set(cacheRef.doc(entity.id), {
        adAccountId: creds.accountId,
        externalId: entity.id,
        name: entity.name,
        status: entity.status,
        level: 'campaign',
        objective: entity.objective || entity.effective_objective || '',
        objective_raw: objData.raw,
        objectiveCategory: objData.normalized,
        objective_confidence: objData.confidence,
        objective_source: objData.source,
        dailyBudget: entity.daily_budget ? parseInt(entity.daily_budget) : 0,
        lifetimeBudget: entity.lifetime_budget ? parseInt(entity.lifetime_budget) : 0,
        updatedAt: now,
      }, { merge: true });
    });
  });

  adsets.forEach((entity: any) => {
    const parentObj = campaignObjectiveMap[entity.campaign_id] || { raw: '', normalized: 'traffic' as const, confidence: 'low', source: 'fallback_default' };
    writes.push((batch) => {
      batch.set(cacheRef.doc(entity.id), {
        adAccountId: creds.accountId,
        externalId: entity.id,
        name: entity.name,
        status: entity.status,
        level: 'adset',
        parentId: entity.campaign_id,
        objective: parentObj.raw,
        objectiveCategory: parentObj.normalized,
        objective_confidence: parentObj.confidence,
        objective_source: parentObj.source,
        optimizationGoal: entity.optimization_goal || '',
        billingEvent: entity.billing_event || '',
        dailyBudget: entity.daily_budget ? parseInt(entity.daily_budget) : 0,
        lifetimeBudget: entity.lifetime_budget ? parseInt(entity.lifetime_budget) : 0,
        updatedAt: now,
      }, { merge: true });
    });
  });

  ads.forEach((entity: any) => {
    const parentObj = campaignObjectiveMap[entity.campaign_id] || { raw: '', normalized: 'traffic' as const, confidence: 'low', source: 'fallback_default' };
    const creative = entity.creative || {};
    writes.push((batch) => {
      batch.set(cacheRef.doc(entity.id), {
        adAccountId: creds.accountId,
        externalId: entity.id,
        name: entity.name,
        status: entity.status,
        level: 'ad',
        parentId: entity.adset_id,
        campaignId: entity.campaign_id,
        objective: parentObj.raw,
        objectiveCategory: parentObj.normalized,
        objective_confidence: parentObj.confidence,
        objective_source: parentObj.source,
        creativeId: creative.id || '',
        creativeName: creative.name || '',
        creativePreview: creative.thumbnail_url || '',
        thumbnailUrl: creative.thumbnail_url || '',
        destinationUrl: extractDestinationUrl(entity),
        landingUrl: extractDestinationUrl(entity),
        updatedAt: now,
      }, { merge: true });
    });
  });

  await commitInChunks(db, writes);

  // Recoverable, atomic archive + removal, scoped to the synchronized account.
  // A concurrently modified record fails the precondition instead of being lost.
  const archiveRef = db.collection(`${skyadsBase(companyId)}/entity_cache_archive`);
  for (let i = 0; i < obsolete.length; i += BATCH / 2) {
    const batch = db.batch();
    for (const doc of obsolete.slice(i, i + BATCH / 2)) {
      batch.set(archiveRef.doc(doc.id), {
        ...doc.data(), archivedAt: now, archiveReason: 'absent_from_complete_meta_snapshot',
      });
      batch.delete(doc.ref, { lastUpdateTime: doc.updateTime });
    }
    await batch.commit();
  }

  await db.collection(`${skyadsBase(companyId)}/ad_accounts`).doc(creds.docId).update({
    defaultObjective: accountDefaultObjective,
    updatedAt: now,
  });

  const today = now.split('T')[0];
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  const pulled = await pullInsightsForAccount(
    companyId,
    creds,
    sevenDaysAgo,
    today,
    ['campaign', 'adset', 'ad'],
  );
  if (pulled.error) console.error('Failed to fetch initial insights:', pulled.error);
  invalidatePrefix(cacheKey('skyads-metrics', companyId));
  invalidatePrefix(cacheKey('skyads-agent', companyId));

  await accountRef.update({
    lastSyncAt: now,
    lastSyncAttemptAt: now,
    syncStatus: pulled.error ? 'partial' : 'success',
    status: 'connected',
    lastSyncError: pulled.error ? 'Meta insights sync was partially unsuccessful' : null,
  });

  await emitAuditEvent({
    companyId, adAccountId: creds.accountId,
    eventType: pulled.error ? 'sync_error' : 'sync_complete',
    severity: pulled.error ? 'warning' : 'info',
    message: `Manual sync: ${campaigns.length}C/${adsets.length}AS/${ads.length}A (objective: ${accountDefaultObjective})`,
    ...(pulled.error ? { details: { insightsError: pulled.error } } : {}),
  });

  return {
    accountId: creds.accountId,
    docId: creds.docId,
    counts: { campaigns: campaigns.length, adsets: adsets.length, ads: ads.length },
    defaultObjective: accountDefaultObjective,
    insightsWritten: pulled.written,
    error: pulled.error,
  };
}
