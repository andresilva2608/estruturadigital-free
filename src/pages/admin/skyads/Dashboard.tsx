import { useState } from 'react';
import { Link } from 'react-router-dom';
import { DollarSign, Eye, MousePointer2, RefreshCw, ShoppingBag } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { MetricChart } from '@/components/dashboard/MetricChart';
import { StatCard } from '@/components/ui/stat-card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useSkyAdsAccounts, useSkyAdsDashboard } from '@/hooks/useSkyAds';
import { skyadsApi } from '@/lib/api/skyads';

const count = new Intl.NumberFormat('pt-BR').format;

export default function AdsDashboard() {
  const [account, setAccount] = useState('all');
  const [period, setPeriod] = useState('7d');
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState(false);
  const queryClient = useQueryClient();
  const accounts = useSkyAdsAccounts();
  const dashboard = useSkyAdsDashboard({ accountId: account, dateRange: period });
  const metrics = dashboard.data;
  const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: metrics?.currency || 'BRL' }).format;
  const value = (n: number | undefined, formatter = count) => n === undefined ? '—' : formatter(n);

  async function refresh() {
    setRefreshing(true);
    setRefreshError(false);
    try {
      const next = await skyadsApi.getDashboardSummary({ accountId: account, dateRange: period, refresh: true });
      queryClient.setQueryData(['skyads', 'dashboard', account, period], next);
    } catch {
      setRefreshError(true);
    } finally {
      setRefreshing(false);
    }
  }

  return <div className="dashboard-page p-page page-stack space-y-6">
    <header className="page-heading flex flex-wrap items-center justify-between gap-4">
      <div><h1 className="page-title font-display text-2xl font-bold sm:text-3xl">Meta Ads</h1><p className="text-sm text-muted-foreground">Desempenho das suas contas de anúncios</p></div>
      <div className="flex flex-wrap items-center gap-2">
        <Select value={account} onValueChange={setAccount}>
          <SelectTrigger aria-label="Conta de anúncios" className="w-48"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as contas</SelectItem>
            {accounts.data?.data.map(item => <SelectItem key={item.id} value={item.accountId}>{item.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={period} onValueChange={setPeriod}>
          <SelectTrigger aria-label="Período" className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="today">Hoje</SelectItem><SelectItem value="yesterday">Ontem</SelectItem><SelectItem value="7d">Últimos 7 dias</SelectItem><SelectItem value="30d">Últimos 30 dias</SelectItem></SelectContent>
        </Select>
        <Button variant="outline" asChild><Link to="/admin/skyads/campaigns">Ver funil das campanhas</Link></Button>
        <Button variant="outline" size="icon" aria-label="Atualizar dados da Meta" onClick={refresh} disabled={refreshing}><RefreshCw className={`size-4 ${refreshing ? 'animate-spin' : ''}`} /></Button>
      </div>
    </header>
    {accounts.isSuccess && accounts.data.data.length === 0 && <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-card p-4"><p>Conecte uma conta da Meta para ver os dados de anúncios.</p><Button asChild><Link to="/admin/skyads/accounts">Conectar conta</Link></Button></div>}
    {(dashboard.isError || refreshError) && <p role="alert" className="text-sm text-destructive">Não foi possível atualizar os anúncios. Confira a conexão e tente outra conta ou período.</p>}
    {metrics?.warning && <p role="status" className="text-sm text-muted-foreground">A Meta não retornou todos os dados. Os gráficos exibem os dados já sincronizados.</p>}
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard title="Investimento" value={value(metrics?.kpis.spend, money)} icon={DollarSign} accent="violet" />
      <StatCard title="Impressões" value={value(metrics?.kpis.impressions)} icon={Eye} accent="blue" />
      <StatCard title="Cliques" value={value(metrics?.kpis.clicks)} icon={MousePointer2} accent="amber" />
      <StatCard title="Compras atribuídas" value={value(metrics?.kpis.purchases)} icon={ShoppingBag} accent="teal" />
    </div>
    <div className="grid gap-4 xl:grid-cols-2">
      <MetricChart title="Investimento por dia" data={metrics?.daily.map(row => ({ date: row.date, value: row.spend }))} format={money} loading={dashboard.isPending} error={dashboard.isError} accent="violet" />
      <MetricChart title="Cliques por dia" data={metrics?.daily.map(row => ({ date: row.date, value: row.clicks }))} format={count} loading={dashboard.isPending} error={dashboard.isError} accent="amber" />
    </div>
  </div>;
}
