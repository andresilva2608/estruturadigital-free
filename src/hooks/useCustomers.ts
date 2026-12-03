import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { customersApi, type CreateCustomerData, type UpdateCustomerData, type CustomersFilters } from '@/lib/api/customers';
import { toast } from 'sonner';

export const useCustomers = (filters?: CustomersFilters) => {
  return useQuery({
    queryKey: ['customers', filters],
    queryFn: () => customersApi.list(filters),
  });
};

export const useCustomer = (id: string) => {
  return useQuery({
    queryKey: ['customer', id],
    queryFn: () => customersApi.getById(id),
    enabled: !!id,
  });
};

export const useCustomerEnrollments = (customerId: string) => {
  return useQuery({
    queryKey: ['customer', customerId, 'enrollments'],
    queryFn: () => customersApi.getEnrollments(customerId),
    enabled: !!customerId,
  });
};

export const useCustomerPurchases = (customerId: string) => {
  return useQuery({
    queryKey: ['customer', customerId, 'purchases'],
    queryFn: () => customersApi.getPurchases(customerId),
    enabled: !!customerId,
  });
};

export const useCustomerRefunds = (customerId: string) => {
  return useQuery({
    queryKey: ['customer', customerId, 'refunds'],
    queryFn: () => customersApi.getRefunds(customerId),
    enabled: !!customerId,
  });
};

export const useRefundCustomerProducts = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ customerId, productIds, refundAll, reason }: { customerId: string; productIds?: string[]; refundAll?: boolean; reason?: string }) =>
      customersApi.refundProducts(customerId, { productIds, refundAll, reason }),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      queryClient.invalidateQueries({ queryKey: ['customer', vars.customerId] });
      queryClient.invalidateQueries({ queryKey: ['customer', vars.customerId, 'purchases'] });
      queryClient.invalidateQueries({ queryKey: ['customer', vars.customerId, 'refunds'] });
      queryClient.invalidateQueries({ queryKey: ['customer', vars.customerId, 'enrollments'] });
      toast.success('Reembolso processado!');
    },
    onError: () => toast.error('Erro ao reembolsar'),
  });
};

export const useCreateCustomer = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (data: CreateCustomerData) => customersApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      toast.success('Cliente criado com sucesso!');
    },
    onError: () => {
      toast.error('Erro ao criar cliente');
    },
  });
};

export const useUpdateCustomer = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateCustomerData }) => customersApi.update(id, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      queryClient.invalidateQueries({ queryKey: ['customer', id] });
      toast.success('Cliente atualizado com sucesso!');
    },
    onError: () => {
      toast.error('Erro ao atualizar cliente');
    },
  });
};

export const useDeleteCustomer = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (id: string) => customersApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      toast.success('Cliente removido com sucesso!');
    },
    onError: () => {
      toast.error('Erro ao remover cliente');
    },
  });
};

export const useSendMagicLink = () => {
  return useMutation({
    mutationFn: ({ customerId, sendVia }: { customerId: string; sendVia: 'whatsapp' | 'email' | 'none' }) =>
      customersApi.sendMagicLink(customerId, sendVia),
    onError: () => toast.error('Erro ao gerar link mágico'),
  });
};

export const useRepairEnrollments = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (customerId: string) => customersApi.repairEnrollments(customerId),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      if (data.fixed > 0) {
        toast.success(`${data.fixed} matrícula(s) de order bump corrigida(s) com sucesso!`);
      } else {
        toast.info('Nenhuma matrícula quebrada encontrada.');
      }
    },
    onError: () => toast.error('Erro ao reparar matrículas'),
  });
};
