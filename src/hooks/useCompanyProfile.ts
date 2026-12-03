import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { companiesApi, type UpdateCompanyData } from '@/lib/api/companies';
import { toast } from 'sonner';

export const useCompanyProfile = (companyId?: string) => {
  return useQuery({
    queryKey: ['company-profile', companyId],
    queryFn: () => companiesApi.getMyCompany(),
    enabled: !!companyId,
    staleTime: 30 * 1000, // 30s — picks up feature flag changes quickly
    refetchOnMount: 'always',
    refetchOnWindowFocus: true, // override global false
    refetchInterval: 5 * 60 * 1000, // poll every 5 min for feature flag updates
  });
};

// ─── BYOK de IA (admin coloca a credencial dele) ───

export const useUpdateCompanyProfile = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ data }: { id: string; data: UpdateCompanyData }) => companiesApi.updateMyCompany(data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: ['company-profile', id] });
      toast.success('Dados da empresa atualizados!');
    },
    onError: () => {
      toast.error('Erro ao atualizar dados da empresa');
    },
  });
};
