import { useState } from "react";
import { motion } from "framer-motion";
import {
  MessageSquare,
  Search,
  MoreVertical,
  Reply,
  Trash2,
  Edit2,
  Check,
  X,
  Bell,
  Clock,
  User,
  Package,
  Loader2,
  Lock,
  Unlock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  useComments,
  useReplyComment,
  useApproveComment,
  useDeleteComment,
  useTogglePrivateComment,
} from "@/hooks/useComments";
import type { Comment } from "@/lib/types";

// Admin profiles are no longer hardcoded - reply is sent as the authenticated admin user

const statusColors: Record<string, string> = {
  pending: "bg-warning/20 text-warning",
  approved: "bg-primary/20 text-primary",
  rejected: "bg-destructive/20 text-destructive",
  replied: "bg-primary/20 text-primary",
  resolved: "bg-success/20 text-success",
};

const statusLabels: Record<string, string> = {
  pending: "Pendente",
  approved: "Aprovado",
  rejected: "Rejeitado",
  replied: "Respondido",
  resolved: "Resolvido",
};

export default function CommentsPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  // Removed hardcoded admin profiles - replies are sent as the authenticated user
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState("");
  const [editingReply, setEditingReply] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");
  const [deleteDialog, setDeleteDialog] = useState<string | null>(null);

  // API hooks
  const { data: commentsData, isLoading, error } = useComments({
    status: statusFilter !== "all" ? (statusFilter as 'pending' | 'approved' | 'rejected') : undefined,
    search: searchTerm || undefined,
  });

  const replyMutation = useReplyComment();
  const approveMutation = useApproveComment();
  const deleteMutation = useDeleteComment();
  const togglePrivateMutation = useTogglePrivateComment();

  const comments = commentsData?.data || [];
  const products = Array.from(new Set(comments.map((c) => c.productName).filter(Boolean)));

  const filteredComments = comments.filter((comment) => {
    const matchesSearch =
      !searchTerm ||
      comment.content.toLowerCase().includes(searchTerm.toLowerCase()) ||
      comment.customerName?.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesSearch;
  });

  const handleReply = (commentId: string) => {
    if (!replyContent.trim()) return;
    replyMutation.mutate(
      { commentId, reply: replyContent },
      {
        onSuccess: () => {
          setReplyingTo(null);
          setReplyContent("");
        },
      }
    );
  };

  const handleEditReply = (commentId: string) => {
    if (!editContent.trim()) return;
    replyMutation.mutate(
      { commentId, reply: editContent },
      {
        onSuccess: () => {
          setEditingReply(null);
          setEditContent("");
        },
      }
    );
  };

  const handleDeleteComment = (commentId: string) => {
    deleteMutation.mutate(commentId, {
      onSuccess: () => setDeleteDialog(null),
    });
  };

  const handleMarkResolved = (commentId: string) => {
    approveMutation.mutate(commentId);
  };

  const formatDate = (dateInput: string | Date) => {
    const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
    return date.toLocaleString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const pendingCount = comments.filter((c) => c.status === "pending").length;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-8 w-24" />
        </div>
        <div className="grid gap-4 md:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <Skeleton key={i} className="h-40" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <MessageSquare className="h-12 w-12 text-muted-foreground mb-4" />
        <h2 className="text-lg font-semibold">Erro ao carregar comentários</h2>
        <p className="text-sm text-muted-foreground">Tente novamente mais tarde</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold flex items-center gap-2">
            <MessageSquare className="h-6 w-6 text-primary" />
            Comentários
          </h1>
          <p className="text-sm text-muted-foreground">
            Gerencie comentários de todos os produtos
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="py-1 px-3">
            <Bell className="h-3 w-3 mr-1" />
            {pendingCount} pendentes
          </Badge>
        </div>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-lg border border-border bg-card p-4"
        >
          <p className="text-sm text-muted-foreground">Total de Comentários</p>
          <p className="text-2xl font-bold font-display">{comments.length}</p>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="rounded-lg border border-border bg-card p-4"
        >
          <p className="text-sm text-muted-foreground">Pendentes</p>
          <p className="text-2xl font-bold font-display text-warning">{pendingCount}</p>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="rounded-lg border border-border bg-card p-4"
        >
          <p className="text-sm text-muted-foreground">Aprovados</p>
          <p className="text-2xl font-bold font-display text-primary">
            {comments.filter((c) => c.status === "approved").length}
          </p>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="rounded-lg border border-border bg-card p-4"
        >
          <p className="text-sm text-muted-foreground">Rejeitados</p>
          <p className="text-2xl font-bold font-display text-destructive">
            {comments.filter((c) => c.status === "rejected").length}
          </p>
        </motion.div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar comentários..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 bg-muted/50 border-transparent"
          />
        </div>
        <div className="flex gap-2 flex-wrap">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[140px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="pending">Pendentes</SelectItem>
              <SelectItem value="approved">Aprovados</SelectItem>
              <SelectItem value="rejected">Rejeitados</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Comments List */}
      {filteredComments.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <MessageSquare className="h-12 w-12 text-muted-foreground mb-4" />
          <h3 className="text-lg font-medium">Nenhum comentário encontrado</h3>
          <p className="text-sm text-muted-foreground mt-1">
            {searchTerm ? "Tente ajustar os filtros de busca" : "Os comentários dos alunos aparecerão aqui"}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredComments.map((comment, index) => (
            <motion.div
              key={comment.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
            >
              <Card className="border-border">
                <CardContent className="p-4">
                  <div className="flex items-start gap-4">
                    <Avatar>
                      <AvatarImage src={comment.customerAvatar} />
                      <AvatarFallback className="bg-primary/20 text-primary">
                        {comment.customerName?.split(" ").map((n) => n[0]).join("") || "?"}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium">{comment.customerName || "Anônimo"}</span>
                        <Badge className={statusColors[comment.status]}>
                          {statusLabels[comment.status] || comment.status}
                        </Badge>
                        {comment.isPrivate && (
                          <Badge className="bg-amber-500/20 text-amber-600 gap-1">
                            <Lock className="h-3 w-3" />
                            Privado
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground mt-1 flex-wrap">
                        {comment.productName && (
                          <>
                            <span className="flex items-center gap-1">
                              <Package className="h-3 w-3" />
                              {comment.productName}
                            </span>
                            <span>•</span>
                          </>
                        )}
                        {comment.lessonTitle && (
                          <>
                            <span>{comment.lessonTitle}</span>
                            <span>•</span>
                          </>
                        )}
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {formatDate(comment.createdAt)}
                        </span>
                      </div>
                      <p className="mt-3 text-foreground">{comment.content}</p>

                      {/* Reply Section */}
                      {comment.reply && (
                        <div className="mt-4 p-3 bg-muted rounded-lg border-l-2 border-primary">
                          {editingReply === comment.id ? (
                            <div className="space-y-2">
                              <Textarea
                                value={editContent}
                                onChange={(e) => setEditContent(e.target.value)}
                                rows={3}
                              />
                              <div className="flex gap-2">
                                <Button
                                  size="sm"
                                  onClick={() => handleEditReply(comment.id)}
                                  disabled={replyMutation.isPending}
                                >
                                  {replyMutation.isPending ? (
                                    <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                                  ) : (
                                    <Check className="h-4 w-4 mr-1" />
                                  )}
                                  Salvar
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setEditingReply(null)}
                                >
                                  <X className="h-4 w-4 mr-1" />
                                  Cancelar
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
                                <User className="h-3 w-3" />
                                <span className="font-medium">{comment.replyAdminName || "Admin"}</span>
                                {comment.replyCreatedAt && (
                                  <>
                                    <span>•</span>
                                    <span>{formatDate(comment.replyCreatedAt)}</span>
                                  </>
                                )}
                              </div>
                              <p className="text-sm">{comment.reply}</p>
                            </>
                          )}
                        </div>
                      )}

                      {/* Reply Form */}
                      {replyingTo === comment.id && (
                        <div className="mt-4 space-y-2">
                          <Textarea
                            value={replyContent}
                            onChange={(e) => setReplyContent(e.target.value)}
                            placeholder="Digite sua resposta..."
                            rows={3}
                          />
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              onClick={() => handleReply(comment.id)}
                              disabled={replyMutation.isPending}
                            >
                              {replyMutation.isPending ? (
                                <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                              ) : (
                                <Reply className="h-4 w-4 mr-1" />
                              )}
                              Enviar Resposta
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setReplyingTo(null)}
                            >
                              Cancelar
                            </Button>
                          </div>
                        </div>
                      )}

                      {/* Actions */}
                      {!replyingTo && !editingReply && (
                        <div className="mt-4 flex items-center gap-2">
                          {!comment.reply && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setReplyingTo(comment.id)}
                            >
                              <Reply className="h-4 w-4 mr-1" />
                              Responder
                            </Button>
                          )}
                          {comment.status === "pending" && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleMarkResolved(comment.id)}
                              disabled={approveMutation.isPending}
                            >
                              <Check className="h-4 w-4 mr-1" />
                              Aprovar
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon">
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        {comment.reply && (
                          <DropdownMenuItem
                            onClick={() => {
                              setEditingReply(comment.id);
                              setEditContent(comment.reply || "");
                            }}
                          >
                            <Edit2 className="mr-2 h-4 w-4" />
                            Editar Resposta
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem
                          onClick={() =>
                            togglePrivateMutation.mutate({
                              commentId: comment.id,
                              isPrivate: !comment.isPrivate,
                            })
                          }
                          disabled={togglePrivateMutation.isPending}
                        >
                          {comment.isPrivate ? (
                            <>
                              <Unlock className="mr-2 h-4 w-4" />
                              Tornar público
                            </>
                          ) : (
                            <>
                              <Lock className="mr-2 h-4 w-4" />
                              Tornar privado
                            </>
                          )}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          className="text-destructive"
                          onClick={() => setDeleteDialog(comment.id)}
                        >
                          <Trash2 className="mr-2 h-4 w-4" />
                          Excluir Comentário
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      )}

      {/* Delete Dialog */}
      <Dialog open={!!deleteDialog} onOpenChange={() => setDeleteDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Excluir Comentário</DialogTitle>
            <DialogDescription>
              Tem certeza que deseja excluir este comentário? O comentário e todas as respostas serão removidos permanentemente. Esta ação não pode ser desfeita.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteDialog(null)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={() => deleteDialog && handleDeleteComment(deleteDialog)}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : null}
              Excluir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
