import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { financeApi, type FinanceConfig, type FinanceExpense } from '@/lib/api/finance';
import { toast } from 'sonner';

export const useFinanceAdSpend = (range: { startDate: string; endDate: string }) =>
  useQuery({ queryKey: ['finance', 'ad-spend', range], queryFn: () => financeApi.getAdSpend(range),
    enabled: !!range.startDate && !!range.endDate && range.startDate <= range.endDate,
    staleTime: 300_000, refetchInterval: 300_000, retry: 1 });

export const useFinanceConfig = () =>
  useQuery({ queryKey: ['finance', 'config'], queryFn: financeApi.getConfig });

export const useUpdateFinanceConfig = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: Partial<FinanceConfig>) => financeApi.updateConfig(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['finance', 'config'] });
      toast.success('Configuração salva!');
    },
    onError: () => toast.error('Erro ao salvar configuração.'),
  });
};

export const useFinanceExpenses = () =>
  useQuery({ queryKey: ['finance', 'expenses'], queryFn: financeApi.getExpenses });

export const useCreateFinanceExpense = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: Omit<FinanceExpense, 'id'>) => financeApi.createExpense(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['finance', 'expenses'] });
      toast.success('Despesa adicionada!');
    },
    onError: () => toast.error('Erro ao adicionar despesa.'),
  });
};

export const useUpdateFinanceExpense = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Omit<FinanceExpense, 'id'> }) =>
      financeApi.updateExpense(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['finance', 'expenses'] });
      toast.success('Despesa atualizada!');
    },
    onError: () => toast.error('Erro ao atualizar despesa.'),
  });
};

export const useDeleteFinanceExpense = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => financeApi.deleteExpense(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['finance', 'expenses'] });
      toast.success('Despesa removida!');
    },
    onError: () => toast.error('Erro ao remover despesa.'),
  });
};
