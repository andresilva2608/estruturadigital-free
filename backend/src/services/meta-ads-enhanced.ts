/**
 * Enhanced Meta Ads Service
 * - Retry with exponential backoff for transient errors
 * - Error categorization
 * - Token encryption helpers
 * - Drift detection utilities
 *
 * Config env vars:
 *   META_APP_ID, META_APP_SECRET, META_REDIRECT_URI
 *   GRAPH_API_VERSION (default v19.0)
 *   META_TOKEN_ENCRYPTION_KEY (32-byte hex for AES-256-GCM)
 */

import * as crypto from 'crypto';

const GRAPH_API_VERSION = process.env.GRAPH_API_VERSION || 'v22.0';
const META_GRAPH_URL = `https://graph.facebook.com/${GRAPH_API_VERSION}`;
const MAX_RETRIES = 3;
const ENCRYPTION_ALGO = 'aes-256-gcm';

// ─── Retry-aware fetch ──────────────────────────────────────────────

interface MetaApiError {
  code: number;
  message: string;
  category: string;
  isTransient: boolean;
}

function isTransient(code: number): boolean {
  // Rate limit (17/4), unknown (1), temporary (2)
  return [1, 2, 4, 17].includes(code);
}

function isDataVolumeError(error: { message?: string }): boolean {
  return /reduce the amount of data/i.test(error.message || '');
}

async function metaFetch(url: string, options: RequestInit = {}, retries = MAX_RETRIES): Promise<any> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const response = await fetch(url, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...options.headers },
    });
    const data: any = await response.json();

    if (response.ok) return data;

    const errorCode = data?.error?.code || 0;
    const errorMsg = data?.error?.message || 'Meta API request failed';

    // If transient and not last attempt, retry with backoff
    // Quota exhaustion needs a later attempt, not three immediate extra calls.
    if (isTransient(errorCode) && ![4, 17].includes(errorCode) && !isDataVolumeError({ message: errorMsg }) && attempt < retries) {
      const delay = Math.pow(2, attempt) * 1000 + Math.random() * 500;
      console.warn(`Meta API transient error (code ${errorCode}), retrying in ${Math.round(delay)}ms...`);
      await new Promise(r => setTimeout(r, delay));
      continue;
    }

    const err: any = new Error(errorMsg);
    err.metaCode = errorCode;
    err.metaSubcode = data?.error?.error_subcode;
    err.metaType = data?.error?.type;
    err.isTransient = isTransient(errorCode);
    throw err;
  }
}

async function metaFetchPages(initialUrl: string, token: string, initialLimit: number): Promise<{ data: any[] }> {
  let url = new URL(initialUrl);
  let limit = initialLimit;
  const all: any[] = [];
  const visited = new Set<string>();
  const deadline = Date.now() + 180_000;

  for (let pageIndex = 0; pageIndex < 2000; pageIndex++) {
    url.searchParams.delete('access_token');
    url.searchParams.set('limit', String(limit));
    const pageKey = new URL(url);
    pageKey.searchParams.delete('limit');
    pageKey.searchParams.sort();
    if (visited.has(pageKey.toString())) throw new Error('Meta pagination repeated a page');

    let page: any;
    for (;;) {
      const remaining = deadline - Date.now();
      if (remaining <= 0) throw new Error('Meta pagination timed out before completion');
      try {
        page = await metaFetch(url.toString(), {
          headers: { Authorization: `Bearer ${token}` },
          signal: AbortSignal.timeout(Math.min(remaining, 30_000)),
          redirect: 'error',
        });
        break;
      } catch (error: any) {
        if (!isDataVolumeError(error) || limit <= 1) throw error;
        limit = Math.max(1, Math.floor(limit / 2));
        url.searchParams.set('limit', String(limit));
      }
    }

    if (!Array.isArray(page?.data)) throw new Error('Meta returned an invalid page');
    all.push(...page.data);
    visited.add(pageKey.toString());
    if (!page.paging?.next) return { data: all };
    const next = new URL(page.paging.next);
    const resourcePath = (value: URL) => value.pathname.replace(/^\/v\d+\.\d+\//, '/').replace(/\/$/, '');
    if (next.origin !== url.origin || resourcePath(next) !== resourcePath(url) || next.username || next.password) {
      throw new Error('Meta returned an unexpected pagination URL');
    }
    url = next;
  }
  throw new Error('Meta pagination exceeded the page limit before completion');
}

// ─── Token Encryption ───────────────────────────────────────────────

function getEncryptionKey(): Buffer {
  const raw = String(process.env.META_TOKEN_ENCRYPTION_KEY || '').trim();
  // Algumas instalações legadas guardaram a chave com texto explicativo ao redor.
  // Buffer.from(texto, 'hex') retornava buffer vazio e habilitava plaintext em silêncio.
  const candidates = raw.match(/\b[0-9a-fA-F]{64}\b/g) || [];
  if (candidates.length !== 1) throw new Error('META_TOKEN_ENCRYPTION_KEY inválida: configure uma chave hexadecimal de 32 bytes');
  return Buffer.from(candidates[0], 'hex');
}

export function encryptToken(token: string): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ENCRYPTION_ALGO, key, iv);
  const encrypted = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptToken(encrypted: string): string {
  if (!encrypted.includes(':')) return encrypted; // not encrypted
  const key = getEncryptionKey();
  const [ivHex, tagHex, dataHex] = encrypted.split(':');
  const decipher = crypto.createDecipheriv(ENCRYPTION_ALGO, key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  return decipher.update(Buffer.from(dataHex, 'hex')).toString('utf8') + decipher.final('utf8');
}

// ─── OAuth ──────────────────────────────────────────────────────────

export function getAuthUrl(appId: string, redirectUri: string, state: string): string {
  const scopes = 'ads_read,business_management';

  return `https://www.facebook.com/${GRAPH_API_VERSION}/dialog/oauth?client_id=${appId}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${scopes}&state=${state}&response_type=code`;
}

export async function exchangeCodeForToken(code: string, appId: string, appSecret: string, redirectUri: string) {
  const url = `${META_GRAPH_URL}/oauth/access_token?client_id=${appId}&redirect_uri=${encodeURIComponent(redirectUri)}&client_secret=${appSecret}&code=${code}`;
  return metaFetch(url);
}

export async function getLongLivedToken(shortToken: string, appId: string, appSecret: string) {
  const url = `${META_GRAPH_URL}/oauth/access_token?grant_type=fb_exchange_token&client_id=${appId}&client_secret=${appSecret}&fb_exchange_token=${shortToken}`;
  return metaFetch(url);
}

export async function revokeToken(token: string): Promise<void> {
  try {
    await metaFetch(`${META_GRAPH_URL}/me/permissions?access_token=${token}`, { method: 'DELETE' });
  } catch { /* best-effort */ }
}

export async function validateToken(token: string): Promise<{ valid: boolean; expiresAt?: number; scopes?: string[] }> {
  try {
    const data = await metaFetch(`${META_GRAPH_URL}/debug_token?input_token=${token}&access_token=${token}`);
    return {
      valid: data.data?.is_valid || false,
      expiresAt: data.data?.expires_at ? data.data.expires_at * 1000 : undefined,
      scopes: data.data?.scopes || [],
    };
  } catch {
    return { valid: false };
  }
}

// ─── Account & Entity operations ────────────────────────────────────

export async function listAdAccounts(token: string) {
  return metaFetch(`${META_GRAPH_URL}/me/adaccounts?fields=id,name,currency,timezone_name,account_status&limit=200&access_token=${token}`);
}

export async function getAdAccount(accountId: string, token: string) {
  const id = String(accountId).replace(/^act_/, '');
  return metaFetch(`${META_GRAPH_URL}/act_${encodeURIComponent(id)}?fields=id,name,currency,timezone_name,account_status&access_token=${token}`);
}

export async function getEntities(accountId: string, level: string, token: string) {
  const fieldsMap: Record<string, string> = {
    campaign: 'id,name,status,objective,daily_budget,lifetime_budget,bid_strategy,buying_type,created_time,updated_time',
    adset: 'id,name,status,campaign_id,daily_budget,lifetime_budget,bid_strategy,optimization_goal,billing_event,targeting,created_time,updated_time',
    ad: 'id,name,status,adset_id,campaign_id,creative{id,name,thumbnail_url,object_story_spec{link_data{link}},asset_feed_spec{link_urls{website_url}},effective_object_story_id},created_time,updated_time',
  };
  const endpoint = level === 'ad' ? 'ads' : level === 'adset' ? 'adsets' : 'campaigns';
  const fields = fieldsMap[level] || fieldsMap.campaign;
  const id = String(accountId).replace(/^act_/, '');
  return metaFetchPages(`${META_GRAPH_URL}/act_${encodeURIComponent(id)}/${endpoint}?fields=${encodeURIComponent(fields)}`, token, 25);
}

export async function getInsights(accountId: string, token: string, since: string, until: string, level = 'campaign') {
  const id = String(accountId).replace(/^act_/, '');
  const fields = [
    'campaign_id', 'campaign_name', 'adset_id', 'ad_id', 'date_start', 'date_stop',
    'impressions', 'clicks', 'inline_link_clicks', 'spend', 'reach', 'actions', 'action_values',
    'cpc', 'cpm', 'ctr', 'cost_per_action_type',
  ].join(',');
  const url = `${META_GRAPH_URL}/act_${encodeURIComponent(id)}/insights?fields=${fields}&time_range=${encodeURIComponent(JSON.stringify({ since, until }))}&level=${encodeURIComponent(level)}&time_increment=1`;
  return metaFetchPages(url, token, 50);
}

export async function setStatus(entityId: string, token: string, status: 'ACTIVE' | 'PAUSED') {
  return metaFetch(`${META_GRAPH_URL}/${entityId}?access_token=${token}`, {
    method: 'POST', body: JSON.stringify({ status }),
  });
}

export async function setBudget(entityId: string, token: string, dailyBudget?: number, lifetimeBudget?: number) {
  const body: Record<string, unknown> = {};
  if (dailyBudget !== undefined) body.daily_budget = Math.round(dailyBudget * 100);
  if (lifetimeBudget !== undefined) body.lifetime_budget = Math.round(lifetimeBudget * 100);
  return metaFetch(`${META_GRAPH_URL}/${entityId}?access_token=${token}`, {
    method: 'POST', body: JSON.stringify(body),
  });
}

export async function renameEntity(entityId: string, token: string, name: string) {
  return metaFetch(`${META_GRAPH_URL}/${entityId}?access_token=${token}`, {
    method: 'POST', body: JSON.stringify({ name }),
  });
}

export async function duplicateEntity(entityId: string, token: string) {
  return metaFetch(`${META_GRAPH_URL}/${entityId}/copies?access_token=${token}`, {
    method: 'POST', body: JSON.stringify({}),
  });
}

// ─── Business Manager Discovery ────────────────────────────────────

export async function listBusinesses(token: string) {
  return metaFetch(
    `${META_GRAPH_URL}/me/businesses?fields=id,name,profile_picture_uri,created_time&limit=200&access_token=${token}`
  );
}

export async function listBusinessAdAccounts(businessId: string, token: string) {
  return metaFetch(
    `${META_GRAPH_URL}/${businessId}/owned_ad_accounts?fields=id,name,currency,timezone_name,account_status,business_name&limit=500&access_token=${token}`
  );
}

// ─── Drift Detection ───────────────────────────────────────────────

export interface DriftChange {
  entityId: string;
  level: string;
  field: string;
  before: any;
  after: any;
}

const DRIFT_FIELDS = ['status', 'name', 'daily_budget'] as const;

export function detectDrift(cached: Record<string, any>, live: Record<string, any>, level: string, entityId: string): DriftChange[] {
  const changes: DriftChange[] = [];
  for (const field of DRIFT_FIELDS) {
    const cachedVal = cached[field === 'daily_budget' ? 'dailyBudget' : field];
    let liveVal = live[field];
    if (field === 'daily_budget' && liveVal) liveVal = Number(liveVal) / 100; // cents to dollars
    if (cachedVal !== undefined && liveVal !== undefined && String(cachedVal) !== String(liveVal)) {
      changes.push({ entityId, level, field, before: cachedVal, after: liveVal });
    }
  }
  return changes;
}

export async function updateEntity(entityId: string, level: string, data: any, token: string) {
  const url = `${META_GRAPH_URL}/${entityId}`;
  
  // Transform camelCase to snake_case for Meta API if needed
  const payload: any = {};
  if (data.name) payload.name = data.name;
  if (data.status) payload.status = data.status;
  if (data.daily_budget) payload.daily_budget = data.daily_budget;
  if (data.lifetime_budget) payload.lifetime_budget = data.lifetime_budget;
  if (data.bid_amount) payload.bid_amount = data.bid_amount;

  return metaFetch(`${url}?access_token=${token}`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
