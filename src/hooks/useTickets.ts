import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ticketsApi, type TicketsFilters, type CreateTicketData, type UpdateTicketData } from '@/lib/api/tickets';
import { toast } from 'sonner';

// ========== List Tickets ==========
export const useTickets = (filters?: TicketsFilters) => {
  return useQuery({
    queryKey: ['tickets', filters],
    queryFn: () => ticketsApi.list(filters),
  });
};

// ========== Get Single Ticket ==========
export const useTicket = (id: string) => {
  return useQuery({
    queryKey: ['tickets', id],
    queryFn: () => ticketsApi.getById(id),
    enabled: !!id,
  });
};

// ========== Create Ticket ==========
export const useCreateTicket = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (data: CreateTicketData) => ticketsApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
      toast.success('Ticket criado com sucesso!');
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
    onError: () => {
      toast.error('Erro ao criar ticket');
    },
  });
};

// ========== Update Ticket ==========
export const useUpdateTicket = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateTicketData }) => ticketsApi.update(id, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
      queryClient.invalidateQueries({ queryKey: ['tickets', id] });
      toast.success('Ticket atualizado!');
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
    onError: () => {
      toast.error('Erro ao atualizar ticket');
    },
  });
};

// ========== Add Message ==========
export const useAddTicketMessage = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ ticketId, content, attachments }: { ticketId: string; content: string; attachments?: string[] }) => 
      ticketsApi.addMessage(ticketId, content, attachments),
    onSuccess: (_, { ticketId }) => {
      queryClient.invalidateQueries({ queryKey: ['tickets', ticketId] });
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
      toast.success('Resposta enviada!');
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
    onError: () => {
      toast.error('Erro ao enviar resposta');
    },
  });
};

// ========== Close Ticket ==========
export const useCloseTicket = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (id: string) => ticketsApi.close(id),
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
      queryClient.invalidateQueries({ queryKey: ['tickets', id] });
      toast.success('Ticket encerrado!');
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
    onError: () => {
      toast.error('Erro ao encerrar ticket');
    },
  });
};

// ========== Delete Ticket ==========
export const useDeleteTicket = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => ticketsApi.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
      toast.success('Chamado excluído!');
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
    onError: () => {
      toast.error('Erro ao excluir chamado');
    },
  });
};

// ========== B2B Tickets (Admin → SuperAdmin) ==========
export const useB2BTickets = () => {
  return useQuery({
    queryKey: ['tickets', 'b2b'],
    queryFn: () => ticketsApi.list({ source: 'b2b' }),
  });
};

export const useCreateB2BTicket = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Omit<CreateTicketData, 'source'>) =>
      ticketsApi.create({ ...data, source: 'b2b' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tickets', 'b2b'] });
      toast.success('Chamado aberto com sucesso!');
    },
    onError: () => toast.error('Erro ao abrir chamado'),
  });
};

export const useAddB2BMessage = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ ticketId, content }: { ticketId: string; content: string }) =>
      ticketsApi.addMessage(ticketId, content),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tickets', 'b2b'] });
      toast.success('Mensagem enviada!');
    },
    onError: () => toast.error('Erro ao enviar mensagem'),
  });
};

// ========== Resolve Ticket ==========
export const useResolveTicket = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (id: string) => ticketsApi.resolve(id),
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
      queryClient.invalidateQueries({ queryKey: ['tickets', id] });
      toast.success('Ticket resolvido!');
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
    onError: () => {
      toast.error('Erro ao resolver ticket');
    },
  });
};
