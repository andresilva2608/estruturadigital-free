import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { skyadsApi } from '@/lib/api/skyads';
import { toast } from 'sonner';

export const useSkyAdsDashboard = (params: { accountId?: string; dateRange?: string }) =>
  useQuery({
    queryKey: ['skyads', 'dashboard', params.accountId, params.dateRange],
    queryFn: () => skyadsApi.getDashboardSummary(params),
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
  });

export const useSkyAdsAccounts = () =>
  useQuery({ queryKey: ['skyads', 'accounts'], queryFn: skyadsApi.getAccounts });

export const useDeleteSkyAdsAccount = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: skyadsApi.deleteAccount,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['skyads', 'accounts'] }); toast.success('Conta removida'); },
    onError: () => toast.error('Erro ao remover conta'),
  });
};

export const useSyncSkyAdsAccount = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: skyadsApi.syncAccount,
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['skyads'] });
      const c = data?.counts;
      toast.success(`Sincronizado! ${c?.campaigns || 0} campanhas, ${c?.adsets || 0} conjuntos, ${c?.ads || 0} anúncios`);
    },
    onError: () => toast.error('Erro ao sincronizar conta'),
  });
};

export const useSkyAdsMetaBusinesses = (enabled = false) =>
  useQuery({ queryKey: ['skyads', 'meta-businesses'], queryFn: skyadsApi.getMetaBusinesses, enabled });

export const useSkyAdsBusinessAdAccounts = (businessId: string | null) =>
  useQuery({ queryKey: ['skyads', 'meta-bm-accounts', businessId], queryFn: () => skyadsApi.getBusinessAdAccounts(businessId!), enabled: !!businessId });

export const useSkyAdsMetaDirectAccounts = (enabled = false) =>
  useQuery({ queryKey: ['skyads', 'meta-direct-accounts'], queryFn: skyadsApi.getMetaDirectAccounts, enabled });

export const useConnectSelectedAccounts = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: skyadsApi.connectSelectedAccounts,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['skyads', 'accounts'] }); toast.success('Contas conectadas com sucesso!'); },
    onError: () => toast.error('Erro ao conectar contas selecionadas'),
  });
};
