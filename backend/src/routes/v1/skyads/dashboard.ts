import { Router } from 'express';
import { ensureInsightsForCompany, readCampaignFunnels, readMetricsCache, resolveDateRange, skyadsBase, stripActPrefix, summarizeCampaignFunnels, summaryCurrency } from '../../../services/skyads-insights';
import { getDb } from '../../../config/firebase';
import { getOrSet, cacheKey, invalidatePrefix } from '../../../utils/ttl-cache';

const router = Router();
const supportedRanges = ['today', 'yesterday', '7d', '30d'];

router.get('/metrics', async (req, res) => {
  try {
    const range = String(req.query.dateRange || '7d');
    if (!supportedRanges.includes(range)) return res.status(400).json({ error: 'Período inválido.' });
    const companyId = req.companyId!;
    const refresh = req.query.refresh === '1';
    const { since, until } = resolveDateRange(range);
    const account = req.query.accountId && req.query.accountId !== 'all' ? stripActPrefix(String(req.query.accountId)) : undefined;
    const scope = cacheKey('skyads-free-dashboard', companyId);
    if (refresh) {
      invalidatePrefix(scope);
      invalidatePrefix(cacheKey('skyads-free-campaigns', companyId));
    }
    const summary = await getOrSet(cacheKey('skyads-free-dashboard', companyId, account || 'all', since, until), 60_000, async () => {
      const currency = await summaryCurrency(companyId, account);
      const pull = await ensureInsightsForCompany(companyId, account, since, until, ['campaign'], refresh);
      const days = new Map<string, { spend: number; clicks: number }>();
      const metrics = await readMetricsCache(companyId, since, until, account, 'campaign', days);
      const daily = Array.from(days, ([date, row]) => ({ date, ...row })).sort((a, b) => a.date.localeCompare(b.date));
      return {
        currency,
        daily,
        kpis: { spend: metrics.spend, clicks: metrics.clicks, impressions: metrics.impressions, purchases: metrics.purchases },
        warning: pull.errors.length > 0,
        source: metrics.rows > 0 ? 'meta_cache' : 'empty',
      };
    });
    res.set('Cache-Control', 'no-store').json(summary);
  } catch (error: any) {
    if (error?.code === 'mixed_currency') return res.status(422).json({ error: 'Selecione uma conta para consultar métricas em uma única moeda.' });
    console.error('Falha no painel de anúncios:', error);
    res.status(500).json({ error: 'Não foi possível carregar as métricas dos anúncios.' });
  }
});

router.get('/campaigns', async (req, res) => {
  try {
    const range = String(req.query.dateRange || '7d');
    if (!supportedRanges.includes(range)) return res.status(400).json({ error: 'Período inválido.' });
    const companyId = req.companyId!;
    const refresh = req.query.refresh === '1';
    const { since, until } = resolveDateRange(range);
    const account = req.query.accountId && req.query.accountId !== 'all' ? stripActPrefix(String(req.query.accountId)) : undefined;
    if (account && !/^\d+$/.test(account)) return res.status(400).json({ error: 'Conta de anúncios inválida.' });
    if (refresh) {
      invalidatePrefix(cacheKey('skyads-free-campaigns', companyId));
      invalidatePrefix(cacheKey('skyads-free-dashboard', companyId));
    }
    const report = await getOrSet(cacheKey('skyads-free-campaigns', companyId, account || 'all', since, until), 60_000, async () => {
      const ref = getDb().collection(`${skyadsBase(companyId)}/ad_accounts`);
      const snapshot = await (account ? ref.where('accountId', 'in', [account, `act_${account}`]).limit(2) : ref.limit(51)).get();
      if (snapshot.size > 50) {
        throw Object.assign(new Error('Selecione uma conta para consultar as campanhas.'), { code: 'campaign_report_limit' });
      }
      const accounts = new Map<string, { name: string; currency: string | null }>();
      for (const doc of snapshot.docs) {
        const data = doc.data();
        const id = stripActPrefix(data.accountId);
        if (!id) continue;
        const value = String(data.currency || '').toUpperCase();
        accounts.set(id, { name: String(data.name || ''), currency: /^[A-Z]{3}$/.test(value) ? value : null });
      }
      const currencies = new Set([...accounts.values()].map(item => item.currency));
      const currency = currencies.size === 1 ? [...currencies][0] : null;
      const sync = accounts.size ? await ensureInsightsForCompany(companyId, account, since, until, ['campaign'], refresh) : null;
      const { campaigns, incomplete } = await readCampaignFunnels(companyId, since, until, new Set(accounts.keys()), account);
      const totals = summarizeCampaignFunnels(campaigns);
      if (!currency) campaigns.sort((a, b) => a.accountId.localeCompare(b.accountId) || b.spend - a.spend);
      return {
        since, until, currency,
        warning: incomplete || Boolean(sync?.errors.length),
        totals: currency ? totals : { ...totals, spend: null, purchaseValue: null },
        campaigns: campaigns.map(({ accountId, ...campaign }) => ({
          ...campaign, accountId,
          name: campaign.name || `Campanha ${campaign.id}`,
          accountName: accounts.get(accountId)?.name || accountId,
          currency: accounts.get(accountId)?.currency ?? null,
        })),
      };
    });
    res.set('Cache-Control', 'no-store').json(report);
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'campaign_report_limit') {
      return res.status(422).json({ error: error.message });
    }
    console.error('Falha no relatório de campanhas.');
    res.status(500).json({ error: 'Não foi possível carregar as campanhas da Meta.' });
  }
});

export default router;
