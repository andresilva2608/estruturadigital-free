import { Minus, TrendingDown, TrendingUp } from 'lucide-react';
import type { AnalyticsDashboard } from '@/lib/types';

type Period = NonNullable<AnalyticsDashboard['customerMetrics']>['period'];
export const customerDateLabel = (date: string) => date.split('-').reverse().join('/');

export function CustomerTrend({ period }: { period: Period | undefined }) {
  if (!period) return <p className="text-xs text-muted-foreground">Comparação indisponível</p>;
  const { delta, growthPercent, previous } = period;
  const Icon = delta > 0 ? TrendingUp : delta < 0 ? TrendingDown : Minus;
  const color = delta > 0 ? 'text-success' : delta < 0 ? 'text-destructive' : 'text-muted-foreground';
  const change = growthPercent === null ? 'Sem base percentual anterior' :
    `${growthPercent > 0 ? '+' : ''}${growthPercent.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% em cadastros`;
  return <div className="mt-1 space-y-1" title={`Comparação com ${customerDateLabel(period.previousStartDate)} a ${customerDateLabel(period.previousEndDate)}`}>
    <p className={`flex items-center gap-1 text-xs ${color}`}><Icon aria-hidden="true" className="h-3 w-3 shrink-0" />{change}</p>
    <p className="text-xs text-muted-foreground">{delta > 0 ? '+' : ''}{delta.toLocaleString('pt-BR')} vs. período anterior ({previous.toLocaleString('pt-BR')})</p>
  </div>;
}
