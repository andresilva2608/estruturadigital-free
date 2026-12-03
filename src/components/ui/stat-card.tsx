import type { CSSProperties } from "react";
import type { LucideIcon } from "lucide-react";

export type DashboardAccent = "teal" | "blue" | "violet" | "amber";

interface StatCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  accent: DashboardAccent;
  description?: string;
}

export function StatCard({ title, value, icon: Icon, accent, description }: StatCardProps) {
  const style = { "--stat-accent": `var(--dashboard-${accent})` } as CSSProperties;

  return (
    <div
      className="min-w-0 rounded-xl border border-border bg-card bg-gradient-to-br from-[hsl(var(--stat-accent)/0.11)] to-transparent p-5"
      style={style}
    >
      <div className="mb-3 flex min-h-9 items-center justify-between gap-3">
        <p className="text-sm font-medium text-foreground">{title}</p>
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[hsl(var(--stat-accent)/0.15)] text-[hsl(var(--stat-accent))]">
          <Icon className="size-[18px]" aria-hidden="true" />
        </span>
      </div>
      <p className="break-words font-display text-[clamp(1.375rem,2.1vw,1.875rem)] font-bold leading-tight tracking-tight tabular-nums">
        {value}
      </p>
      {description && <p className="mt-1 text-xs text-muted-foreground">{description}</p>}
    </div>
  );
}
