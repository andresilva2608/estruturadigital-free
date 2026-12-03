import { getDb } from '../config/firebase';
import * as metaAds from './meta-ads-enhanced';
import { cacheKey, getOrSet } from '../utils/ttl-cache';

export function skyadsBase(companyId: string) {
  return `companies/${companyId}/skyads/data`;
}

export function stripActPrefix(accountId: string): string {
  return String(accountId || '').replace(/^act_/, '');
}

export function singleSummaryCurrency(accounts: Array<{ currency?: string }>): string | null {
  const currencies = new Set(accounts.map(account => String(account.currency || '').toUpperCase()));
  if (currencies.size > 1 || (accounts.length > 1 && currencies.has(''))) {
    const error: any = new Error('Contas com moedas diferentes ou desconhecidas: selecione uma conta para consultar valores monetários');
    error.code = 'mixed_currency';
    throw error;
  }
  return [...currencies][0] || null;
}

export async function summaryCurrency(companyId: string, accountId?: string) {
  return getOrSet(cacheKey('skyads-agent', companyId, 'currencies', accountId || 'all'), 60_000, async () => {
    const col = getDb().collection(`${skyadsBase(companyId)}/ad_accounts`);
    const wanted = accountId && accountId !== 'all' ? stripActPrefix(accountId) : undefined;
    const snap = await (wanted ? col.where('accountId', 'in', [wanted, `act_${wanted}`]).limit(2) : col.limit(50)).get();
    if (!wanted && snap.size >= 50) throw new Error('Selecione uma conta: limite da consolidação atingido');
    return singleSummaryCurrency(snap.docs.map(doc => doc.data()));
  });
}

export function resolveDateRange(dateRange?: string): { since: string; until: string } {
  const now = new Date();
  const iso = (d: Date) => d.toISOString().split('T')[0];
  const until = iso(now);
  const key = (dateRange || '7d').toLowerCase();

  if (key === 'today') return { since: until, until };
  if (key === 'yesterday') {
    const y = new Date(now.getTime() - 86400000);
    const s = iso(y);
    return { since: s, until: s };
  }
  if (key === '14d') {
    return { since: iso(new Date(now.getTime() - 14 * 86400000)), until };
  }
  if (key === '30d') {
    return { since: iso(new Date(now.getTime() - 30 * 86400000)), until };
  }
  // Meta "maximum" ~37 meses; capamos em 90d no cache p/ não varrer metrics_cache sem teto.
  if (key === 'lifetime' || key === 'maximum') {
    return { since: iso(new Date(now.getTime() - 90 * 86400000)), until };
  }
  if (key === 'this_month') {
    return { since: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`, until };
  }
  if (key === 'last_month') {
    const firstThis = new Date(now.getFullYear(), now.getMonth(), 1);
    const firstLast = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastLast = new Date(firstThis.getTime() - 86400000);
    return { since: iso(firstLast), until: iso(lastLast) };
  }
  return { since: iso(new Date(now.getTime() - 7 * 86400000)), until };
}

export type EstruturaDigitalAdsMetricsTotals = {
  spend: number;
  impressions: number;
  clicks: number;
  conversions: number;
  purchases: number;
  leads: number;
  landingPageViews: number;
  initiate_checkout: number;
  conversations: number;
  reach: number;
  engagement: number;
  purchaseValue: number;
  rows: number;
};

export function emptyMetricsTotals(): EstruturaDigitalAdsMetricsTotals {
  return {
    spend: 0, impressions: 0, clicks: 0, conversions: 0, purchases: 0, leads: 0,
    landingPageViews: 0, initiate_checkout: 0, conversations: 0, reach: 0,
    engagement: 0, purchaseValue: 0, rows: 0,
  };
}

export function accumulateMetricsDoc(totals: EstruturaDigitalAdsMetricsTotals, m: any) {
  const nested = m?.metrics || {};
  totals.spend += Number(m.spend ?? nested.spend ?? 0);
  totals.impressions += Number(m.impressions ?? nested.impressions ?? 0);
  totals.clicks += Number(m.clicks ?? nested.clicks ?? 0);
  totals.conversions += Number(m.conversions ?? nested.conversions ?? 0);
  totals.purchases += Number(m.purchases ?? nested.purchases ?? 0);
  totals.leads += Number(m.leads ?? nested.leads ?? 0);
  totals.landingPageViews += Number(m.landingPageViews ?? nested.landingPageViews ?? 0);
  totals.initiate_checkout += Number(m.initiate_checkout ?? nested.initiate_checkout ?? 0);
  totals.conversations += Number(m.conversations ?? nested.conversations ?? 0);
  totals.reach += Number(m.reach ?? nested.reach ?? 0);
  totals.engagement += Number(m.engagement ?? nested.engagement ?? 0);
  totals.purchaseValue += Number(m.purchaseValue ?? nested.purchaseValue ?? 0);
  totals.rows += 1;
}

export function parseInsightRow(row: any) {
  const actions = row.actions || [];
  const actionValues = row.action_values || [];
  const findAction = (...types: string[]) => {
    const hit = actions.find((a: any) => types.includes(a.action_type));
    return Number(hit?.value || 0);
  };
  const findValue = (...types: string[]) => {
    const hit = actionValues.find((a: any) => types.includes(a.action_type));
    return Number(hit?.value || 0);
  };

  const purchases = findAction('purchase', 'omni_purchase', 'offsite_conversion.fb_pixel_purchase');
  const leads = findAction('lead', 'leadgen_grouped', 'offsite_conversion.fb_pixel_lead', 'onsite_conversion.lead_grouped');
  const landingPageViews = findAction('landing_page_view', 'omni_landing_page_view');
  const initiateCheckout = findAction('initiate_checkout', 'omni_initiated_checkout', 'offsite_conversion.fb_pixel_initiate_checkout');
  const conversations = findAction(
    'onsite_conversion.messaging_conversation_started_7d',
    'onsite_conversion.messaging_first_reply',
  );
  const engagement = findAction('post_engagement', 'page_engagement');
  const purchaseValue = findValue('purchase', 'omni_purchase', 'offsite_conversion.fb_pixel_purchase');

  return {
    spend: Number(row.spend || 0),
    impressions: Number(row.impressions || 0),
    clicks: Number(row.clicks || 0),
    reach: Number(row.reach || 0),
    cpc: Number(row.cpc || 0),
    cpm: Number(row.cpm || 0),
    ctr: Number(row.ctr || 0),
    purchases,
    leads,
    conversions: purchases + leads,
    landingPageViews,
    initiate_checkout: initiateCheckout,
    conversations,
    engagement,
    purchaseValue,
    conversionValue: purchaseValue,
  };
}

export async function getAccountToken(
  companyId: string,
  accountDocOrMetaId: string,
): Promise<{ token: string; accountId: string; docId: string } | null> {
  const db = getDb();
  const col = db.collection(`${skyadsBase(companyId)}/ad_accounts`);
  let doc = await col.doc(accountDocOrMetaId).get();
  if (!doc.exists) {
    const byMeta = await col.where('accountId', '==', stripActPrefix(accountDocOrMetaId)).limit(1).get();
    if (byMeta.empty) {
      const withAct = await col.where('accountId', '==', accountDocOrMetaId).limit(1).get();
      if (withAct.empty) return null;
      doc = withAct.docs[0];
    } else {
      doc = byMeta.docs[0];
    }
  }
  const data = doc.data()!;
  const accountId = stripActPrefix(data.accountId || '');

  if (data.tokenRef) {
    try {
      const tokenDoc = await db.collection(`${skyadsBase(companyId)}/meta_tokens`).doc(data.tokenRef).get();
      if (tokenDoc.exists) {
        const decrypted = metaAds.decryptToken(tokenDoc.data()!.encryptedToken);
        if (decrypted) return { token: decrypted, accountId, docId: doc.id };
      }
    } catch (err) {
      console.warn('Estrutura Digital Ads tokenRef decrypt failed, trying plaintext fallback', err);
    }
  }
  if (data.accessToken) {
    return { token: data.accessToken, accountId, docId: doc.id };
  }

  // Last company token (OAuth stores tokens separately)
  try {
    const snap = await db.collection(`${skyadsBase(companyId)}/meta_tokens`)
      .orderBy('createdAt', 'desc').limit(1).get();
    if (!snap.empty) {
      const decrypted = metaAds.decryptToken(snap.docs[0].data().encryptedToken);
      if (decrypted) return { token: decrypted, accountId, docId: doc.id };
    }
  } catch { /* ignore */ }

  return null;
}

export async function writeMetricsCache(
  companyId: string,
  accountId: string,
  level: string,
  rows: any[],
) {
  const db = getDb();
  const metricsRef = db.collection(`${skyadsBase(companyId)}/metrics_cache`);
  const BATCH = 400;
  const parsedRows = rows.map((row) => {
    const entityId = row[`${level}_id`] || row.campaign_id;
    const date = row.date_start || row.date;
    const parsed = parseInsightRow(row);
    return { entityId, date, parsed };
  }).filter((r) => r.entityId && r.date);

  for (let i = 0; i < parsedRows.length; i += BATCH) {
    const batch = db.batch();
    for (const { entityId, date, parsed } of parsedRows.slice(i, i + BATCH)) {
      batch.set(metricsRef.doc(`${level}_${entityId}_${date}`), {
        adAccountId: stripActPrefix(accountId),
        level,
        date,
        entityId,
        ...parsed,
        metrics: parsed,
        fetchedAt: new Date().toISOString(),
      }, { merge: true });
    }
    await batch.commit();
  }
  return parsedRows.length;
}

export async function pullInsightsForAccount(
  companyId: string,
  creds: { token: string; accountId: string },
  since: string,
  until: string,
  levels: Array<'campaign' | 'adset' | 'ad'> = ['campaign'],
): Promise<{ written: number; error?: string }> {
  let written = 0;
  try {
    for (const level of levels) {
      const insights = await metaAds.getInsights(stripActPrefix(creds.accountId), creds.token, since, until, level);
      const rows = insights?.data || [];
      written += await writeMetricsCache(companyId, creds.accountId, level, rows);
      await getDb().collection(`${skyadsBase(companyId)}/insights_sync`)
        .doc(insightsCoverageKey(creds.accountId, level, since, until))
        .set({ since, until, completed: true, fetchedAt: new Date().toISOString(), rows: rows.length });
    }
    return { written };
  } catch (err: any) {
    console.error('Estrutura Digital Ads pullInsights failed:', err?.message || err);
    return { written, error: err?.message || 'Meta insights error' };
  }
}

const METRICS_SCAN_CAP = 5000;

export function insightsCoverageKey(accountId: string, level: string, since: string, until: string) {
  return `${stripActPrefix(accountId)}_${level}_${since}_${until}`;
}

export function hasFreshInsightsCoverage(coverage: any, since: string, until: string, now = Date.now()) {
  const fetchedAt = Date.parse(coverage?.fetchedAt || '');
  return coverage?.completed === true && coverage.since === since && coverage.until === until
    && Number.isFinite(fetchedAt) && fetchedAt <= now && now - fetchedAt < 300_000;
}

function metricsQuery(companyId: string, since: string, until: string, accountId?: string, level?: string) {
  let query: FirebaseFirestore.Query = getDb().collection(`${skyadsBase(companyId)}/metrics_cache`)
    .where('date', '>=', since).where('date', '<=', until);
  if (level) query = query.where('level', '==', level);
  if (accountId && accountId !== 'all') {
    const id = stripActPrefix(accountId);
    query = query.where('adAccountId', 'in', [id, `act_${id}`]);
  }
  return query.limit(METRICS_SCAN_CAP);
}

export async function readMetricsCache(
  companyId: string,
  since: string,
  until: string,
  accountId?: string,
  level = 'campaign',
  daily?: Map<string, { spend: number; clicks: number }>,
) {
  const snap = await metricsQuery(companyId, since, until, accountId, level).get();
  if (snap.size >= METRICS_SCAN_CAP) throw new Error('Metrics scan limit reached; narrow the account or date range');

  const wanted = accountId && accountId !== 'all' ? stripActPrefix(accountId) : null;
  const totals = emptyMetricsTotals();

  for (const doc of snap.docs) {
    const m = doc.data() as any;
    if (m.level && m.level !== level) continue;
    if (wanted && stripActPrefix(m.adAccountId || '') !== wanted) continue;
    accumulateMetricsDoc(totals, m);
    if (daily && typeof m.date === 'string') {
      const row = daily.get(m.date) || { spend: 0, clicks: 0 };
      row.spend += Number(m.spend ?? m.metrics?.spend) || 0;
      row.clicks += Number(m.clicks ?? m.metrics?.clicks) || 0;
      daily.set(m.date, row);
    }
  }
  return totals;
}

/** Agrega metrics_cache por entityId no intervalo (1 query, sem N+1). */
export async function readMetricsByEntity(
  companyId: string,
  since: string,
  until: string,
  opts: { accountId?: string; level?: string } = {},
): Promise<{ byEntity: Record<string, EstruturaDigitalAdsMetricsTotals>; capped: boolean }> {
  const db = getDb();
  const snap = await metricsQuery(companyId, since, until, opts.accountId, opts.level).get();

  const wanted = opts.accountId && opts.accountId !== 'all' ? stripActPrefix(opts.accountId) : null;
  const level = opts.level;
  const byEntity: Record<string, EstruturaDigitalAdsMetricsTotals> = {};

  for (const doc of snap.docs) {
    const m = doc.data() as any;
    if (level && m.level && m.level !== level) continue;
    if (wanted && stripActPrefix(m.adAccountId || '') !== wanted) continue;
    const entityId = String(m.entityId || '');
    if (!entityId) continue;
    if (!byEntity[entityId]) byEntity[entityId] = emptyMetricsTotals();
    accumulateMetricsDoc(byEntity[entityId], m);
  }

  return { byEntity, capped: snap.size >= METRICS_SCAN_CAP };
}

export async function ensureInsightsForCompany(
  companyId: string,
  accountId: string | undefined,
  since: string,
  until: string,
  levels: Array<'campaign' | 'adset' | 'ad'> = ['campaign'],
  forceRefresh = false,
): Promise<{ errors: string[]; source: 'metrics_cache' | 'meta_insights' | 'empty' }> {
  const db = getDb();
  const wanted = accountId && accountId !== 'all' ? stripActPrefix(accountId) : undefined;
  const errors: string[] = [];
  let pulled = false;
  const accountsRef = db.collection(`${skyadsBase(companyId)}/ad_accounts`);
  const accSnap = await (wanted
    ? accountsRef.where('accountId', 'in', [wanted, `act_${wanted}`]).limit(2)
    : accountsRef.limit(50)).get();
  let accounts: FirebaseFirestore.DocumentSnapshot[] = accSnap.docs;
  if (wanted && accounts.length === 0) {
    const byDoc = await accountsRef.doc(accountId!).get();
    if (byDoc.exists) accounts = [byDoc];
  }
  if (!wanted && accounts.length === 50) errors.push('Account scan capped at 50; use an account filter');
  if (wanted && accounts.length === 0) errors.push(`Conta ${wanted} não encontrada`);
  const unique = [...new Map(accounts.map(doc => [stripActPrefix(doc.data()?.accountId), doc])).values()];
  const refs = unique.flatMap(doc => levels.map(level => db.collection(`${skyadsBase(companyId)}/insights_sync`)
    .doc(insightsCoverageKey(doc.data()?.accountId, level, since, until))));
  const coverage = refs.length ? await db.getAll(...refs) : [];
  const coverageById = new Map(coverage.map(doc => [doc.id, doc.data()]));
  const pending = unique.map(doc => ({ doc, levels: levels.filter(level => forceRefresh || !hasFreshInsightsCoverage(
    coverageById.get(insightsCoverageKey(doc.data()?.accountId, level, since, until)), since, until,
  )) })).filter(item => item.levels.length);
  const tokenRefs = [...new Set(pending.map(item => item.doc.data()?.tokenRef).filter(Boolean))]
    .map(id => db.collection(`${skyadsBase(companyId)}/meta_tokens`).doc(id));
  const tokenDocs = tokenRefs.length ? await db.getAll(...tokenRefs) : [];
  const tokens = new Map(tokenDocs.map(doc => [doc.id, doc.data()?.encryptedToken]));

  for (const item of pending) {
    const account = item.doc.data()!;
    const metaId = stripActPrefix(account.accountId);
    try {
      const encrypted = account.tokenRef ? tokens.get(account.tokenRef) : account.accessToken;
      if (!encrypted) throw new Error('Sem token associado à conta; reconecte em Estrutura Digital Ads → Contas');
      const token = metaAds.decryptToken(encrypted);
      const result = await getOrSet(
        cacheKey('skyads-insights-pull', companyId, metaId, since, until, item.levels.join(','), forceRefresh ? Date.now() : 'auto'),
        1000,
        () => pullInsightsForAccount(companyId, { token, accountId: metaId }, since, until, item.levels),
      );
      pulled = true;
      if (result.error) errors.push(`Conta ${metaId}: ${result.error}`);
    } catch (err: any) {
      errors.push(`Conta ${metaId}: ${err?.message || 'Falha ao obter insights'}`);
    }
  }
  const resolvedAccount = wanted && unique.length ? stripActPrefix(unique[0].data()?.accountId) : wanted;
  const metrics = await readMetricsCache(companyId, since, until, resolvedAccount, levels[0] || 'campaign');
  const source = metrics.rows > 0
    ? (pulled ? 'meta_insights' : 'metrics_cache')
    : 'empty';
  return { errors, source };
}
