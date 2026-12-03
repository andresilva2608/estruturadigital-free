import api from './client';
import type { Lesson, ContentBlock, Module, Submodule, ApiResponse } from '@/lib/types';

export interface CreateLessonData {
  moduleId: string;
  submoduleId?: string;
  productId: string;
  title: string;
  description?: string;
  order?: number;
  isFree?: boolean;
  isPublished?: boolean;
  content?: Lesson['content'];
}

export interface UpdateLessonData extends Partial<CreateLessonData> {
  status?: 'draft' | 'published';
  duration?: number;
  content?: Record<string, unknown>;
}

export const lessonsApi = {
  // Get single lesson with content blocks
  getById: async (id: string): Promise<Lesson> => {
    const { data } = await api.get(`/lessons/${id}`);
    return data;
  },

  // Create lesson (sends moduleId/productId in body - backend reads from body)
  create: async (lessonData: CreateLessonData): Promise<Lesson> => {
    const { data } = await api.post('/lessons', lessonData);
    return data;
  },

  // Update lesson
  update: async (id: string, lessonData: UpdateLessonData): Promise<Lesson> => {
    const { data } = await api.put(`/lessons/${id}`, lessonData);
    return data;
  },

  // Delete lesson
  delete: async (id: string): Promise<ApiResponse<null>> => {
    const { data } = await api.delete(`/lessons/${id}`);
    return data;
  },

  // Update content blocks
  updateBlocks: async (lessonId: string, blocks: ContentBlock[]): Promise<Lesson> => {
    const { data } = await api.put(`/lessons/${lessonId}/blocks`, { contentBlocks: blocks });
    return data;
  },

  // Reorder lessons within module
  reorder: async (moduleId: string, lessonIds: string[]): Promise<ApiResponse<null>> => {
    const { data } = await api.put(`/lessons/modules/${moduleId}/lessons/reorder`, { lessonIds });
    return data;
  },

  reorderSubmodules: async (moduleId: string, submoduleIds: string[]): Promise<ApiResponse<null>> => {
    const { data } = await api.put(`/lessons/modules/${moduleId}/submodules/reorder`, { submoduleIds });
    return data;
  },

  reorderModuleLessons: async (moduleId: string, lessonIds: string[]): Promise<ApiResponse<null>> => {
    const { data } = await api.put(`/lessons/modules/${moduleId}/lessons/reorder`, { lessonIds });
    return data;
  },

  reorderSubmoduleLessons: async (submoduleId: string, lessonIds: string[]): Promise<ApiResponse<null>> => {
    const { data } = await api.put(`/lessons/submodules/${submoduleId}/lessons/reorder`, { lessonIds });
    return data;
  },

  moveLesson: async (lessonId: string, targetModuleId: string, targetSubmoduleId?: string, order?: number): Promise<ApiResponse<{ lessonId: string }>> => {
    const { data } = await api.put(`/lessons/${lessonId}/move`, { moduleId: targetModuleId, submoduleId: targetSubmoduleId, order });
    return data;
  },

  moveSubmodule: async (submoduleId: string, targetModuleId: string): Promise<ApiResponse<null>> => {
    const { data } = await api.patch(`/lessons/submodules/${submoduleId}/move`, { targetModuleId });
    return data;
  },

  convertSubmoduleToModule: async (submoduleId: string, productId: string, order?: number): Promise<ApiResponse<{ moduleId: string }>> => {
    const { data } = await api.put(`/lessons/submodules/${submoduleId}/convert-to-module`, { productId, order });
    return data;
  },

  // ========== Modules ==========
  getModuleById: async (id: string): Promise<Module> => {
    const { data } = await api.get(`/lessons/modules/${id}`);
    return data;
  },

  // ========== Submodules ==========
  getSubmodules: async (moduleId: string): Promise<Submodule[]> => {
    const { data } = await api.get(`/lessons/modules/${moduleId}/submodules`);
    return data.data;
  },

  createSubmodule: async (moduleId: string, submoduleData: Partial<Submodule>): Promise<Submodule> => {
    const { data } = await api.post(`/lessons/modules/${moduleId}/submodules`, submoduleData);
    return data;
  },

  updateSubmodule: async (submoduleId: string, submoduleData: Partial<Submodule>): Promise<Submodule> => {
    const { data } = await api.put(`/lessons/submodules/${submoduleId}`, submoduleData);
    return data;
  },

  deleteSubmodule: async (submoduleId: string): Promise<ApiResponse<null>> => {
    const { data } = await api.delete(`/lessons/submodules/${submoduleId}`);
    return data;
  },
};

export default lessonsApi;
