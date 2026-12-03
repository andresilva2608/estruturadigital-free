import api from './client';
import type { Customer, CustomerStats, Enrollment, Purchase, PaginatedResponse, ApiResponse } from '@/lib/types';

export interface CreateCustomerData {
  name: string;
  email: string;
  phone?: string;
  cpf?: string;
  projectId?: string;
  products?: string[];
}

export interface UpdateCustomerData extends Partial<CreateCustomerData> {
  status?: 'active' | 'inactive' | 'blocked';
  avatar?: string;
  metadata?: Record<string, unknown>;
  password?: string;
}

export interface CustomersFilters {
  projectId?: string;
  status?: string;
  engagement?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export const customersApi = {
  // List customers — a tela de Clientes filtra/conta no cliente, então traz a base inteira por padrão
  list: async (filters?: CustomersFilters): Promise<PaginatedResponse<Customer & CustomerStats>> => {
    const { data } = await api.get('/customers', { params: { limit: 5000, ...filters } });
    return data;
  },

  // Get single customer
  getById: async (id: string): Promise<Customer & CustomerStats> => {
    const { data } = await api.get(`/customers/${id}`);
    return data;
  },

  // Create customer
  create: async (customerData: CreateCustomerData): Promise<Customer> => {
    const { data } = await api.post('/customers', customerData);
    return data;
  },

  // Update customer
  update: async (id: string, customerData: UpdateCustomerData): Promise<Customer> => {
    const { data } = await api.put(`/customers/${id}`, customerData);
    return data;
  },

  // Delete customer
  delete: async (id: string): Promise<ApiResponse<null>> => {
    const { data } = await api.delete(`/customers/${id}`);
    return data;
  },

  // Get customer enrollments
  getEnrollments: async (customerId: string): Promise<Enrollment[]> => {
    const { data } = await api.get(`/customers/${customerId}/enrollments`);
    return data.data || [];
  },

  // Get customer purchases
  getPurchases: async (customerId: string): Promise<Purchase[]> => {
    const { data } = await api.get(`/customers/${customerId}/purchases`);
    return data.data || [];
  },

  getRefunds: async (customerId: string): Promise<any[]> => {
    const { data } = await api.get(`/customers/${customerId}/refunds`);
    return data.data || [];
  },

  refundProducts: async (customerId: string, payload: { productIds?: string[]; refundAll?: boolean; reason?: string }) => {
    const { data } = await api.post(`/customers/${customerId}/refunds`, payload);
    return data;
  },

  // Get customer progress
  getProgress: async (customerId: string): Promise<Record<string, unknown>> => {
    const { data } = await api.get(`/customers/${customerId}/progress`);
    return data;
  },

  // Send magic link
  sendMagicLink: async (
    customerId: string,
    sendVia: 'whatsapp' | 'email' | 'none'
  ): Promise<{ success: boolean; magicLink: string; expiresIn?: string; sendVia?: string; messageSent?: boolean; warning?: string }> => {
    const storedUser = localStorage.getItem('user');
    const user = storedUser ? JSON.parse(storedUser) : {};
    const companyId = user.companyId;
    const projectId = user.projectId;

    const { data } = await api.post(`/auth/magic-link`, {
      customerId,
      companyId,
      projectId,
      sendVia,
    });
    return data;
  },
  // Repair broken bump enrollments (old orders used config UUID instead of productId)
  repairEnrollments: async (customerId: string): Promise<{ success: boolean; fixed: number; details: string[]; unresolved: string[] }> => {
    const { data } = await api.post(`/customers/${customerId}/repair-enrollments`);
    return data;
  },
};

export default customersApi;
