import { it, expect } from 'vitest';
import { dashboardPeriod, validDashboardDates } from './dashboard-period';
it('ontem cobre somente o dia anterior, inclusive na virada de mês/ano', () => {
  expect(dashboardPeriod('yesterday', new Date(2026, 0, 1, 12))).toEqual({ startDate: '2025-12-31', endDate: '2025-12-31' });
});
it('intervalos inclusivos 7/30/90 e personalizado exato', () => {
  for (const days of [7, 30, 90]) {
    const r = dashboardPeriod(`${days}d`, new Date(2026, 8, 11, 12));
    expect((Date.parse(r.endDate) - Date.parse(r.startDate)) / 86400000 + 1).toBe(days);
  }
  const custom = { startDate: '2026-02-01', endDate: '2026-02-10' };
  expect(dashboardPeriod('custom', new Date(), custom)).toEqual(custom);
});
it('bloqueia datas inválidas/invertidas e períodos acima do limite financeiro', () => {
  expect(validDashboardDates({ startDate: '2026-02-30', endDate: '2026-03-02' })).toBe(false);
  expect(validDashboardDates({ startDate: '2026-03-02', endDate: '2026-03-01' })).toBe(false);
  expect(validDashboardDates({ startDate: '', endDate: '2026-03-01' })).toBe(false);
  expect(validDashboardDates({ startDate: '2020-03-01', endDate: '2026-03-01' })).toBe(false);
  expect(validDashboardDates({ startDate: '2024-02-29', endDate: '2024-02-29' })).toBe(true);
});
