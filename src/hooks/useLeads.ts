import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { leadsApi } from "@/lib/api/leads";
import { toast } from "sonner";

export const useLeads = (params?: { status?: string; limit?: number }) => {
  return useQuery({
    queryKey: ['leads', params],
    queryFn: async () => {
      try {
        const data = await leadsApi.list(params);
        return Array.isArray(data) ? data : [];
      } catch (error) {
        console.error("Error fetching leads:", error);
        return [];
      }
    },
    // Poll every 2min for new leads (cada poll custa leituras no Firestore)
    refetchInterval: 120000,
  });
};

export const useUpdateLeadStatus = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => 
      leadsApi.updateStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      toast.success("Status do lead atualizado!");
    },
    onError: () => toast.error("Erro ao atualizar status"),
  });
};

export const useUpdateLead = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...updates }: { id: string; name?: string; email?: string; phone?: string; cpf?: string }) => 
      leadsApi.update(id, updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      toast.success("Lead atualizado com sucesso!");
    },
    onError: () => toast.error("Erro ao atualizar lead"),
  });
};

export const useArchiveLead = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => leadsApi.updateStatus(id, 'archived'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      toast.success("Lead arquivado com sucesso!");
    },
    onError: () => toast.error("Erro ao arquivar lead"),
  });
};

export const useDeleteLead = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => leadsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      toast.success("Lead arquivado com sucesso!");
    },
    onError: () => toast.error("Erro ao arquivar lead"),
  });
};
