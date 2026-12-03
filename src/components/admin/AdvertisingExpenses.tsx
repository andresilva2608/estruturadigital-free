import { useState } from 'react';
import { format, subDays } from 'date-fns';
import { Megaphone } from 'lucide-react';
import { useFinanceAdSpend } from '@/hooks/useFinance';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
export const expenseMoney = (value: number | null) => value === null ? '—' : value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export function AdvertisingExpenses() {
  // Mesmo intervalo inicial do dashboard geral; filtros não alteram lançamentos.
  const [range, setRange] = useState(() => ({ startDate: format(subDays(new Date(), 29), 'yyyy-MM-dd'), endDate: format(new Date(), 'yyyy-MM-dd') }));
  const query = useFinanceAdSpend(range);
  const report = query.data?.data;
  const valid = !!range.startDate && !!range.endDate && range.startDate <= range.endDate;
  return <Card><CardContent className="space-y-4 p-6">
    <div className="flex flex-wrap items-start justify-between gap-4"><div>
      <h2 className="flex items-center gap-2 text-lg font-semibold"><Megaphone className="h-5 w-5 text-primary" />Gasto com anúncios</h2>
      <p className="text-sm text-muted-foreground">Importado automaticamente das contas conectadas no Estrutura Digital Ads e descontado no resultado líquido.</p>
    </div><div className="flex flex-wrap gap-3">
      <label className="text-xs">De<Input aria-label="Início dos gastos com anúncios" type="date" value={range.startDate} onChange={e => setRange(r => ({ ...r, startDate: e.target.value }))} /></label>
      <label className="text-xs">Até<Input aria-label="Fim dos gastos com anúncios" type="date" value={range.endDate} onChange={e => setRange(r => ({ ...r, endDate: e.target.value }))} /></label>
    </div></div>
    <p className="text-3xl font-bold">{query.isFetching && !report ? 'Consultando…' : expenseMoney(report?.total ?? null)}</p>
    {!valid && <p role="alert" className="text-sm text-destructive">Selecione um intervalo válido.</p>}
    {(query.isError || report?.status === 'partial') && <div role="alert" className="space-y-2 text-sm text-amber-500">
      <p>Não foi possível confirmar todos os gastos. O resultado líquido permanece incompleto até a atualização.</p>
      {report && <p>Gasto confirmado até agora: {expenseMoney(report.knownSpend)} — subtotal, não total.</p>}
      <Button variant="outline" size="sm" disabled={query.isFetching} onClick={() => query.refetch()}>Tentar novamente</Button>
    </div>}
    {report?.accounts.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma conta conectada no Estrutura Digital Ads.</p>}
    {!!report?.accounts.length && <div className="divide-y rounded-md border">{report.accounts.map(a => <div key={a.accountId} className="flex flex-wrap justify-between gap-2 px-3 py-2 text-sm">
      <div><p>{a.name}</p>{a.error && <p className="text-xs text-amber-500">{a.error}</p>}</div><span>{expenseMoney(a.spend)}</span>
    </div>)}</div>}
    <p className="text-xs text-muted-foreground">Não lance novamente esses valores na lista de despesas manuais. Outras despesas de marketing continuam sendo cadastradas normalmente. Impostos adicionais da fatura de anúncios não estão incluídos.</p>
    {report && <p className="text-xs text-muted-foreground">Datas no fuso de cada conta Meta. Atualizado em {new Date(report.fetchedAt).toLocaleString('pt-BR')}.</p>}
  </CardContent></Card>;
}
