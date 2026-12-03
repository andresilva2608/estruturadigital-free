import { api } from "./index";

export interface Lead {
  id: string;
  email: string;
  name?: string;
  phone?: string;
  cpf?: string;
  productId: string;
  offerId?: string;
  companyId: string;
  projectId: string;
  status: 'new' | 'contacting' | 'negotiation' | 'won' | 'lost' | 'archived';
  step?: string;
  source?: string;
  channel?: string;
  utm?: { source?: string; medium?: string; campaign?: string; content?: string; term?: string };
  attribution?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  lastInteraction: string;
  history?: Array<{
    action: string;
    timestamp: string;
    details: string;
  }>;
}

export const leadsApi = {
  // Public/Protected
  save: async (data: Partial<Lead> & { previousEmail?: string }) => {
    const { data: response } = await api.post("/leads", data);
    return response;
  },

  // Admin
  list: async (params?: { status?: string; limit?: number }) => {
    const { data } = await api.get("/leads", { params });
    return data as Lead[];
  },

  updateStatus: async (id: string, status: string) => {
    const { data } = await api.put(`/leads/${id}/status`, { status });
    return data;
  },

  update: async (id: string, updates: Partial<Lead>) => {
    const { data } = await api.put(`/leads/${id}`, updates);
    return data;
  },

  delete: async (id: string) => {
    const { data } = await api.delete(`/leads/${id}`);
    return data;
  },
};
