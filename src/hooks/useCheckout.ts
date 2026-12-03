import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { productsApi } from "@/lib/api/products";
import { toast } from "sonner";

const checkoutKeys = {
  config: (productId: string) => ["checkout-config", productId] as const,
};

export function useCheckoutConfig(productId: string) {
  return useQuery({
    queryKey: checkoutKeys.config(productId),
    queryFn: () => productsApi.getCheckoutConfig(productId),
    enabled: !!productId,
  });
}

export function useSaveCheckoutConfig(productId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (config: Record<string, unknown>) =>
      productsApi.updateCheckoutConfig(productId, config),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: checkoutKeys.config(productId) });
      toast.success("Checkout salvo com sucesso!");
    },
    onError: (error: Error) => toast.error(error.message || "Erro ao salvar checkout"),
  });
}
