import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { productsApi } from "@/lib/api/products";
import type { Offer } from "@/lib/types";
import { toast } from "sonner";

// Query keys
const offerKeys = {
  all: ["offers"] as const,
  list: (productId: string) => ["offers", "list", productId] as const,
  detail: (offerId: string) => ["offers", offerId] as const,
};

// ========== Queries ==========

export function useOffers(productId: string) {
  return useQuery({
    queryKey: offerKeys.list(productId),
    queryFn: () => productsApi.getOffers(productId),
    enabled: !!productId,
    staleTime: 1000 * 60 * 5, // 5 minutes
  });
}

// ========== Mutations ==========

export function useCreateOffer(productId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (offerData: Partial<Offer>) =>
      productsApi.createOffer({ ...offerData, productId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: offerKeys.list(productId) });
      toast.success("Oferta criada com sucesso!");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Erro ao criar oferta");
    },
  });
}

export function useUpdateOffer(productId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ offerId, data }: { offerId: string; data: Partial<Offer> }) =>
      productsApi.updateOffer(offerId, { ...data, productId }),
    onSuccess: (_, { offerId }) => {
      queryClient.invalidateQueries({ queryKey: offerKeys.list(productId) });
      queryClient.invalidateQueries({ queryKey: offerKeys.detail(offerId) });
      toast.success("Oferta atualizada!");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Erro ao atualizar oferta");
    },
  });
}

export function useDeleteOffer(productId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (offerId: string) =>
      productsApi.deleteOffer(offerId, productId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: offerKeys.list(productId) });
      toast.success("Oferta removida!");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Erro ao remover oferta");
    },
  });
}
