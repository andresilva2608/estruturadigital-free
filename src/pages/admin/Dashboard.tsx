import { useMemo, useState } from 'react';
import { DollarSign, Package, ShoppingBag, Users } from 'lucide-react';
import { StatCard } from '@/components/ui/stat-card';
import { MetricChart } from '@/components/dashboard/MetricChart';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAnalyticsDashboard } from '@/hooks/useAnalytics';
import { dashboardPeriod } from '@/lib/dashboard-period';

const count = new Intl.NumberFormat('pt-BR').format;
const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format;

export default function AdminDashboard() {
  const [period, setPeriod] = useState('30d');
  const range = useMemo(() => dashboardPeriod(period), [period]);
  const overview = useAnalyticsDashboard(range);
  const data = overview.data;
  const value = (number: number | undefined, formatter = count) => number === undefined ? '—' : formatter(number);

  return <div className="dashboard-page p-page page-stack space-y-6">
    <header className="page-heading flex flex-wrap items-center justify-between gap-4">
      <h1 className="page-title font-display text-2xl font-bold sm:text-3xl">Visão geral</h1>
      <Select value={period} onValueChange={setPeriod}>
        <SelectTrigger aria-label="Período" className="w-44"><SelectValue /></SelectTrigger>
        <SelectContent><SelectItem value="7d">Últimos 7 dias</SelectItem><SelectItem value="30d">Últimos 30 dias</SelectItem><SelectItem value="90d">Últimos 90 dias</SelectItem></SelectContent>
      </Select>
    </header>
    {overview.isError && <div className="flex flex-wrap items-center gap-4 text-sm text-destructive" role="alert"><span>Não foi possível carregar os indicadores.</span><Button variant="outline" onClick={() => overview.refetch()}>Tentar novamente</Button></div>}
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard title="Receita" value={value(data?.revenue, currency)} icon={DollarSign} accent="teal" />
      <StatCard title="Pedidos pagos" value={value(data?.purchases)} icon={ShoppingBag} accent="violet" />
      <StatCard title="Novos clientes" value={value(data?.newCustomers)} icon={Users} accent="blue" />
      <StatCard title="Produtos ativos" value={value(data?.activeProductsCount)} icon={Package} description="Ativos agora" accent="amber" />
    </div>
    <div className="grid gap-4 xl:grid-cols-2">
      <MetricChart title="Receita por dia" data={data?.daily.map(row => ({ date: row.date, value: row.revenue }))} format={currency} loading={overview.isPending} error={overview.isError} accent="teal" />
      <MetricChart title="Novos clientes por dia" data={data?.daily.map(row => ({ date: row.date, value: row.customers }))} format={count} loading={overview.isPending} error={overview.isError} accent="blue" />
    </div>
  </div>;
}
