import api from './client';
import type { Certificate, PaginatedResponse } from '@/lib/types';

export interface CertificatesFilters {
  projectId?: string;
  productId?: string;
  customerId?: string;
  page?: number;
  limit?: number;
}

export const certificatesApi = {
  // List certificates (admin)
  list: async (filters?: CertificatesFilters): Promise<PaginatedResponse<Certificate>> => {
    const { data } = await api.get('/certificates', { params: filters });
    return data;
  },

  // Request certificate generation (publishes to the worker; customerId is derived from the authed user)
  request: async (productId: string): Promise<{ success: boolean; messageId: string }> => {
    const { data } = await api.post('/certificates/request', { productId });
    return data;
  },

  // Get download URL
  getDownloadUrl: async (id: string): Promise<{ url: string }> => {
    const { data } = await api.get(`/certificates/${id}/download`);
    return data;
  },
};

export default certificatesApi;
