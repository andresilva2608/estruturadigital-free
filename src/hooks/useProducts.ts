import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { productsApi, type CreateProductData, type UpdateProductData, type ProductsFilters } from '@/lib/api/products';
import { toast } from 'sonner';

export const useProducts = (projectId?: string) => {
  const filters: ProductsFilters | undefined = projectId ? { projectId } : undefined;
  return useQuery({
    queryKey: ['products', filters],
    queryFn: () => productsApi.list(filters),
  });
};

export const useProduct = (id: string) => {
  return useQuery({
    queryKey: ['product', id],
    queryFn: () => productsApi.getById(id),
    enabled: !!id,
  });
};

export const useProductStats = (id: string) => {
  return useQuery({
    queryKey: ['product', id, 'stats'],
    queryFn: () => productsApi.getStats(id),
    enabled: !!id,
    staleTime: 60_000,
  });
};

export const useProductModules = (productId: string) => {
  return useQuery({
    queryKey: ['product', productId, 'modules'],
    queryFn: () => productsApi.getModules(productId),
    enabled: !!productId,
  });
};

export const useProductOffers = (productId: string) => {
  return useQuery({
    queryKey: ['product', productId, 'offers'],
    queryFn: () => productsApi.getOffers(productId),
    enabled: !!productId,
  });
};

export const useCreateProduct = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (data: CreateProductData) => productsApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      toast.success('Produto criado com sucesso!');
      queryClient.invalidateQueries({ queryKey: ['analytics', 'dashboard'] });
    },
    onError: () => {
      toast.error('Erro ao criar produto');
    },
  });
};

export const useUpdateProduct = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateProductData }) => productsApi.update(id, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['product', id] });
      toast.success('Produto atualizado com sucesso!');
      queryClient.invalidateQueries({ queryKey: ['analytics', 'dashboard'] });
    },
    onError: () => {
      toast.error('Erro ao atualizar produto');
    },
  });
};

export const useDeleteProduct = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ id, keepVisibleToStudents }: { id: string; keepVisibleToStudents?: boolean }) =>
      productsApi.delete(id, keepVisibleToStudents),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      toast.success('Produto removido com sucesso!');
      queryClient.invalidateQueries({ queryKey: ['analytics', 'dashboard'] });
    },
    onError: () => {
      toast.error('Erro ao remover produto');
    },
  });
};

export const useCreateModule = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ productId, data }: { productId: string; data: Parameters<typeof productsApi.createModule>[1] }) =>
      productsApi.createModule(productId, data),
    onSuccess: (_, { productId }) => {
      queryClient.invalidateQueries({ queryKey: ['product', productId, 'modules'] });
      toast.success('Módulo criado com sucesso!');
    },
    onError: () => {
      toast.error('Erro ao criar módulo');
    },
  });
};

// useCreateOffer moved to src/hooks/useOffers.ts
