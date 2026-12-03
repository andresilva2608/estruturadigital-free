import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { commentsApi, CommentsFilters, ReplyCommentData } from "@/lib/api/comments";
import type { Comment } from "@/lib/types";
import { toast } from "sonner";

// Query keys
const commentKeys = {
  all: ["comments"] as const,
  list: (filters?: CommentsFilters) => ["comments", "list", filters] as const,
  detail: (id: string) => ["comments", id] as const,
};

// ========== Queries ==========

export function useComments(filters?: CommentsFilters) {
  return useQuery({
    queryKey: commentKeys.list(filters),
    queryFn: () => commentsApi.list(filters),
    staleTime: 1000 * 60 * 2, // 2 minutes
  });
}

export function useComment(commentId: string) {
  return useQuery({
    queryKey: commentKeys.detail(commentId),
    queryFn: () => commentsApi.getById(commentId),
    enabled: !!commentId,
  });
}

// ========== Mutations ==========

export function useReplyComment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ commentId, reply }: { commentId: string; reply: string }) =>
      commentsApi.reply(commentId, { content: reply }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: commentKeys.all });
      toast.success("Resposta enviada com sucesso!");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Erro ao enviar resposta");
    },
  });
}

export function useApproveComment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (commentId: string) => commentsApi.approve(commentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: commentKeys.all });
      toast.success("Comentário aprovado!");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Erro ao aprovar comentário");
    },
  });
}

export function useRejectComment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (commentId: string) => commentsApi.reject(commentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: commentKeys.all });
      toast.success("Comentário rejeitado!");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Erro ao rejeitar comentário");
    },
  });
}

export function useTogglePrivateComment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ commentId, isPrivate }: { commentId: string; isPrivate: boolean }) =>
      commentsApi.togglePrivate(commentId, isPrivate),
    onSuccess: (_data, { isPrivate }) => {
      queryClient.invalidateQueries({ queryKey: commentKeys.all });
      toast.success(isPrivate ? "Comentário tornado privado!" : "Comentário tornado público!");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Erro ao alterar visibilidade");
    },
  });
}

export function useDeleteComment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (commentId: string) => commentsApi.delete(commentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: commentKeys.all });
      toast.success("Comentário removido!");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Erro ao remover comentário");
    },
  });
}
