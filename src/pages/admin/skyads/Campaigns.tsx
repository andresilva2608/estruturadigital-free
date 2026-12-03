import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDownRight, BarChart3, ChevronLeft, ChevronRight, CircleDollarSign, Eye, MousePointer2, RefreshCw, ShoppingBag, Target, Ticket } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { StatCard } from '@/components/ui/stat-card';
import { useSkyAdsAccounts } from '@/hooks/useSkyAds';
import { skyadsApi, type CampaignFunnelValues } from '@/lib/api/skyads';

const stages = [
  ['impressions', 'Impressões', 'blue'],
  ['linkClicks', 'Cliques no link', 'blue'],
  ['landingPageViews', 'Visualizações da página de destino', 'teal'],
  ['contentViews', 'Visualizações de conteúdo', 'teal'],
  ['addToCart', 'Adições ao carrinho', 'violet'],
  ['checkouts', 'Inícios de checkout', 'violet'],
  ['paymentInfo', 'Dados de pagamento adicionados', 'amber'],
  ['purchases', 'Compras atribuídas', 'teal'],
] as const;
const pageSize = 12;
const number = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
const percent = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1 });
const dateFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeZone: 'UTC' });
const count = (value?: number | null) => value == null ? '—' : number.format(value);
const money = (value: number | null | undefined, currency: string | null | undefined) =>
  value == null || !currency ? '—' : new Intl.NumberFormat('pt-BR', { style: 'currency', currency }).format(value);
const ratio = (value?: number | null, base?: number | null) =>
  value == null || base == null || base <= 0 ? null : value / base;
const rate = (value?: number | null, base?: number | null) => {
  const result = ratio(value, base);
  return result == null ? '—' : percent.format(result);
};
const roas = (value?: number | null, spend?: number | null) => {
  const result = ratio(value, spend);
  return result == null ? '—' : `${number.format(result)}×`;
};

function FunnelStages({ data }: { data: CampaignFunnelValues }) {
  const max = Math.max(1, ...stages.map(([key]) => data[key] ?? 0));

  return <ol className="space-y-4">
    {stages.map(([key, label, accent], index) => {
      const value = data[key];
      const previous = index ? data[stages[index - 1][0]] : null;
      return <li key={key}>
        <div className="mb-2 grid grid-cols-[minmax(0,1fr)_auto_auto] items-baseline gap-3 sm:gap-6">
          <span className="text-sm font-medium">{label}</span>
          <span className="min-w-12 text-right font-semibold tabular-nums">{count(value)}</span>
          <span className="w-16 text-right text-xs tabular-nums text-muted-foreground">
            {index ? rate(value, previous) : '—'}
          </span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
          <div className="h-full rounded-full" style={{
            width: `${(value ?? 0) / max * 100}%`,
            minWidth: value && value > 0 ? 4 : undefined,
            backgroundColor: `hsl(var(--dashboard-${accent}))`,
          }} />
        </div>
      </li>;
    })}
  </ol>;
}

export default function AdsCampaigns() {
  const [accountId, setAccount] = useState('all');
  const [dateRange, setPeriod] = useState('7d');
  const [campaignKey, setCampaign] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const client = useQueryClient();
  const accounts = useSkyAdsAccounts();
  const report = useQuery({
    queryKey: ['skyads', 'campaigns', accountId, dateRange],
    queryFn: () => skyadsApi.getCampaignFunnels({ accountId, dateRange }),
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
  });
  const refresh = useMutation({
    mutationFn: (filters: { accountId: string; dateRange: string }) => skyadsApi.getCampaignFunnels({ ...filters, refresh: true }),
    onSuccess: (result, filters) => {
      client.setQueryData(['skyads', 'campaigns', filters.accountId, filters.dateRange], result);
      void client.invalidateQueries({ queryKey: ['skyads', 'dashboard'] });
    },
  });
  const keyFor = (row: { accountId: string; id: string }) => `${row.accountId}:${row.id}`;
  const data = report.data;
  const selected = data?.campaigns.find(row => keyFor(row) === campaignKey);
  const totals = selected ?? data?.totals;
  const currency = selected ? selected.currency : data?.currency;
  const term = search.trim().toLocaleLowerCase('pt-BR');
  const matching = (data?.campaigns ?? []).filter(row =>
    `${row.name} ${row.accountName} ${row.id}`.toLocaleLowerCase('pt-BR').includes(term));
  const pages = Math.max(1, Math.ceil(matching.length / pageSize));
  const currentPage = Math.min(page, pages - 1);
  const visible = matching.slice(currentPage * pageSize, (currentPage + 1) * pageSize);
  const error = refresh.error ?? report.error;
  const errorMessage = (error as { response?: { data?: { error?: string } } } | null)?.response?.data?.error;

  function changeFilters() {
    setCampaign('');
    setPage(0);
    refresh.reset();
  }

  return <div className="dashboard-page p-page page-stack space-y-6">
    <header className="page-heading flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="page-title font-display text-2xl font-bold sm:text-3xl">Campanhas Meta Ads</h1>
        {data && <p className="text-sm text-muted-foreground">
          {dateFormat.format(new Date(data.since))} a {dateFormat.format(new Date(data.until))}
        </p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Select value={accountId} onValueChange={value => { setAccount(value); changeFilters(); }}>
          <SelectTrigger aria-label="Conta de anúncios" className="w-48"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as contas</SelectItem>
            {accounts.data?.data.map(account => <SelectItem key={account.id} value={account.accountId}>{account.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={dateRange} onValueChange={value => { setPeriod(value); changeFilters(); }}>
          <SelectTrigger aria-label="Período" className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="today">Hoje</SelectItem>
            <SelectItem value="yesterday">Ontem</SelectItem>
            <SelectItem value="7d">Últimos 7 dias</SelectItem>
            <SelectItem value="30d">Últimos 30 dias</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" size="icon" aria-label="Atualizar campanhas" onClick={() => refresh.mutate({ accountId, dateRange })} disabled={refresh.isPending}>
          <RefreshCw className={refresh.isPending ? 'animate-spin' : undefined} />
        </Button>
      </div>
    </header>

    {error && <p role="alert" className="text-sm text-destructive">{errorMessage || 'Não foi possível atualizar as campanhas da Meta.'}</p>}
    {data?.warning && <p role="status" className="rounded-lg border border-warning/30 bg-warning/10 p-3 text-sm text-warning">
      A Meta não atualizou todos os dados. Alguns resultados podem estar parciais ou vir do último sincronismo.
    </p>}
    {report.isPending && <p role="status" className="text-sm text-muted-foreground">Carregando campanhas…</p>}
    {accounts.isSuccess && accounts.data.data.length === 0 && <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-card p-4">
      <p>Conecte uma conta da Meta para consultar as campanhas.</p>
      <Button asChild><Link to="/admin/skyads/accounts">Conectar conta</Link></Button>
    </div>}
    {data && data.campaigns.length === 0 && Boolean(accounts.data?.data.length) && <p className="rounded-xl border bg-card p-6 text-sm text-muted-foreground">
      Nenhuma campanha com dados no período selecionado.
    </p>}

    {data && totals && data.campaigns.length > 0 && <>
      <section id="funil-campanha" className="scroll-mt-24 space-y-4" aria-labelledby="funil-titulo">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="funil-titulo" className="font-display text-xl font-semibold">Funil de conversão</h2>
            <p className="text-sm text-muted-foreground">{selected ? selected.name : 'Todas as campanhas do período'}</p>
          </div>
          {selected && <Button variant="outline" onClick={() => setCampaign('')}>Voltar ao consolidado</Button>}
        </div>
        {!currency && <p className="text-sm text-muted-foreground">
          Selecione uma campanha ou uma conta com moeda definida para ver os valores.
        </p>}
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard title="Gasto com anúncios" value={money(totals.spend, currency)} icon={Ticket} accent="violet" />
          <StatCard title="Compras atribuídas" value={count(totals.purchases)} icon={ShoppingBag} accent="teal" />
          <StatCard title="Valor de compras na Meta" value={money(totals.purchaseValue, currency)} icon={CircleDollarSign} accent="teal" />
          <StatCard title="ROAS Meta" value={currency ? roas(totals.purchaseValue, totals.spend) : '—'} icon={BarChart3} accent="violet" />
          <StatCard title="CTR do link" value={rate(totals.linkClicks, totals.impressions)} icon={MousePointer2} accent="blue" />
          <StatCard title="Chegada à página" value={rate(totals.landingPageViews, totals.linkClicks)} icon={Eye} accent="blue" />
          <StatCard title="Conversão do checkout" value={rate(totals.purchases, totals.checkouts)} icon={ArrowDownRight} accent="amber" />
          <StatCard title="CPA por compra" value={money(ratio(totals.spend, totals.purchases), currency)} icon={Target} accent="amber" />
        </div>
        <div className="rounded-xl border border-border bg-card p-4 sm:p-6">
          <div className="mb-4 flex justify-between gap-3 text-xs text-muted-foreground">
            <span>Etapas atribuídas pela Meta</span>
            <span>Sobre a etapa anterior</span>
          </div>
          <FunnelStages data={totals} />
          <p className="mt-4 text-xs text-muted-foreground">“—” indica dado indisponível ou taxa sem base para cálculo. As etapas mostram contagens de eventos no período.</p>
        </div>
      </section>

      <section className="space-y-3" aria-labelledby="campanhas-titulo">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="campanhas-titulo" className="font-display text-xl font-semibold">Campanhas no período</h2>
          <Input aria-label="Buscar campanhas" placeholder="Buscar por campanha ou conta" value={search} onChange={event => { setSearch(event.target.value); setPage(0); }} className="w-full sm:max-w-xs" />
        </div>
        {!visible.length ? <p className="p-4 text-sm text-muted-foreground">Nenhuma campanha encontrada para a busca.</p> :
          <div className="overflow-x-auto rounded-xl border border-border bg-card">
            <table className="w-full min-w-[740px] text-sm">
              <thead className="border-b border-border bg-muted/50 text-left text-muted-foreground">
                <tr>{['Campanha', 'Gasto', 'Cliques no link', 'Vis. da página', 'Checkout', 'Compras', 'ROAS'].map((column, i) =>
                  <th key={column} scope="col" className={`p-3 font-medium ${i ? 'text-right' : ''}`}>{column}</th>)}</tr>
              </thead>
              <tbody>
                {visible.map(row => <tr key={keyFor(row)} className="border-b border-border/60 last:border-0 hover:bg-muted/30">
                  <td className="p-3">
                    <button type="button" className="text-left font-medium text-primary hover:underline" aria-pressed={selected === row} onClick={() => {
                      setCampaign(keyFor(row));
                      document.getElementById('funil-campanha')?.scrollIntoView({ block: 'start' });
                    }}>{row.name}</button>
                    <p className="text-xs text-muted-foreground">{row.accountName}</p>
                  </td>
                  <td className="p-3 text-right tabular-nums">{money(row.spend, row.currency)}</td>
                  <td className="p-3 text-right tabular-nums">{count(row.linkClicks)}</td>
                  <td className="p-3 text-right tabular-nums">{count(row.landingPageViews)}</td>
                  <td className="p-3 text-right tabular-nums">{count(row.checkouts)}</td>
                  <td className="p-3 text-right tabular-nums">{count(row.purchases)}</td>
                  <td className="p-3 text-right tabular-nums">{roas(row.purchaseValue, row.spend)}</td>
                </tr>)}
              </tbody>
            </table>
          </div>}
        {pages > 1 && <div className="flex items-center justify-end gap-2 text-sm text-muted-foreground">
          <Button variant="outline" size="icon" aria-label="Página anterior" disabled={!currentPage} onClick={() => setPage(currentPage - 1)}><ChevronLeft /></Button>
          <span>Página {currentPage + 1} de {pages}</span>
          <Button variant="outline" size="icon" aria-label="Próxima página" disabled={currentPage + 1 === pages} onClick={() => setPage(currentPage + 1)}><ChevronRight /></Button>
        </div>}
      </section>
    </>}
  </div>;
}
