/**
 * Estrutura Digital Ads OAuth Routes (Meta Ads) — Official Integration
 *
 * GET  /api/v1/skyads/meta/auth-url                        → Generate OAuth URL with CSRF
 * GET  /api/v1/skyads/meta/callback                        → Exchange code, store token, redirect browser
 * POST /api/v1/skyads/meta/disconnect                      → Revoke + disconnect account
 * GET  /api/v1/skyads/meta/businesses                      → List user's Business Managers
 * GET  /api/v1/skyads/meta/businesses/:businessId/ad-accounts → List BM's ad accounts
 * GET  /api/v1/skyads/meta/me/adaccounts                   → Fallback: list user's direct ad accounts
 * POST /api/v1/skyads/accounts/connect-selected             → Batch connect selected ad accounts
 * GET  /api/v1/skyads/admin/status                         → Per-account health status
 */

import { Router, Request, Response } from 'express';
import * as crypto from 'crypto';
import { getDb } from '../../../config/firebase';
import { authMiddleware } from '../../../middleware/auth';
import {
  getAuthUrl, exchangeCodeForToken, getLongLivedToken, revokeToken,
  validateToken, getAdAccount, listAdAccounts, listBusinesses, listBusinessAdAccounts,
  encryptToken, decryptToken,
} from '../../../services/meta-ads-enhanced';
import { emitAuditEvent } from '../../../services/skyads-audit';

const router = Router();

const skyadsBase = (companyId: string) => `companies/${companyId}/skyads/data`;

// ─── Helper: get latest valid token for company ────────────────────
async function getCompanyToken(companyId: string): Promise<string | null> {
  const db = getDb();
  const snap = await db.collection(`${skyadsBase(companyId)}/meta_tokens`)
    .orderBy('createdAt', 'desc').limit(1).get();
  if (snap.empty) return null;
  const doc = snap.docs[0].data();
  if (doc.tokenExpiresAt && new Date(doc.tokenExpiresAt).getTime() < Date.now()) return null;
  return decryptToken(doc.encryptedToken);
}

// ════════════════════════════════════════════════════════════════════
// ETAPA 1 — OAuth
// ════════════════════════════════════════════════════════════════════

// GET /meta/auth-url (Protected)
router.get('/meta/auth-url', authMiddleware(['admin', 'superadmin']), async (req: Request, res: Response) => {
  try {
    const appId = process.env.META_APP_ID;
    const redirectUri = process.env.META_REDIRECT_URI;
    
    if (!appId || !redirectUri || !process.env.META_APP_SECRET) {
      console.error('Meta App Configuration Missing: META_APP_ID or META_REDIRECT_URI not set');
      return res.status(503).json({ 
        error: 'Configure META_APP_ID, META_APP_SECRET e META_REDIRECT_URI desta instalação.' 
      });
    }

    const companyId = req.companyId!;
    const userId = req.user?.id;
    const nonce = crypto.randomBytes(16).toString('hex');

    // Save CSRF nonce in Firestore (TTL ~10min, validated on callback)
    const db = getDb();
    await db.collection(`${skyadsBase(companyId)}/oauth_states`).doc(nonce).set({
      companyId,
      userId,
      createdAt: new Date().toISOString(),
    });

    const state = Buffer.from(JSON.stringify({ companyId, userId, nonce })).toString('base64');
    const url = getAuthUrl(appId, redirectUri, state);
    res.json({ url });
  } catch (error) {
    console.error('Meta auth URL error:', error);
    res.status(500).json({ error: 'Failed to generate auth URL' });
  }
});

// GET /meta/callback — exchange code, store token server-side, redirect browser (PUBLIC)
router.get('/meta/callback', async (req: Request, res: Response) => {
  const frontendBase = process.env.FRONTEND_URL || 'http://localhost:5173';
  const errorRedirect = (msg: string) => res.redirect(`${frontendBase}/admin/skyads/accounts?error=${encodeURIComponent(msg)}`);

  try {
    const { code, state } = req.query;
    if (!code || !state) return errorRedirect('Missing code or state');

    // Parse & validate CSRF state
    let parsed: { companyId: string; userId: string; nonce: string };
    try {
      parsed = JSON.parse(Buffer.from(state as string, 'base64').toString('utf8'));
    } catch {
      return errorRedirect('Invalid state parameter');
    }

    const { companyId, userId, nonce } = parsed;
    if (!companyId || !nonce) return errorRedirect('Invalid state content');

    const db = getDb();
    const nonceRef = db.collection(`${skyadsBase(companyId)}/oauth_states`).doc(nonce);
    const nonceDoc = await nonceRef.get();
    if (!nonceDoc.exists) return errorRedirect('CSRF validation failed — state expired or invalid');

    // Delete nonce (one-time use)
    await nonceRef.delete();

    // Check if nonce is older than 10 minutes
    const nonceData = nonceDoc.data()!;
    if (new Date(nonceData.createdAt).getTime() < Date.now() - 10 * 60 * 1000) {
      return errorRedirect('OAuth state expired');
    }

    const appId = process.env.META_APP_ID!;
    const appSecret = process.env.META_APP_SECRET!;
    const redirectUri = process.env.META_REDIRECT_URI!;

    // Exchange code → short-lived → long-lived
    const tokenData = await exchangeCodeForToken(code as string, appId, appSecret, redirectUri);
    const longLived = await getLongLivedToken(tokenData.access_token, appId, appSecret);

    // Validate token & get scopes/expiration
    const validation = await validateToken(longLived.access_token);

    // Store encrypted token in Firestore — NEVER returned to frontend
    const tokenDoc = {
      encryptedToken: encryptToken(longLived.access_token),
      tokenExpiresAt: validation.expiresAt
        ? new Date(validation.expiresAt).toISOString()
        : new Date(Date.now() + (longLived.expires_in || 5184000) * 1000).toISOString(),
      tokenType: 'user' as const,
      userId: userId || null,
      scopes: validation.scopes || [],
      platform: 'meta',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await db.collection(`${skyadsBase(companyId)}/meta_tokens`).add(tokenDoc);

    await emitAuditEvent({
      companyId,
      eventType: 'oauth_connected',
      severity: 'info',
      message: `OAuth completed successfully. Scopes: ${(validation.scopes || []).join(', ')}`,
      userId,
    });

    // Redirect browser back to accounts page
    res.redirect(`${frontendBase}/admin/skyads/accounts?connected=1`);
  } catch (error: any) {
    console.error('Meta callback error:', error);
    try {
      const parsed = JSON.parse(Buffer.from((req.query.state as string) || '', 'base64').toString('utf8'));
      await emitAuditEvent({
        companyId: parsed.companyId,
        eventType: 'oauth_error',
        severity: 'critical',
        message: `OAuth callback failed: ${error.message}`,
        userId: parsed.userId,
      });
    } catch { /* best-effort audit */ }
    // Pass the actual error message to the frontend for debugging
    errorRedirect(`OAuth failed: ${error.message || 'Unknown error'}`);
  }
});

// POST /meta/disconnect — revoke token and mark account as disconnected
router.post('/meta/disconnect', authMiddleware(['admin', 'superadmin']), async (req: Request, res: Response) => {
  try {
    const companyId = req.companyId!;
    const { accountDocId } = req.body;
    if (!accountDocId) return res.status(400).json({ error: 'accountDocId is required' });

    const db = getDb();
    const accountRef = db.collection(`${skyadsBase(companyId)}/ad_accounts`).doc(accountDocId);
    const accountDoc = await accountRef.get();
    if (!accountDoc.exists) return res.status(404).json({ error: 'Account not found' });

    const data = accountDoc.data()!;

    // Best-effort revoke via tokenRef
    try {
      if (data.tokenRef) {
        const tokenDoc = await db.collection(`${skyadsBase(companyId)}/meta_tokens`).doc(data.tokenRef).get();
        if (tokenDoc.exists) {
          const token = decryptToken(tokenDoc.data()!.encryptedToken);
          if (token) await revokeToken(token);
        }
      }
    } catch { /* best-effort */ }

    await accountRef.update({
      status: 'disconnected',
      disconnectedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    await emitAuditEvent({
      companyId,
      adAccountId: data.accountId,
      eventType: 'oauth_disconnected',
      severity: 'info',
      message: `Ad account ${data.name} disconnected by user.`,
      userId: req.user?.id,
    });

    res.json({ success: true });
  } catch (error) {
    console.error('Meta disconnect error:', error);
    res.status(500).json({ error: 'Failed to disconnect' });
  }
});

// ════════════════════════════════════════════════════════════════════
// ETAPA 2 — Descoberta de ativos (BMs + Ad Accounts)
// ════════════════════════════════════════════════════════════════════

// GET /meta/businesses — list all BMs accessible by the user
router.get('/meta/businesses', authMiddleware(['admin', 'superadmin']), async (req: Request, res: Response) => {
  try {
    const companyId = req.companyId!;
    const token = await getCompanyToken(companyId);
    if (!token) return res.status(401).json({ error: 'No valid Meta token. Please connect via OAuth first.' });

    const result = await listBusinesses(token);
    res.json({ data: result.data || [] });
  } catch (error: any) {
    console.error('List businesses error:', error);
    res.status(500).json({ error: error.message || 'Failed to list businesses' });
  }
});

// GET /meta/businesses/:businessId/ad-accounts — list ad accounts of a BM
router.get('/meta/businesses/:businessId/ad-accounts', authMiddleware(['admin', 'superadmin']), async (req: Request, res: Response) => {
  try {
    const companyId = req.companyId!;
    const { businessId } = req.params;
    const token = await getCompanyToken(companyId);
    if (!token) return res.status(401).json({ error: 'No valid Meta token.' });

    const result = await listBusinessAdAccounts(businessId, token);
    const accounts = (result.data || []).map((a: any) => ({
      accountId: a.id?.replace('act_', ''),
      name: a.name,
      currency: a.currency,
      timezone: a.timezone_name,
      accountStatus: a.account_status,
      businessName: a.business_name,
    }));
    res.json({ data: accounts });
  } catch (error: any) {
    console.error('List BM ad accounts error:', error);
    res.status(500).json({ error: error.message || 'Failed to list ad accounts' });
  }
});

// GET /meta/me/adaccounts — fallback: list direct user ad accounts
router.get('/meta/me/adaccounts', authMiddleware(['admin', 'superadmin']), async (req: Request, res: Response) => {
  try {
    const companyId = req.companyId!;
    const token = await getCompanyToken(companyId);
    if (!token) return res.status(401).json({ error: 'No valid Meta token.' });

    const result = await listAdAccounts(token);
    const accounts = (result.data || []).map((a: any) => ({
      accountId: a.id?.replace('act_', ''),
      name: a.name,
      currency: a.currency,
      timezone: a.timezone_name,
      accountStatus: a.account_status,
    }));
    res.json({ data: accounts });
  } catch (error: any) {
    console.error('List me/adaccounts error:', error);
    res.status(500).json({ error: error.message || 'Failed to list ad accounts' });
  }
});

// ════════════════════════════════════════════════════════════════════
// ETAPA 3 — Conectar contas selecionadas em lote
// ════════════════════════════════════════════════════════════════════

// POST /accounts/connect-selected
router.post('/accounts/connect-selected', authMiddleware(['admin', 'superadmin']), async (req: Request, res: Response) => {
  try {
    const companyId = req.companyId!;
    const { accounts } = req.body;
    if (!accounts || !Array.isArray(accounts) || accounts.length === 0) {
      return res.status(400).json({ error: 'accounts array is required' });
    }

    const db = getDb();

    // Get latest token ref
    const tokenSnap = await db.collection(`${skyadsBase(companyId)}/meta_tokens`)
      .orderBy('createdAt', 'desc').limit(1).get();
    if (tokenSnap.empty) return res.status(400).json({ error: 'No Meta token found. Connect via OAuth first.' });

    const tokenDocId = tokenSnap.docs[0].id;
    const tokenData = tokenSnap.docs[0].data();
    if (tokenData.tokenExpiresAt && Date.parse(tokenData.tokenExpiresAt) <= Date.now()) {
      return res.status(401).json({ error: 'Conecte sua conta da Meta novamente.' });
    }
    const token = decryptToken(tokenData.encryptedToken);
    const requested = [...new Set<string>(accounts.map(account => String(account?.accountId || '').replace(/^act_/, '')))];
    if (requested.length > 50 || requested.some(id => !/^\d{5,30}$/.test(id))) {
      return res.status(400).json({ error: 'Selecione até 50 contas de anúncios válidas.' });
    }
    const authorizedAccounts = await Promise.all(requested.map(async accountId => {
      const info = await getAdAccount(accountId, token);
      return { accountId, name: info.name, currency: info.currency, timezone: info.timezone_name, businessId: null };
    }));
    const adAccountsColl = db.collection(`${skyadsBase(companyId)}/ad_accounts`);

    const results: any[] = [];

    for (const acc of authorizedAccounts) {
      if (!acc.accountId || !acc.name) continue;

      // Check if already exists
      const existing = await adAccountsColl.where('accountId', '==', acc.accountId).limit(1).get();
      if (!existing.empty) {
        // Update existing to reconnected
        const existingDoc = existing.docs[0];
        await existingDoc.ref.update({
          status: 'connected',
          tokenRef: tokenDocId,
          tokenExpiresAt: tokenData.tokenExpiresAt,
          businessId: acc.businessId || null,
          updatedAt: new Date().toISOString(),
        });
        results.push({ id: existingDoc.id, accountId: acc.accountId, action: 'reconnected' });
        continue;
      }

      const docData = {
        platform: 'meta',
        businessId: acc.businessId || null,
        accountId: acc.accountId,
        name: acc.name,
        status: 'connected',
        tokenRef: tokenDocId,
        tokenExpiresAt: tokenData.tokenExpiresAt,
        currency: acc.currency || 'BRL',
        timezone: acc.timezone || 'America/Sao_Paulo',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const docRef = await adAccountsColl.add(docData);
      results.push({ id: docRef.id, accountId: acc.accountId, action: 'created' });

      await emitAuditEvent({
        companyId,
        adAccountId: acc.accountId,
        eventType: 'oauth_connected',
        severity: 'info',
        message: `Ad account ${acc.name} connected via OAuth.`,
        userId: req.user?.id,
      });
    }

    // Auto-trigger sync for each connected account (fire-and-forget)
    for (const result of results) {
      if (result.accountId) {
        // Fire-and-forget background sync
        (async () => {
          try {
            const { getEntities, getInsights } = await import('../../../services/meta-ads-enhanced');
            const accountId = result.accountId;
            const skyRef = db.collection(`${skyadsBase(companyId)}/entity_cache`);
            const metricsRef = db.collection(`${skyadsBase(companyId)}/metrics_cache`);

            const [campRes, asRes, adRes] = await Promise.all([
              getEntities(accountId, 'campaign', token),
              getEntities(accountId, 'adset', token),
              getEntities(accountId, 'ad', token),
            ]);

            const allEntities = [
              ...(campRes?.data || []).map((e: any) => ({ ...e, level: 'campaign', parentId: null })),
              ...(asRes?.data || []).map((e: any) => ({ ...e, level: 'adset', parentId: e.campaign_id })),
              ...(adRes?.data || []).map((e: any) => ({ ...e, level: 'ad', parentId: e.adset_id })),
            ];

            for (let i = 0; i < allEntities.length; i += 400) {
              const batch = db.batch();
              for (const entity of allEntities.slice(i, i + 400)) {
                batch.set(skyRef.doc(`${entity.level}_${entity.id}`), {
                  adAccountId: accountId, externalId: entity.id, name: entity.name,
                  status: entity.status, level: entity.level, parentId: entity.parentId,
                  dailyBudget: entity.daily_budget ? Number(entity.daily_budget) / 100 : 0,
                  lifetimeBudget: entity.lifetime_budget ? Number(entity.lifetime_budget) / 100 : 0,
                  objective: entity.objective || '', bidStrategy: entity.bid_strategy || '',
                  optimizationGoal: entity.optimization_goal || '',
                  creativePreview: entity.creative?.thumbnail_url || '',
                  metadata: entity, lastSyncAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
                }, { merge: true });
              }
              await batch.commit();
            }

            // Insights last 7 days
            const now = new Date();
            const since = new Date(now.getTime() - 7 * 86400000).toISOString().split('T')[0];
            const until = now.toISOString().split('T')[0];
            for (const level of ['campaign', 'adset', 'ad']) {
              try {
                const iRes = await getInsights(accountId, token, since, until, level);
                for (let i = 0; i < (iRes?.data || []).length; i += 400) {
                  const batch = db.batch();
                  for (const ins of (iRes.data || []).slice(i, i + 400)) {
                    const eId = ins[`${level}_id`] || ins.campaign_id;
                    const conversions = (ins.actions || []).reduce((s: number, a: any) =>
                      ['purchase', 'complete_registration', 'lead'].includes(a.action_type) ? s + Number(a.value) : s, 0);
                    const impressions = +ins.impressions || 0;
                    const clicks = +ins.clicks || 0;
                    const spend = +ins.spend || 0;
                    const cpc = +ins.cpc || 0;
                    const cpm = +ins.cpm || 0;
                    const ctr = +ins.ctr || 0;

                    batch.set(metricsRef.doc(`${level}_${eId}_${ins.date_start}`), {
                      adAccountId: accountId,
                      level,
                      date: ins.date_start,
                      entityId: eId,
                      impressions,
                      clicks,
                      spend,
                      conversions,
                      cpc,
                      cpm,
                      ctr,
                      metrics: { impressions, clicks, spend, conversions, cpc, cpm, ctr },
                      fetchedAt: new Date().toISOString(),
                    }, { merge: true });
                  }
                  await batch.commit();
                }
              } catch { /* ignore */ }
            }

            // Update lastSyncAt
            const accQ = await db.collection(`${skyadsBase(companyId)}/ad_accounts`)
              .where('accountId', '==', accountId).limit(1).get();
            if (!accQ.empty) await accQ.docs[0].ref.update({ lastSyncAt: new Date().toISOString(), syncStatus: 'success' });
            console.log(`Auto-sync complete for ${accountId}`);
          } catch (syncErr) {
            console.warn(`Auto-sync failed for ${result.accountId}:`, syncErr);
          }
        })();
      }
    }

    res.status(201).json({ data: results });
  } catch (error) {
    console.error('Connect selected accounts error:', error);
    res.status(500).json({ error: 'Failed to connect accounts' });
  }
});

// ════════════════════════════════════════════════════════════════════
// Admin Status (unchanged)
// ════════════════════════════════════════════════════════════════════

// GET /admin/status — per-account health status (for admin dashboard)
router.get('/admin/status', authMiddleware(['admin', 'superadmin']), async (req: Request, res: Response) => {
  try {
    const companyId = req.companyId!;
    const db = getDb();
    const accountsSnap = await db.collection(`${skyadsBase(companyId)}/ad_accounts`).get();

    const statuses = await Promise.all(accountsSnap.docs.map(async (doc) => {
      const data = doc.data();
      const tokenOk = data.status === 'connected' || data.status === 'active';
      const tokenExpired = data.tokenExpiresAt ? new Date(data.tokenExpiresAt).getTime() < Date.now() : false;

      let recentErrors = 0;
      try {
        const errSnap = await db.collection(`${skyadsBase(companyId)}/audit_log`)
          .where('adAccountId', '==', data.accountId)
          .where('severity', 'in', ['warning', 'critical'])
          .orderBy('createdAt', 'desc').limit(10).get();
        recentErrors = errSnap.size;
      } catch { /* index might not exist yet */ }

      return {
        id: doc.id,
        accountId: data.accountId,
        name: data.name,
        status: tokenExpired ? 'error' : data.status,
        tokenOk: tokenOk && !tokenExpired,
        tokenExpired,
        lastSyncAt: data.lastSyncAt || null,
        recentErrors,
      };
    }));

    res.json({ data: statuses });
  } catch (error) {
    console.error('Admin status error:', error);
    res.status(500).json({ error: 'Failed to fetch status' });
  }
});

export default router;
