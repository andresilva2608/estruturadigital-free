import { useId } from 'react';
import type { DashboardAccent } from '@/components/ui/stat-card';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

const dateFormat = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', timeZone: 'UTC' });
const displayDate = (date: string) => dateFormat.format(new Date(`${date.slice(0, 10)}T12:00:00Z`));

type Point = { date: string; value: number };

export function MetricChart({ title, data, format, loading, error, accent }: {
  title: string;
  data?: Point[];
  format: (value: number) => string;
  loading?: boolean;
  error?: boolean;
  accent: DashboardAccent;
}) {
  const id = useId();
  const ink = `hsl(var(--dashboard-${accent}))`;
  const status = loading ? 'Carregando gráfico…' : error ? 'Não foi possível carregar os dados.' : 'Ainda sem dados neste período.';

  return <section className="min-w-0 rounded-xl border border-border bg-card p-4 sm:p-6">
    <h2 className="mb-4 flex items-center gap-2 font-display text-lg font-semibold">
      <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: ink }} aria-hidden="true" />
      {title}
    </h2>
    {data?.length && !error ? (
      <div className="h-64" role="img" aria-label={title}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ left: 4, top: 12, right: 12 }}>
            <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={ink} stopOpacity={0.29} /><stop offset="100%" stopColor={ink} stopOpacity={0.015} /></linearGradient></defs>
            <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="hsl(var(--border))" />
            <XAxis dataKey="date" tickFormatter={displayDate} tickLine={false} axisLine={false} minTickGap={24} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} />
            <YAxis tickFormatter={format} tickLine={false} axisLine={false} width={78} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} />
            <Tooltip labelFormatter={date => displayDate(String(date))} formatter={value => [format(Number(value)), title]} cursor={{ stroke: ink, strokeOpacity: 0.25 }} contentStyle={{ backgroundColor: 'hsl(var(--popover))', color: 'hsl(var(--popover-foreground))', border: '1px solid hsl(var(--border))', borderRadius: 12 }} />
            <Area type="monotone" dataKey="value" stroke={ink} strokeWidth={3} fill={`url(#${id})`} dot={data.length === 1} isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    ) : <div className="grid h-64 place-items-center text-sm text-muted-foreground" role={error ? 'alert' : 'status'}>{status}</div>}
  </section>;
}
