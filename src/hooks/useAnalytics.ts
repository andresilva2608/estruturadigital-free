import { useQuery } from '@tanstack/react-query';
import { analyticsApi } from '@/lib/api/analytics';

export const useAnalyticsDashboard = (params: { startDate: string; endDate: string }) => useQuery({
  queryKey: ['analytics', 'dashboard', params],
  queryFn: () => analyticsApi.getDashboard(params),
});
