import api from './client';
import type { Project, ProjectTheme, ProjectBranding, ProjectIntegrations, PaginatedResponse, ApiResponse } from '@/lib/types';

export interface CreateProjectData {
  name: string;
  slug: string;
  theme?: Partial<ProjectTheme>;
  branding?: Partial<ProjectBranding>;
}

export interface UpdateProjectData extends Partial<CreateProjectData> {
  domain?: string;
  appDomain?: string;
  payDomain?: string;
  razaoSocial?: string;
  cnpj?: string;
  status?: 'active' | 'draft' | 'archived';
  integrations?: Partial<ProjectIntegrations>;
  settings?: Record<string, unknown>;
}

export interface ProjectsFilters {
  status?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface WebhookTestResult {
  success: boolean;
  reachable: boolean;
  statusCode: number | null;
  latencyMs: number;
  validationMode?: 'delivery' | 'reachability';
  error?: string;
}

export const projectsApi = {
  // List all projects (for current company)
  list: async (filters?: ProjectsFilters): Promise<PaginatedResponse<Project>> => {
    const { data } = await api.get('/projects', { params: filters });
    return data;
  },

  // Get single project
  getById: async (id: string): Promise<Project> => {
    const { data } = await api.get(`/projects/${id}`);
    return data;
  },

  // Create new project
  create: async (projectData: CreateProjectData): Promise<Project> => {
    const { data } = await api.post('/projects', projectData);
    return data;
  },

  // Update project
  update: async (id: string, projectData: UpdateProjectData): Promise<Project> => {
    const { data } = await api.put(`/projects/${id}`, projectData);
    return data;
  },

  // Delete project
  delete: async (id: string): Promise<ApiResponse<null>> => {
    const { data } = await api.delete(`/projects/${id}`);
    return data;
  },

  // Get project stats
  getStats: async (id: string): Promise<Record<string, unknown>> => {
    const { data } = await api.get(`/projects/${id}/stats`);
    return data;
  },

  // Update domain
  updateDomain: async (id: string, domain: string): Promise<Project> => {
    const { data } = await api.put(`/projects/${id}/domain`, { domain });
    return data;
  },

  // Webhooks (via /integrations endpoint)
  getWebhooks: async (_projectId: string) => {
    const { data } = await api.get(`/integrations`);
    return data.webhooks || [];
  },

  addWebhook: async (_projectId: string, webhook: Record<string, unknown>) => {
    const { data } = await api.post(`/integrations/webhooks`, webhook);
    return data;
  },

  updateWebhook: async (_projectId: string, webhookId: string, webhook: Record<string, unknown>) => {
    const { data } = await api.put(`/integrations/webhooks/${webhookId}`, webhook);
    return data;
  },

  deleteWebhook: async (_projectId: string, webhookId: string) => {
    const { data } = await api.delete(`/integrations/webhooks/${webhookId}`);
    return data;
  },

  testWebhook: async (
    _projectId: string,
    webhook: { url: string; name?: string; platform?: string }
  ): Promise<WebhookTestResult> => {
    const { data } = await api.post(`/integrations/webhooks/test`, webhook);
    return data;
  },

  // N8n Flows (via /integrations endpoint)
  getN8nFlows: async (_projectId: string) => {
    const { data } = await api.get(`/integrations`);
    return data.n8nFlows || [];
  },

  addN8nFlow: async (_projectId: string, flow: Record<string, unknown>) => {
    const { data } = await api.post(`/integrations/n8n-flows`, flow);
    return data;
  },
};

export default projectsApi;
