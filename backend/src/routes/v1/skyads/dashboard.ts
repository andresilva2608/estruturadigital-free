import { Router } from 'express';
import { ensureInsightsForCompany, readMetricsCache, resolveDateRange, stripActPrefix, summaryCurrency } from '../../../services/skyads-insights';
import { getOrSet, cacheKey, invalidatePrefix } from '../../../utils/ttl-cache';

const router = Router();

router.get('/metrics', async (req, res) => {
  try {
    const range = String(req.query.dateRange || '7d');
    if (!['today', 'yesterday', '7d', '30d'].includes(range)) return res.status(400).json({ error: 'Período inválido.' });
    const companyId = req.companyId!;
    const refresh = req.query.refresh === '1';
    const { since, until } = resolveDateRange(range);
    const account = req.query.accountId && req.query.accountId !== 'all' ? stripActPrefix(String(req.query.accountId)) : undefined;
    const scope = cacheKey('skyads-free-dashboard', companyId);
    if (refresh) invalidatePrefix(scope);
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

export default router;
