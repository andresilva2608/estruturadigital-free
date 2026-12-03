import api from './client';
import type { Product, ProductStats, Module, Lesson, Offer, PaginatedResponse, ApiResponse } from '@/lib/types';

export interface CreateProductData {
  name: string;
  description?: string;
  type: 'course' | 'ebook' | 'community' | 'mentorship' | 'file' | 'app' | 'EXTERNAL_APP';
  category?: string;
  price: number;
  billingType: 'one_time' | 'subscription';
  subscriptionPeriod?: 'monthly' | 'quarterly' | 'semiannual' | 'annual';
  trialDays?: number;
  showInShowcase?: boolean;
}

export interface UpdateProductData extends Partial<CreateProductData> {
  status?: 'draft' | 'published' | 'offline' | 'archived';
  thumbnail?: string;
  settings?: Record<string, unknown>;
  projectId?: string;
  checkoutConfig?: Record<string, unknown>;
}

export interface ProductsFilters {
  projectId?: string;
  status?: string;
  type?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export const productsApi = {
  // List products
  list: async (filters?: ProductsFilters): Promise<PaginatedResponse<Product & ProductStats>> => {
    const { data } = await api.get('/products', { params: filters });
    return data;
  },

  // Get single product
  getById: async (id: string): Promise<Product & ProductStats> => {
    const { data } = await api.get(`/products/${id}`);
    return data;
  },

  // Create product
  create: async (productData: CreateProductData): Promise<Product> => {
    const { data } = await api.post('/products', productData);
    return data;
  },

  // Update product
  update: async (id: string, productData: UpdateProductData): Promise<Product> => {
    const { data } = await api.put(`/products/${id}`, productData);
    return data;
  },

  // Delete product
  delete: async (id: string, keepVisibleToStudents = false): Promise<ApiResponse<null>> => {
    const { data } = await api.delete(`/products/${id}`, { params: { keepVisibleToStudents } });
    return data;
  },

  // Get product stats
  getStats: async (id: string): Promise<ProductStats> => {
    const { data } = await api.get(`/products/${id}/stats`);
    return data;
  },

  // ========== Modules ==========
  getModules: async (productId: string): Promise<Module[]> => {
    const { data } = await api.get(`/products/${productId}/modules`);
    return data.data;
  },

  createModule: async (productId: string, moduleData: Partial<Module>): Promise<Module> => {
    const { data } = await api.post(`/products/${productId}/modules`, moduleData);
    return data;
  },

  updateModule: async (productId: string, moduleId: string, moduleData: Partial<Module>): Promise<Module> => {
    const { data } = await api.put(`/products/${productId}/modules/${moduleId}`, moduleData);
    return data;
  },

  deleteModule: async (productId: string, moduleId: string): Promise<ApiResponse<null>> => {
    const { data } = await api.delete(`/products/${productId}/modules/${moduleId}`);
    return data;
  },

  reorderModules: async (productId: string, moduleIds: string[]): Promise<ApiResponse<null>> => {
    const { data } = await api.put(`/products/${productId}/modules/reorder`, { moduleIds });
    return data;
  },

  convertModuleToSubmodule: async (productId: string, moduleId: string, targetModuleId: string, order?: number): Promise<ApiResponse<{ submoduleId: string }>> => {
    const { data } = await api.put(`/products/${productId}/modules/${moduleId}/convert-to-submodule`, { targetModuleId, order });
    return data;
  },

  // ========== Offers ==========
  getOffers: async (productId: string): Promise<Offer[]> => {
    const { data } = await api.get(`/offers`, { params: { productId } });
    return data.data;
  },

  createOffer: async (offerData: Partial<Offer> & { productId?: string }): Promise<Offer> => {
    const { productId, ...body } = offerData;
    const { data } = await api.post('/offers', body, { params: { productId } });
    return data;
  },

  updateOffer: async (offerId: string, offerData: Partial<Offer> & { productId?: string }): Promise<Offer> => {
    const { productId, ...body } = offerData;
    const { data } = await api.put(`/offers/${offerId}`, body, { params: { productId } });
    return data;
  },

  deleteOffer: async (offerId: string, productId?: string): Promise<ApiResponse<null>> => {
    const { data } = await api.delete(`/offers/${offerId}`, { params: { productId } });
    return data;
  },

  // ========== Checkout Config ==========
  getCheckoutConfig: async (productId: string): Promise<Record<string, unknown>> => {
    const { data } = await api.get(`/products/${productId}/checkout`);
    return data;
  },

  updateCheckoutConfig: async (productId: string, config: Record<string, unknown>): Promise<Record<string, unknown>> => {
    const { data } = await api.put(`/products/${productId}/checkout`, config);
    return data;
  },
};

export default productsApi;
