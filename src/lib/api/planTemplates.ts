import api from './client';
import type { PlanTemplate } from '@/lib/types';

export interface CreatePlanTemplateData {
  id: string;
  name: string;
  description?: string;
  color?: string;
  limits: PlanTemplate['limits'];
  modules: PlanTemplate['modules'];
}

export type UpdatePlanTemplateData = Partial<Omit<CreatePlanTemplateData, 'id'>>;

export const planTemplatesApi = {
  list: async (): Promise<PlanTemplate[]> => {
    const { data } = await api.get('/plan-templates');
    return data.data;
  },

  getById: async (id: string): Promise<PlanTemplate> => {
    const { data } = await api.get(`/plan-templates/${id}`);
    return data;
  },

  create: async (payload: CreatePlanTemplateData): Promise<PlanTemplate> => {
    const { data } = await api.post('/plan-templates', payload);
    return data;
  },

  update: async (id: string, payload: UpdatePlanTemplateData): Promise<PlanTemplate> => {
    const { data } = await api.put(`/plan-templates/${id}`, payload);
    return data;
  },

  delete: async (id: string): Promise<void> => {
    await api.delete(`/plan-templates/${id}`);
  },
};

export default planTemplatesApi;
