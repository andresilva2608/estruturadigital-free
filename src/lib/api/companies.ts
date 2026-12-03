import api from './client';
import type { Company, CompanyStats, CompanyModules, CompanyLimits, CompanyUsage, PaginatedResponse, ApiResponse } from '@/lib/types';

export interface CreateCompanyData {
  name: string;
  email: string;
  phone: string;
  plan: 'starter' | 'pro' | 'enterprise';
}

export interface UpdateCompanyData extends Partial<CreateCompanyData> {
  status?: 'active' | 'pending' | 'suspended';
}

export interface CompaniesFilters {
  status?: string;
  plan?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export const companiesApi = {
  // List all companies (superadmin)
  list: async (filters?: CompaniesFilters): Promise<PaginatedResponse<Company>> => {
    const { data } = await api.get('/companies', { params: filters });
    return data;
  },

  // Get single company
  getById: async (id: string): Promise<Company> => {
    const { data } = await api.get(`/companies/${id}`);
    return data;
  },

  // Get own company (admin)
  getMyCompany: async (): Promise<Company> => {
    const { data } = await api.get('/companies/me');
    return data;
  },

  // Update own company (admin)
  updateMyCompany: async (companyData: UpdateCompanyData): Promise<Company> => {
    const { data } = await api.put('/companies/me', companyData);
    return data;
  },

  // Create new company
  create: async (companyData: CreateCompanyData): Promise<Company> => {
    const { data } = await api.post('/companies', companyData);
    return data;
  },

  // Update company
  update: async (id: string, companyData: UpdateCompanyData): Promise<Company> => {
    const { data } = await api.put(`/companies/${id}`, companyData);
    return data;
  },

  // Delete company
  delete: async (id: string): Promise<ApiResponse<null>> => {
    const { data } = await api.delete(`/companies/${id}`);
    return data;
  },

  // Get company stats
  getStats: async (id: string): Promise<CompanyStats> => {
    const { data } = await api.get(`/companies/${id}/stats`);
    return data;
  },

  // Impersonate company (superadmin)
  impersonate: async (companyId: string): Promise<{ token: string }> => {
    const { data } = await api.post(`/superadmin/impersonate/${companyId}`);
    return data;
  },

  // Update company features (superadmin)
  updateFeatures: async (id: string, features: Record<string, boolean>): Promise<{ id: string; features: Record<string, boolean> }> => {
    const { data } = await api.put(`/companies/${id}/features`, features);
    return data;
  },

  // Update company modules (superadmin)
  updateModules: async (id: string, modules: CompanyModules): Promise<{ id: string; modules: CompanyModules }> => {
    const { data } = await api.put(`/companies/${id}/modules`, modules);
    return data;
  },

  // Override company limits (superadmin)
  updateLimits: async (id: string, limits: Partial<CompanyLimits>): Promise<{ id: string; limits: CompanyLimits }> => {
    const { data } = await api.put(`/companies/${id}/limits`, limits);
    return data;
  },

  // Apply plan template to company (superadmin)
  applyPlanTemplate: async (id: string, templateId: string): Promise<{ id: string; templateId: string }> => {
    const { data } = await api.post(`/companies/${id}/apply-plan`, { templateId });
    return data;
  },

  // Get current resource usage for a company (superadmin)
  getUsage: async (id: string): Promise<CompanyUsage> => {
    const { data } = await api.get(`/companies/${id}/usage`);
    return data;
  },

};

export default companiesApi;
