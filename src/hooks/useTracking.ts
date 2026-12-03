import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { projectsApi } from "@/lib/api/projects";
import { trackingApi } from "@/lib/api/tracking";
import { toast } from "sonner";

const trackingKeys = {
  config: (projectId: string) => ["tracking-config", projectId] as const,
  events: (filters?: Record<string, unknown>) => ["tracking-events", filters] as const,
  funnel: (projectId: string, period: string) => ["funnel-stats", projectId, period] as const,
};

// ========== Tracking Config (Pixels, Scripts) ==========

export function useTrackingConfig(projectId: string) {
  return useQuery({
    queryKey: trackingKeys.config(projectId),
    queryFn: async () => {
      const project = await projectsApi.getById(projectId);
      const settings = (project as any)?.settings || {};
      const saved = (project as any)?.integrations?.tracking || {};
      return { project, settings, pixels: saved.pixels || [], utmConfig: saved.utmConfig || {} };
    },
    enabled: !!projectId,
  });
}

export function useSaveTrackingConfig(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { settingsPatch: Record<string, unknown> }) => {
      const fresh = await projectsApi.getById(projectId);
      const existing = ((fresh as any)?.settings || {}) as Record<string, unknown>;
      return projectsApi.update(projectId, {
        settings: { ...existing, ...payload.settingsPatch } as any,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: trackingKeys.config(projectId) });
      queryClient.invalidateQueries({ queryKey: ["project", projectId] });
      queryClient.invalidateQueries({ queryKey: ["tracking-verify", projectId] });
      toast.success("Configuração de tracking salva!");
    },
    onError: (error: Error) => toast.error(error.message || "Erro ao salvar tracking"),
  });
}

// ========== Tracking Events ==========

export function useTrackingVerify(projectId: string) {
  return useQuery({
    queryKey: ["tracking-verify", projectId],
    queryFn: () => trackingApi.verify(projectId),
    enabled: !!projectId,
    staleTime: 30_000,
  });
}

export function useTrackingEvents(filters?: Record<string, unknown>) {
  const projectId = (filters as { projectId?: string } | undefined)?.projectId;
  return useQuery({
    queryKey: trackingKeys.events(filters),
    queryFn: () => trackingApi.listEvents(filters as any),
    enabled: !!projectId,
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
}

// ========== Funnel Stats ==========

export function useFunnelStats(projectId: string, period: string) {
  const dateRange = getDateRange(period);
  return useQuery({
    queryKey: trackingKeys.funnel(projectId, period),
    queryFn: () => trackingApi.getFunnelStats(projectId, dateRange.start, dateRange.end),
    enabled: !!projectId,
  });
}

function getDateRange(period: string) {
  const end = new Date().toISOString().split("T")[0];
  const start = new Date();
  switch (period) {
    case "7d": start.setDate(start.getDate() - 7); break;
    case "30d": start.setDate(start.getDate() - 30); break;
    case "90d": start.setDate(start.getDate() - 90); break;
    default: start.setDate(start.getDate() - 7);
  }
  return { start: start.toISOString().split("T")[0], end };
}
