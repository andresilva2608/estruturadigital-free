import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { planTemplatesApi, type CreatePlanTemplateData, type UpdatePlanTemplateData } from '@/lib/api/planTemplates';
import { toast } from 'sonner';

export const usePlanTemplates = () => {
  return useQuery({
    queryKey: ['plan-templates'],
    queryFn: () => planTemplatesApi.list(),
    staleTime: 5 * 60 * 1000, // 5 min — templates don't change often
  });
};

export const usePlanTemplate = (id: string) => {
  return useQuery({
    queryKey: ['plan-template', id],
    queryFn: () => planTemplatesApi.getById(id),
    enabled: !!id,
  });
};

export const useCreatePlanTemplate = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreatePlanTemplateData) => planTemplatesApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['plan-templates'] });
      toast.success('Plano criado com sucesso!');
    },
    onError: () => {
      toast.error('Erro ao criar plano');
    },
  });
};

export const useUpdatePlanTemplate = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdatePlanTemplateData }) =>
      planTemplatesApi.update(id, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: ['plan-templates'] });
      queryClient.invalidateQueries({ queryKey: ['plan-template', id] });
      toast.success('Plano atualizado com sucesso!');
    },
    onError: () => {
      toast.error('Erro ao atualizar plano');
    },
  });
};

export const useDeletePlanTemplate = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => planTemplatesApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['plan-templates'] });
      toast.success('Plano removido com sucesso!');
    },
    onError: () => {
      toast.error('Erro ao remover plano');
    },
  });
};
