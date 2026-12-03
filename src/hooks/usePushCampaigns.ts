import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { pushCampaignsApi, type PushCampaignPayload } from '@/lib/api/pushCampaigns';

const KEY = ['push-campaigns'];

export const usePushCampaigns = (projectId?: string) => useQuery({
  queryKey: [...KEY, 'list', projectId || 'all'],
  queryFn: () => pushCampaignsApi.list(projectId),
});

export const usePushCampaign = (id?: string) => useQuery({
  queryKey: [...KEY, 'detail', id],
  queryFn: () => pushCampaignsApi.get(id!),
  enabled: !!id && id !== 'new',
});

export const usePushCampaignMetrics = (id?: string, active?: boolean) => useQuery({
  queryKey: [...KEY, 'metrics', id],
  queryFn: () => pushCampaignsApi.metrics(id!),
  enabled: !!id && id !== 'new',
  refetchInterval: active ? 60_000 : false,
});

export const usePushAudienceCount = (projectId?: string, productId?: string, excludes?: string[]) => useQuery({
  queryKey: [...KEY, 'audience', projectId, productId || '-', (excludes || []).join(',')],
  queryFn: () => pushCampaignsApi.audienceCount(projectId!, productId, excludes),
  enabled: !!projectId,
  staleTime: 120_000,
});

const errorMessage = (error: any) => error?.response?.data?.error || 'Não foi possível concluir a ação';

export function useCreatePushCampaign() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (payload: PushCampaignPayload) => pushCampaignsApi.create(payload),
    onSuccess: () => { client.invalidateQueries({ queryKey: KEY }); toast.success('Campanha push criada!'); },
    onError: (error: any) => toast.error(errorMessage(error)),
  });
}

export function useUpdatePushCampaign() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<PushCampaignPayload> }) => pushCampaignsApi.update(id, data),
    onSuccess: () => { client.invalidateQueries({ queryKey: KEY }); toast.success('Campanha salva!'); },
    onError: (error: any) => toast.error(errorMessage(error)),
  });
}

export function useDeletePushCampaign() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: pushCampaignsApi.remove,
    onSuccess: () => { client.invalidateQueries({ queryKey: KEY }); toast.success('Campanha excluída'); },
    onError: (error: any) => toast.error(errorMessage(error)),
  });
}

const action = (fn: (id: string) => Promise<{ success: boolean }>, message: string) => () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => { client.invalidateQueries({ queryKey: KEY }); toast.success(message); },
    onError: (error: any) => toast.error(errorMessage(error)),
  });
};

export const useSchedulePushCampaign = action(pushCampaignsApi.schedule, 'Campanha push agendada!');
export const usePausePushCampaign = action(pushCampaignsApi.pause, 'Campanha pausada');
export const useResumePushCampaign = action(pushCampaignsApi.resume, 'Campanha retomada');
export const useCancelPushCampaign = action(pushCampaignsApi.cancel, 'Campanha cancelada');

