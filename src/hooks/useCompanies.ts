import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { companiesApi, type CreateCompanyData, type UpdateCompanyData, type CompaniesFilters } from '@/lib/api/companies';
import type { CompanyModules, CompanyLimits } from '@/lib/types';
import { toast } from 'sonner';

export const useCompanies = (filters?: CompaniesFilters) => {
  return useQuery({
    queryKey: ['companies', filters],
    queryFn: () => companiesApi.list(filters),
  });
};

export const useCompany = (id: string) => {
  return useQuery({
    queryKey: ['company', id],
    queryFn: () => companiesApi.getById(id),
    enabled: !!id,
  });
};

export const useCompanyStats = (id: string) => {
  return useQuery({
    queryKey: ['company', id, 'stats'],
    queryFn: () => companiesApi.getStats(id),
    enabled: !!id,
  });
};

export const useCreateCompany = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (data: CreateCompanyData) => companiesApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['companies'] });
      toast.success('Empresa criada com sucesso!');
    },
    onError: () => {
      toast.error('Erro ao criar empresa');
    },
  });
};

export const useUpdateCompany = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateCompanyData }) => companiesApi.update(id, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: ['companies'] });
      queryClient.invalidateQueries({ queryKey: ['company', id] });
      toast.success('Empresa atualizada com sucesso!');
    },
    onError: () => {
      toast.error('Erro ao atualizar empresa');
    },
  });
};

export const useDeleteCompany = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (id: string) => companiesApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['companies'] });
      toast.success('Empresa removida com sucesso!');
    },
    onError: () => {
      toast.error('Erro ao remover empresa');
    },
  });
};

export const useImpersonateCompany = () => {
  return useMutation({
    mutationFn: (companyId: string) => companiesApi.impersonate(companyId),
    onSuccess: ({ token }) => {
      if (token) {
        localStorage.setItem('originalToken', localStorage.getItem('authToken') || '');
        localStorage.setItem('authToken', token);
        localStorage.setItem('impersonating', 'true');
        window.location.href = '/admin';
      }
      toast.success('Acessando como empresa...');
    },
    onError: () => {
      toast.error('Erro ao acessar empresa');
    },
  });
};

export const useUpdateCompanyFeatures = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, features }: { id: string; features: Record<string, boolean> }) =>
      companiesApi.updateFeatures(id, features),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: ['companies'] });
      queryClient.invalidateQueries({ queryKey: ['company', id] });
      toast.success('Features atualizadas com sucesso!');
    },
    onError: () => {
      toast.error('Erro ao atualizar features');
    },
  });
};

export const useUpdateCompanyModules = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, modules }: { id: string; modules: CompanyModules }) =>
      companiesApi.updateModules(id, modules),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: ['companies'] });
      queryClient.invalidateQueries({ queryKey: ['company', id] });
      toast.success('Módulos atualizados com sucesso!');
    },
    onError: () => {
      toast.error('Erro ao atualizar módulos');
    },
  });
};

export const useUpdateCompanyLimits = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, limits }: { id: string; limits: Partial<CompanyLimits> }) =>
      companiesApi.updateLimits(id, limits),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: ['companies'] });
      queryClient.invalidateQueries({ queryKey: ['company', id] });
      toast.success('Limites atualizados com sucesso!');
    },
    onError: () => {
      toast.error('Erro ao atualizar limites');
    },
  });
};

export const useApplyPlanTemplate = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, templateId }: { id: string; templateId: string }) =>
      companiesApi.applyPlanTemplate(id, templateId),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: ['companies'] });
      queryClient.invalidateQueries({ queryKey: ['company', id] });
      queryClient.invalidateQueries({ queryKey: ['company', id, 'usage'] });
      toast.success('Plano aplicado com sucesso!');
    },
    onError: () => {
      toast.error('Erro ao aplicar plano');
    },
  });
};

export const useCompanyUsage = (id: string) => {
  return useQuery({
    queryKey: ['company', id, 'usage'],
    queryFn: () => companiesApi.getUsage(id),
    enabled: !!id,
    staleTime: 60 * 1000, // 1 min
  });
};
