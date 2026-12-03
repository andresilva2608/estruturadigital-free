import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { studentApi, type UpdateProfileData } from '@/lib/api/student';
import { trackingApi } from '@/lib/api/tracking';
import { toast } from 'sonner';

// ========== Project Config ==========
export const useStudentProjectConfig = () => {
  return useQuery({
    queryKey: ['student', 'project-config'],
    queryFn: () => studentApi.getProjectConfig(),
    staleTime: 5 * 60 * 1000, // cache for 5 minutes
  });
};

// ========== Home ==========
export const useStudentHome = () => {
  return useQuery({
    queryKey: ['student', 'home'],
    queryFn: () => studentApi.getHome(),
  });
};

// ========== Products ==========
export const useStudentProducts = () => {
  return useQuery({
    queryKey: ['student', 'products'],
    queryFn: () => studentApi.getProducts(),
  });
};

export const useStudentProduct = (id: string) => {
  return useQuery({
    queryKey: ['student', 'product', id],
    queryFn: () => studentApi.getProduct(id),
    enabled: !!id,
    staleTime: 15 * 60 * 1000, // estrutura do curso não muda durante a sessão
  });
};

// ========== Lessons ==========
export const useStudentLesson = (id: string) => {
  return useQuery({
    queryKey: ['student', 'lesson', id],
    queryFn: () => studentApi.getLesson(id),
    enabled: !!id,
    staleTime: 10 * 60 * 1000, // conteúdo da aula não muda durante a sessão
  });
};

export const useCompleteLesson = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ lessonId, productId }: { lessonId: string; productId: string }) =>
      studentApi.completeLesson(lessonId, productId),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['student', 'progress'] });
      queryClient.invalidateQueries({ queryKey: ['student', 'products'] });
      if (variables.productId) {
        queryClient.invalidateQueries({ queryKey: ['student', 'product', variables.productId] });
      }
      toast.success('Aula concluída!');
    },
    onError: () => {
      toast.error('Erro ao marcar aula como concluída');
    },
  });
};

export const useUncompleteLesson = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ lessonId, productId }: { lessonId: string; productId: string }) =>
      studentApi.uncompleteLesson(lessonId, productId),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['student', 'progress'] });
      queryClient.invalidateQueries({ queryKey: ['student', 'products'] });
      if (variables.productId) {
        queryClient.invalidateQueries({ queryKey: ['student', 'product', variables.productId] });
      }
      toast.success('Aula desmarcada como concluída');
    },
    onError: () => {
      toast.error('Erro ao desmarcar aula');
    },
  });
};

// ========== Progress ==========
export const useStudentProgress = () => {
  return useQuery({
    queryKey: ['student', 'progress'],
    queryFn: () => studentApi.getProgress(),
  });
};

// ========== Certificates ==========
export const useStudentCertificates = () => {
  return useQuery({
    queryKey: ['student', 'certificates'],
    queryFn: () => studentApi.getCertificates(),
  });
};

export const useDownloadCertificate = () => {
  return useMutation({
    mutationFn: (id: string) => studentApi.downloadCertificate(id),
    onSuccess: ({ url }) => {
      if (url) {
        window.open(url, '_blank');
      }
    },
    onError: () => {
      toast.error('Erro ao baixar certificado');
    },
  });
};

// ========== Favorites ==========
export const useStudentFavorites = () => {
  return useQuery({
    queryKey: ['student', 'favorites'],
    queryFn: () => studentApi.getFavorites(),
  });
};

export const useAddFavorite = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ lessonId, productId }: { lessonId: string; productId?: string }) =>
      studentApi.addFavorite(lessonId, productId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student', 'favorites'] });
      toast.success('Adicionado aos favoritos!');
    },
    onError: (error: any) => {
      const message = error?.response?.data?.error || 'Erro ao adicionar aos favoritos';
      toast.error(message);
    },
  });
};

export const useRemoveFavorite = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (favoriteId: string) => studentApi.removeFavorite(favoriteId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student', 'favorites'] });
      toast.success('Removido dos favoritos');
    },
    onError: () => {
      toast.error('Erro ao remover dos favoritos');
    },
  });
};

// ========== Profile ==========
export const useStudentProfile = () => {
  return useQuery({
    queryKey: ['student', 'profile'],
    queryFn: () => studentApi.getProfile(),
  });
};

export const useStudentPurchases = () => {
  return useQuery({
    queryKey: ['student', 'purchases'],
    queryFn: () => studentApi.getPurchases(),
  });
};

export const useStudentSubscriptions = () => {
  return useQuery({
    queryKey: ['student', 'subscriptions'],
    queryFn: () => studentApi.getSubscriptions(),
  });
};

export const useLessonRating = (lessonId: string, productId: string) => {
  return useQuery({
    queryKey: ['student', 'lesson-rating', lessonId, productId],
    queryFn: () => studentApi.getLessonRating(lessonId, productId),
    enabled: !!lessonId && !!productId,
  });
};

export const useRateLesson = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ lessonId, productId, rating }: { lessonId: string; productId: string; rating: number }) =>
      studentApi.rateLesson(lessonId, productId, rating),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: ['student', 'lesson-rating', vars.lessonId, vars.productId] });
      toast.success(`Você avaliou esta aula com ${vars.rating} estrelas!`);
    },
    onError: () => toast.error('Não foi possível salvar a avaliação'),
  });
};

export const useUpdateStudentProfile = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (data: UpdateProfileData) => studentApi.updateProfile(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student', 'profile'] });
      toast.success('Perfil atualizado!');
    },
    onError: () => {
      toast.error('Erro ao atualizar perfil');
    },
  });
};

// ========== Tickets ==========
export const useStudentTickets = () => {
  return useQuery({
    queryKey: ['student', 'tickets'],
    queryFn: () => studentApi.getTickets(),
  });
};

export const useCreateStudentTicket = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: studentApi.createTicket,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student', 'tickets'] });
      toast.success('Ticket criado com sucesso!');
    },
    onError: () => {
      toast.error('Erro ao criar ticket');
    },
  });
};

// ========== Tracking ==========
export const useTrackEvent = () => {
  return useMutation({
    mutationFn: trackingApi.track,
  });
};
