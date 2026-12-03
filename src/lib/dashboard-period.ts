import { format, startOfMonth, startOfYear, subDays, subYears } from 'date-fns';
export type DashboardDates = { startDate: string; endDate: string };
export function dashboardPeriod(period: string, now = new Date(), custom?: DashboardDates): DashboardDates {
  if (period === 'custom' && custom) return custom;
  let end = now;
  let start = subDays(now, 29);
  switch (period) {
    case 'today': start = now; break;
    case 'yesterday': start = end = subDays(now, 1); break;
    case 'month': start = startOfMonth(now); break;
    case '7d': start = subDays(now, 6); break;
    case '90d': start = subDays(now, 89); break;
    case 'ytd': start = startOfYear(now); break;
    case 'all': start = startOfYear(subYears(now, 1)); break;
  }
  return { startDate: format(start, 'yyyy-MM-dd'), endDate: format(end, 'yyyy-MM-dd') };
}
export function validDashboardDates(range: DashboardDates) {
  const valid = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v;
  return valid(range.startDate) && valid(range.endDate) && range.startDate <= range.endDate
    && (Date.parse(range.endDate) - Date.parse(range.startDate)) / 86400000 <= 730;
}
