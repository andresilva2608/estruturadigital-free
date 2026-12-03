import api from './client';
import type { EstruturaDigitalAdsAdAccount } from '@/lib/types';

export interface AdsSummary {
  currency: string;
  daily: { date: string; spend: number; clicks: number }[];
  kpis: { spend: number; impressions: number; clicks: number; purchases: number };
  warning: boolean;
  source: 'meta_cache' | 'empty';
}

export const skyadsApi = {
  getDashboardSummary: async ({ refresh, ...params }: { accountId?: string; dateRange?: string; refresh?: boolean }) => {
    const { data } = await api.get<AdsSummary>('/skyads/dashboard/metrics', { params: { ...params, refresh: refresh ? '1' : undefined } });
    return data;
  },
  getAccounts: async (): Promise<{ data: EstruturaDigitalAdsAdAccount[] }> => {
    const { data } = await api.get('/skyads/accounts');
    return data;
  },
  deleteAccount: async (id: string): Promise<void> => {
    await api.delete(`/skyads/accounts/${id}`);
  },
  syncAccount: async (id: string): Promise<any> => {
    const { data } = await api.post(`/skyads/accounts/${id}/sync`);
    return data;
  },
  getMetaAuthUrl: async (): Promise<{ url: string }> => {
    const { data } = await api.get('/skyads/meta/auth-url');
    return data;
  },
  metaDisconnect: async (accountDocId: string): Promise<void> => {
    await api.post('/skyads/meta/disconnect', { accountDocId });
  },
  getMetaBusinesses: async (): Promise<{ data: any[] }> => {
    const { data } = await api.get('/skyads/meta/businesses');
    return data;
  },
  getBusinessAdAccounts: async (businessId: string): Promise<{ data: any[] }> => {
    const { data } = await api.get(`/skyads/meta/businesses/${businessId}/ad-accounts`);
    return data;
  },
  getMetaDirectAccounts: async (): Promise<{ data: any[] }> => {
    const { data } = await api.get('/skyads/meta/me/adaccounts');
    return data;
  },
  connectSelectedAccounts: async (accounts: any[]): Promise<{ data: any[] }> => {
    const { data } = await api.post('/skyads/accounts/connect-selected', { accounts });
    return data;
  },
};
