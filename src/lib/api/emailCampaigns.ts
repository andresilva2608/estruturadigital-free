import api from './client';

// ── Tipos ───────────────────────────────────────────────────────────────────

export type EmailCampaignStatus = 'draft' | 'scheduled' | 'sending' | 'paused' | 'completed' | 'canceled';

export interface CampaignMessage {
  id: string;
  subject: string;
  preheader?: string;
  contentHtml: string;
  imageUrl?: string;
  buttonText?: string;
  /** Aceita {{magic_link}} para link de acesso do aluno. */
  buttonUrl?: string;
  /** ISO — data/hora do disparo desta mensagem da sequência. */
  scheduledAt?: string;
  /** Path interno `/student/...` após o login do magic link. */
  linkPath?: string;
}

export interface CampaignMessageRuntime {
  status?: 'scheduled' | 'enqueueing' | 'sending' | 'sent' | 'canceled';
  queued?: number;
  skipped?: number;
  sent?: number;
  failed?: number;
  opened?: number;
  clicked?: number;
  unsubscribed?: number;
  completedAt?: string;
}

export interface CampaignCadence {
  /** E-mails por minuto (lote do worker). */
  perMinute: number;
  /** Teto diário desta campanha (marketing). */
  dailyCap: number;
  /** Janela de envio opcional, ex. "08:00" – "20:00" (America/Sao_Paulo). */
  windowStart?: string;
  windowEnd?: string;
}

export interface EmailCampaign {
  id: string;
  name: string;
  status: EmailCampaignStatus;
  projectId: string;
  projectName?: string;
  audience: {
    productId?: string;
    productName?: string;
    /** Quem já tem QUALQUER um destes produtos fica fora da audiência. */
    excludeProductIds?: string[];
    excludeProductNames?: string[];
  };
  cadence: CampaignCadence;
  messages: CampaignMessage[];
  runtime: Record<string, CampaignMessageRuntime>;
  lastError?: string | null;
  createdAt?: string;
  updatedAt?: string;
  completedAt?: string | null;
}

export interface EmailCampaignSummary extends Omit<EmailCampaign, 'messages'> {
  messages: Array<{ id: string; subject: string; scheduledAt: string; hasButton: boolean; hasImage: boolean }>;
}

export interface CampaignMetricsTotals {
  queued: number;
  skipped: number;
  sent: number;
  failed: number;
  delivered: number;
  opened: number;
  clicked: number;
  unsubscribed: number;
  notOpened: number;
  deliveryRate: number;
  openRate: number;
  clickRate: number;
  clickToOpenRate: number;
  conversionRate: number;
}

export interface CampaignMetrics {
  totals: CampaignMetricsTotals;
  conversions: { count: number; revenue: number };
  perMessage: Array<{
    id: string;
    subject: string;
    scheduledAt: string;
    status: string;
    queued: number;
    skipped: number;
    sent: number;
    failed: number;
    opened: number;
    clicked: number;
    unsubscribed: number;
  }>;
}

export interface MarketingProviderSettings {
  provider: 'smtp' | 'sendpulse' | 'brevo' | 'resend' | null;
  resend?: { apiKey?: string; fromEmail: string; fromName: string; hasApiKey?: boolean };
  brevo?: { apiKey?: string; fromEmail: string; fromName: string; hasApiKey?: boolean };
  smtp?: { host: string; port: number; user: string; password?: string; fromEmail: string; fromName: string; secure?: boolean; hasPassword?: boolean };
  sendpulse?: { apiUserId?: string; apiSecret?: string; fromEmail: string; fromName: string; hasApiSecret?: boolean };
}

export interface MarketingSettings {
  marketing: MarketingProviderSettings | null;
  marketingLimits: { dailyCap: number | null; monthlyCap: number | null };
  /** De onde vem a config ativa: do projeto, do default da empresa ou do transacional. */
  scope: 'project' | 'company' | 'transactional';
  usesTransactionalFallback: boolean;
  usage: { sentToday: number; sentThisMonth: number };
}

export type CampaignPayload = Partial<Pick<EmailCampaign, 'name' | 'projectId' | 'audience' | 'cadence' | 'messages'>>;

export interface EmailTemplateItem {
  id: string;
  name: string;
  message: Partial<CampaignMessage>;
  createdAt?: string;
}

// ── API ─────────────────────────────────────────────────────────────────────

export const emailCampaignsApi = {
  list: async (projectId?: string): Promise<{ data: EmailCampaignSummary[] }> => {
    const { data } = await api.get('/email-campaigns', { params: projectId ? { projectId } : undefined });
    return data;
  },

  get: async (id: string): Promise<EmailCampaign> => {
    const { data } = await api.get(`/email-campaigns/${id}`);
    return data;
  },

  create: async (payload: CampaignPayload): Promise<EmailCampaign> => {
    const { data } = await api.post('/email-campaigns', payload);
    return data;
  },

  update: async (id: string, payload: CampaignPayload): Promise<EmailCampaign> => {
    const { data } = await api.put(`/email-campaigns/${id}`, payload);
    return data;
  },

  remove: async (id: string): Promise<void> => {
    await api.delete(`/email-campaigns/${id}`);
  },

  schedule: async (id: string): Promise<{ success: boolean }> => {
    const { data } = await api.post(`/email-campaigns/${id}/schedule`);
    return data;
  },

  pause: async (id: string): Promise<{ success: boolean }> => {
    const { data } = await api.post(`/email-campaigns/${id}/pause`);
    return data;
  },

  resume: async (id: string): Promise<{ success: boolean }> => {
    const { data } = await api.post(`/email-campaigns/${id}/resume`);
    return data;
  },

  cancel: async (id: string): Promise<{ success: boolean }> => {
    const { data } = await api.post(`/email-campaigns/${id}/cancel`);
    return data;
  },

  metrics: async (id: string): Promise<CampaignMetrics> => {
    const { data } = await api.get(`/email-campaigns/${id}/metrics`);
    return data;
  },

  audienceCount: async (projectId: string, productId?: string, excludeProductIds?: string[]): Promise<{ count: number; capped?: boolean }> => {
    const { data } = await api.get('/email-campaigns/audience/count', {
      params: {
        projectId,
        ...(productId ? { productId } : {}),
        ...(excludeProductIds?.length ? { exclude: excludeProductIds.join(',') } : {}),
      },
    });
    return data;
  },

  preview: async (projectId: string, message: Partial<CampaignMessage>): Promise<{ subject: string; html: string }> => {
    const { data } = await api.post('/email-campaigns/preview', { projectId, message });
    return data;
  },

  sendTest: async (projectId: string, email: string, message: Partial<CampaignMessage>, campaignId?: string): Promise<{ success: boolean; provider: string }> => {
    const { data } = await api.post('/email-campaigns/test', { projectId, email, message, campaignId });
    return data;
  },

  listTemplates: async (): Promise<{ data: EmailTemplateItem[] }> => {
    const { data } = await api.get('/email-campaigns/templates');
    return data;
  },

  saveTemplate: async (name: string, message: Partial<CampaignMessage>): Promise<EmailTemplateItem> => {
    const { data } = await api.post('/email-campaigns/templates', { name, message });
    return data;
  },

  deleteTemplate: async (id: string): Promise<void> => {
    await api.delete(`/email-campaigns/templates/${id}`);
  },

  getSettings: async (projectId?: string): Promise<MarketingSettings> => {
    const { data } = await api.get('/email-campaigns/settings', { params: projectId ? { projectId } : undefined });
    return data;
  },

  saveSettings: async (payload: {
    projectId?: string;
    marketing?: MarketingProviderSettings | null;
    marketingLimits?: { dailyCap: number | null; monthlyCap: number | null };
  }): Promise<{ success: boolean }> => {
    const { data } = await api.put('/email-campaigns/settings', payload);
    return data;
  },
};
