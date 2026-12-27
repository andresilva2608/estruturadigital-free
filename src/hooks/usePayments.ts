import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { paymentsApi, type ProcessPaymentData, type ClaimFreeData, type StripeConfig, type StripeKeys } from '@/lib/api/payments';
import { toast } from 'sonner';

export const useMercadoPagoConfig = () => {
  return useQuery({
    queryKey: ['mp-config'],
    queryFn: () => paymentsApi.getConfig(),
  });
};

export const useStripeConfig = () => {
  return useQuery<StripeConfig>({
    queryKey: ['stripe-config'],
    queryFn: () => paymentsApi.getStripeConfig(),
  });
};

export const useSaveMercadoPagoConfig = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (config: { accessToken: string; publicKey?: string; sandbox?: boolean }) =>
      paymentsApi.saveConfig(config),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mp-config'] });
      toast.success('Configuração do Mercado Pago salva!');
    },
    onError: () => {
      toast.error('Erro ao salvar configuração');
    },
  });
};

export const useDisconnectMercadoPago = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => paymentsApi.disconnectMercadoPago(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mp-config'] });
      toast.success('Mercado Pago desconectado');
    },
    onError: () => {
      toast.error('Erro ao desconectar Mercado Pago');
    },
  });
};

export const useDisconnectStripe = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => paymentsApi.disconnectStripe(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stripe-config'] });
      toast.success('Stripe desconectado');
    },
    onError: () => {
      toast.error('Erro ao desconectar Stripe');
    },
  });
};

export const useSaveStripeConfig = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (config: StripeKeys) => paymentsApi.saveStripeConfig(config),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stripe-config'] });
      toast.success('Configuração do Stripe salva!');
    },
    onError: (error: { response?: { data?: { error?: string } } }) => {
      toast.error(error.response?.data?.error || 'Erro ao salvar configuração da Stripe');
    },
  });
};

export const useCheckoutData = (offerId: string) => {
  return useQuery({
    queryKey: ['checkout', offerId],
    queryFn: () => paymentsApi.getCheckout(offerId),
    enabled: !!offerId,
  });
};

export const useCreatePreference = () => {
  return useMutation({
    mutationFn: paymentsApi.createPreference,
    onError: () => {
      toast.error('Erro ao processar pagamento');
    },
  });
};

export const useProcessPayment = () => {
  return useMutation({
    mutationFn: (data: ProcessPaymentData) => paymentsApi.processPayment(data),
    onError: () => {
      toast.error('Erro ao processar pagamento');
    },
  });
};

export const useClaimFree = () => {
  return useMutation({
    mutationFn: (data: ClaimFreeData) => paymentsApi.claimFree(data),
    onError: () => {
      toast.error('Erro ao liberar acesso. Tente novamente.');
    },
  });
};

export const useOrderStatus = (orderId: string, options?: { enabled?: boolean; refetchInterval?: number }) => {
  return useQuery({
    queryKey: ['order-status', orderId],
    queryFn: () => paymentsApi.getOrderStatus(orderId),
    enabled: options?.enabled ?? !!orderId,
    refetchInterval: options?.refetchInterval,
  });
};

export const useOrders = (filters?: { status?: string; page?: number; limit?: number }) => {
  return useQuery({
    queryKey: ['orders', filters],
    queryFn: () => paymentsApi.listOrders(filters),
  });
};

export const useTestMercadoPagoConfig = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (accessToken?: string) => paymentsApi.testConfig(accessToken),
    onSuccess: (data) => {
      if (data.valid) {
        queryClient.invalidateQueries({ queryKey: ['mp-config'] });
      }
    },
  });
};

export const useProductPaymentConfig = (productId: string) => {
  return useQuery({
    queryKey: ['product-payment-config', productId],
    queryFn: () => paymentsApi.getProductConfig(productId),
    enabled: !!productId,
  });
};

export const useSaveProductPaymentConfig = (productId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (config: { accessToken?: string; publicKey?: string; clear?: boolean }) =>
      paymentsApi.saveProductConfig(productId, config),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['product-payment-config', productId] });
    },
  });
};
