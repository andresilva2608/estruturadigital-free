import api from './client';
import type { Comment, PaginatedResponse, ApiResponse } from '@/lib/types';

export interface CreateCommentData {
  lessonId: string;
  productId: string;
  content: string;
}

export interface ReplyCommentData {
  content: string;
}

export interface CommentsFilters {
  projectId?: string;
  productId?: string;
  lessonId?: string;
  status?: 'pending' | 'approved' | 'rejected';
  search?: string;
  page?: number;
  limit?: number;
}

export const commentsApi = {
  // List comments (admin)
  list: async (filters?: CommentsFilters): Promise<PaginatedResponse<Comment>> => {
    const { data } = await api.get('/comments', { params: filters });
    return data;
  },

  // Get single comment
  getById: async (id: string): Promise<Comment> => {
    const { data } = await api.get(`/comments/${id}`);
    return data;
  },

  // Create comment (student)
  create: async (commentData: CreateCommentData): Promise<Comment> => {
    const { data } = await api.post('/comments', commentData);
    return data;
  },

  // Reply to comment (admin)
  reply: async (id: string, replyData: ReplyCommentData): Promise<Comment> => {
    const { data } = await api.post(`/comments/${id}/reply`, replyData);
    return data;
  },

  // Approve comment
  approve: async (id: string): Promise<Comment> => {
    const { data } = await api.put(`/comments/${id}`, { status: 'approved' });
    return data;
  },

  // Reject comment
  reject: async (id: string): Promise<Comment> => {
    const { data } = await api.put(`/comments/${id}`, { status: 'rejected' });
    return data;
  },

  // Toggle private visibility
  togglePrivate: async (id: string, isPrivate: boolean): Promise<Comment> => {
    const { data } = await api.put(`/comments/${id}`, { isPrivate });
    return data;
  },

  // Delete comment
  delete: async (id: string): Promise<ApiResponse<null>> => {
    const { data } = await api.delete(`/comments/${id}`);
    return data;
  },
};

export default commentsApi;
