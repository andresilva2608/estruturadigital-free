import api from './client';

type Overview = {
  revenue: number;
  purchases: number;
  newCustomers: number;
  activeProductsCount: number;
  daily: { date: string; revenue: number; customers: number }[];
};

export const analyticsApi = {
  getDashboard: async (params: { startDate: string; endDate: string }) =>
    (await api.get<Overview>('/analytics/dashboard', { params })).data,
};
