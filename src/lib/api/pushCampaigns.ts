import api from './client';

export type PushCampaignStatus = 'draft' | 'scheduled' | 'sending' | 'paused' | 'completed' | 'canceled';

export interface PushCampaignMessage {
  id: string;
  title: string;
  body: string;
  url?: string;
  imageUrl?: string;
  scheduledAt: string;
}

export interface PushCampaign {
  id: string;
  name: string;
  status: PushCampaignStatus;
  projectId: string;
  projectName?: string;
  audience: {
    productId?: string;
    productName?: string;
    excludeProductIds?: string[];
    excludeProductNames?: string[];
    maxRecipients?: number;
    excludeCampaignIds?: string[];
  };
  cadence: { perMinute: number; dailyCap: number; windowStart?: string; windowEnd?: string };
  messages: PushCampaignMessage[];
  runtime: Record<string, { status?: string; queued?: number; skipped?: number; sent?: number; failed?: number; clicked?: number }>;
  createdAt?: string;
  updatedAt?: string;
}

export type PushCampaignPayload = Pick<PushCampaign, 'name' | 'projectId' | 'audience' | 'cadence' | 'messages'>;

export interface PushCampaignMetrics {
  totals: { queued: number; skipped: number; sent: number; failed: number; clicked: number; clickRate: number; conversions: number; revenue: number; conversionRate: number };
  perMessage: Array<{ id: string; title: string; scheduledAt: string; status: string; queued: number; skipped: number; sent: number; failed: number; clicked: number }>;
}

export const pushCampaignsApi = {
  list: async (projectId?: string): Promise<{ data: PushCampaign[] }> => {
    const { data } = await api.get('/push-campaigns', { params: projectId ? { projectId } : undefined });
    return data;
  },
  get: async (id: string): Promise<PushCampaign> => (await api.get(`/push-campaigns/${id}`)).data,
  create: async (payload: PushCampaignPayload): Promise<PushCampaign> => (await api.post('/push-campaigns', payload)).data,
  update: async (id: string, payload: Partial<PushCampaignPayload>): Promise<PushCampaign> => (await api.put(`/push-campaigns/${id}`, payload)).data,
  remove: async (id: string): Promise<void> => { await api.delete(`/push-campaigns/${id}`); },
  schedule: async (id: string): Promise<{ success: boolean }> => (await api.post(`/push-campaigns/${id}/schedule`)).data,
  pause: async (id: string): Promise<{ success: boolean }> => (await api.post(`/push-campaigns/${id}/pause`)).data,
  resume: async (id: string): Promise<{ success: boolean }> => (await api.post(`/push-campaigns/${id}/resume`)).data,
  cancel: async (id: string): Promise<{ success: boolean }> => (await api.post(`/push-campaigns/${id}/cancel`)).data,
  metrics: async (id: string): Promise<PushCampaignMetrics> => (await api.get(`/push-campaigns/${id}/metrics`)).data,
  test: async (message: Pick<PushCampaignMessage, 'title' | 'body' | 'url' | 'imageUrl'> & { targetEmail: string }): Promise<{ success: boolean; sent: number }> =>
    (await api.post('/push-campaigns/test', message)).data,
  audienceCount: async (projectId: string, productId?: string, excludeProductIds?: string[]): Promise<{ devices: number; students: number; capped?: boolean }> => {
    const { data } = await api.get('/push-campaigns/audience/count', {
      params: { projectId, ...(productId ? { productId } : {}), ...(excludeProductIds?.length ? { exclude: excludeProductIds.join(',') } : {}) },
    });
    return data;
  },
};
