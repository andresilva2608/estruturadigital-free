import api from './client';
import type { Ticket, TicketMessage, PaginatedResponse, ApiResponse } from '@/lib/types';

export interface CreateTicketData {
  subject: string;
  type: 'question' | 'bug' | 'feature' | 'billing' | 'other' | 'support';
  priority?: 'low' | 'medium' | 'high' | 'urgent';
  content?: string;
  message?: string;
  source?: 'b2b' | 'b2c';
}

export interface UpdateTicketData {
  status?: 'open' | 'in_progress' | 'resolved' | 'closed';
  priority?: 'low' | 'medium' | 'high' | 'urgent';
  assignedTo?: string;
}

export interface TicketsFilters {
  projectId?: string;
  status?: string;
  priority?: string;
  type?: string;
  search?: string;
  page?: number;
  limit?: number;
  source?: string;
}

export const ticketsApi = {
  // List tickets (admin)
  list: async (filters?: TicketsFilters): Promise<PaginatedResponse<Ticket>> => {
    const { data } = await api.get('/tickets', { params: filters });
    return data;
  },

  // Get single ticket with messages
  getById: async (id: string): Promise<Ticket & { messages: TicketMessage[] }> => {
    const { data } = await api.get(`/tickets/${id}`);
    return data;
  },

  // Create ticket
  create: async (ticketData: CreateTicketData): Promise<Ticket> => {
    const payload = {
      ...ticketData,
      message: ticketData.message || ticketData.content,
    };
    const { data } = await api.post('/tickets', payload);
    return data;
  },

  // Update ticket
  update: async (id: string, ticketData: UpdateTicketData): Promise<Ticket> => {
    const { data } = await api.put(`/tickets/${id}`, ticketData);
    return data;
  },

  // Add message to ticket
  addMessage: async (ticketId: string, content: string, attachments?: string[]): Promise<TicketMessage> => {
    const { data } = await api.post(`/tickets/${ticketId}/messages`, { content, attachments });
    return data;
  },

  // Close ticket
  close: async (id: string): Promise<Ticket> => {
    const { data } = await api.put(`/tickets/${id}`, { status: 'closed' });
    return data;
  },

  // Resolve ticket
  resolve: async (id: string): Promise<Ticket> => {
    const { data } = await api.put(`/tickets/${id}`, { status: 'resolved' });
    return data;
  },

  // Delete ticket (remove em todos os lugares, inclusive para o aluno)
  remove: async (id: string): Promise<{ success: boolean }> => {
    const { data } = await api.delete(`/tickets/${id}`);
    return data;
  },
};

export default ticketsApi;
