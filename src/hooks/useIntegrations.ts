import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { projectsApi } from "@/lib/api/projects";
import { toast } from "sonner";

const integrationKeys = {
  webhooks: (projectId: string) => ["webhooks", projectId] as const,
  n8nFlows: (projectId: string) => ["n8n-flows", projectId] as const,
};

// ========== Webhooks ==========

export function useWebhooks(projectId: string) {
  return useQuery({
    queryKey: integrationKeys.webhooks(projectId),
    queryFn: () => projectsApi.getWebhooks(projectId),
    enabled: !!projectId,
  });
}

export function useAddWebhook(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (webhook: Record<string, unknown>) => projectsApi.addWebhook(projectId, webhook),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: integrationKeys.webhooks(projectId) });
      toast.success("Webhook adicionado com sucesso!");
    },
    onError: (error: Error) => toast.error(error.message || "Erro ao adicionar webhook"),
  });
}

export function useUpdateWebhook(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ webhookId, data }: { webhookId: string; data: Record<string, unknown> }) =>
      projectsApi.updateWebhook(projectId, webhookId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: integrationKeys.webhooks(projectId) });
      toast.success("Webhook atualizado!");
    },
    onError: (error: Error) => toast.error(error.message || "Erro ao atualizar webhook"),
  });
}

export function useDeleteWebhook(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (webhookId: string) => projectsApi.deleteWebhook(projectId, webhookId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: integrationKeys.webhooks(projectId) });
      toast.success("Webhook removido!");
    },
    onError: (error: Error) => toast.error(error.message || "Erro ao remover webhook"),
  });
}

// ========== N8n Flows ==========

export function useN8nFlows(projectId: string) {
  return useQuery({
    queryKey: integrationKeys.n8nFlows(projectId),
    queryFn: () => projectsApi.getN8nFlows(projectId),
    enabled: !!projectId,
  });
}

export function useAddN8nFlow(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (flow: Record<string, unknown>) => projectsApi.addN8nFlow(projectId, flow),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: integrationKeys.n8nFlows(projectId) });
      toast.success("Fluxo N8n adicionado com sucesso!");
    },
    onError: (error: Error) => toast.error(error.message || "Erro ao adicionar fluxo N8n"),
  });
}
