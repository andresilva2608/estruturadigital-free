import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  emailCampaignsApi,
  type CampaignMessage,
  type CampaignPayload,
  type MarketingProviderSettings,
} from '@/lib/api/emailCampaigns';

const KEY = ['email-campaigns'];

export const useEmailCampaigns = (projectId?: string) =>
  useQuery({
    queryKey: [...KEY, 'list', projectId || 'all'],
    queryFn: () => emailCampaignsApi.list(projectId),
  });

export const useEmailCampaign = (id?: string) =>
  useQuery({
    queryKey: [...KEY, 'detail', id],
    queryFn: () => emailCampaignsApi.get(id!),
    enabled: !!id && id !== 'new',
  });

export const useEmailCampaignMetrics = (id?: string, sending?: boolean) =>
  useQuery({
    queryKey: [...KEY, 'metrics', id],
    queryFn: () => emailCampaignsApi.metrics(id!),
    enabled: !!id && id !== 'new',
    // custo Firestore: nunca abaixo de 60s (regra do projeto)
    refetchInterval: sending ? 60_000 : false,
  });

export const useAudienceCount = (projectId?: string, productId?: string, excludeProductIds?: string[]) =>
  useQuery({
    queryKey: [...KEY, 'audience', projectId, productId || '-', (excludeProductIds || []).join(',') || '-'],
    queryFn: () => emailCampaignsApi.audienceCount(projectId!, productId || undefined, excludeProductIds),
    enabled: !!projectId,
    staleTime: 120_000,
  });

export const useMarketingSettings = (projectId?: string) =>
  useQuery({
    queryKey: [...KEY, 'settings', projectId || 'company'],
    queryFn: () => emailCampaignsApi.getSettings(projectId),
  });

export const useSaveMarketingSettings = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      projectId?: string;
      marketing?: MarketingProviderSettings | null;
      marketingLimits?: { dailyCap: number | null; monthlyCap: number | null };
    }) => emailCampaignsApi.saveSettings(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [...KEY, 'settings'] });
      toast.success('Configurações de marketing salvas!');
    },
    onError: (err: any) => toast.error(err?.response?.data?.error || 'Erro ao salvar configurações'),
  });
};

export const useCreateEmailCampaign = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CampaignPayload) => emailCampaignsApi.create(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEY });
      toast.success('Campanha criada!');
    },
    onError: (err: any) => toast.error(err?.response?.data?.error || 'Erro ao criar campanha'),
  });
};

export const useUpdateEmailCampaign = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: CampaignPayload }) => emailCampaignsApi.update(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEY });
      toast.success('Campanha salva!');
    },
    onError: (err: any) => toast.error(err?.response?.data?.error || 'Erro ao salvar campanha'),
  });
};

export const useDeleteEmailCampaign = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => emailCampaignsApi.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEY });
      toast.success('Campanha excluída');
    },
    onError: (err: any) => toast.error(err?.response?.data?.error || 'Erro ao excluir campanha'),
  });
};

const actionHook = (
  fn: (id: string) => Promise<{ success: boolean }>,
  okMsg: string,
) => () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEY });
      toast.success(okMsg);
    },
    onError: (err: any) => toast.error(err?.response?.data?.error || 'Não foi possível concluir a ação'),
  });
};

export const useScheduleEmailCampaign = actionHook(emailCampaignsApi.schedule, 'Campanha agendada! 🚀');
export const usePauseEmailCampaign = actionHook(emailCampaignsApi.pause, 'Campanha pausada');
export const useResumeEmailCampaign = actionHook(emailCampaignsApi.resume, 'Campanha retomada');
export const useCancelEmailCampaign = actionHook(emailCampaignsApi.cancel, 'Campanha cancelada');

export const useEmailTemplates = () =>
  useQuery({
    queryKey: [...KEY, 'templates'],
    queryFn: emailCampaignsApi.listTemplates,
  });

export const useSaveEmailTemplate = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ name, message }: { name: string; message: Partial<CampaignMessage> }) =>
      emailCampaignsApi.saveTemplate(name, message),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [...KEY, 'templates'] });
      toast.success('Template salvo!');
    },
    onError: (err: any) => toast.error(err?.response?.data?.error || 'Erro ao salvar template'),
  });
};

export const useDeleteEmailTemplate = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => emailCampaignsApi.deleteTemplate(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [...KEY, 'templates'] });
      toast.success('Template excluído');
    },
    onError: (err: any) => toast.error(err?.response?.data?.error || 'Erro ao excluir template'),
  });
};

export const useSendTestEmail = () =>
  useMutation({
    mutationFn: ({ projectId, email, message, campaignId }: { projectId: string; email: string; message: Partial<CampaignMessage>; campaignId?: string }) =>
      emailCampaignsApi.sendTest(projectId, email, message, campaignId),
    onSuccess: (r) => toast.success(`E-mail de teste enviado via ${r.provider}! Confira sua caixa de entrada.`),
    onError: (err: any) => toast.error(err?.response?.data?.error || 'Falha ao enviar teste'),
  });
