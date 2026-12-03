import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import {
  Headphones,
  Search,
  Filter,
  Clock,
  CheckCircle,
  Loader2,
  AlertCircle,
  Send,
  User,
  Package,
  Calendar,
  MoreVertical,
  MessageCircle,
  ChevronDown,
  ChevronUp,
  Trash2,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Textarea } from "@/components/ui/textarea";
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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { useTickets, useAddTicketMessage, useUpdateTicket, useDeleteTicket } from "@/hooks/useTickets";
import type { Ticket as ApiTicket, TicketMessage as ApiTicketMessage } from "@/lib/types";

// Local types for UI display
interface TicketMessage {
  id: string;
  content: string;
  isFromSupport: boolean;
  adminName?: string;
  createdAt: string;
}

interface Ticket {
  id: string;
  number: string;
  userId: string;
  userName: string;
  userEmail: string;
  userAvatar?: string;
  type: "question" | "technical" | "request" | "complaint" | "other";
  subject: string;
  description: string;
  productId?: string;
  productName?: string;
  status: "pending" | "in_progress" | "answered" | "closed";
  priority: "low" | "medium" | "high";
  createdAt: string;
  messages: TicketMessage[];
}

const statusConfig = {
  pending: { label: "Pendente", color: "bg-warning/20 text-warning border-warning/30", icon: Clock },
  in_progress: { label: "Em Análise", color: "bg-blue-500/20 text-blue-500 border-blue-500/30", icon: Loader2 },
  answered: { label: "Respondido", color: "bg-primary/20 text-primary border-primary/30", icon: CheckCircle },
  closed: { label: "Concluído", color: "bg-success/20 text-success border-success/30", icon: CheckCircle },
};

const priorityConfig = {
  low: { label: "Baixa", color: "bg-muted text-muted-foreground" },
  medium: { label: "Média", color: "bg-warning/20 text-warning" },
  high: { label: "Alta", color: "bg-destructive/20 text-destructive" },
};

const typeLabels = {
  question: "Dúvida",
  technical: "Problema Técnico",
  request: "Solicitação",
  complaint: "Reclamação",
  other: "Outro",
};

export default function AdminTickets() {
  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterPriority, setFilterPriority] = useState("all");
  const [expandedTicket, setExpandedTicket] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [replyAs, setReplyAs] = useState("Suporte");

  // API hooks
  const { data: ticketsData, isLoading } = useTickets({
    status: filterStatus !== "all" ? filterStatus : undefined,
    priority: filterPriority !== "all" ? filterPriority : undefined,
    search: searchTerm || undefined,
  });

  const addMessageMutation = useAddTicketMessage();
  const updateTicketMutation = useUpdateTicket();
  const deleteTicketMutation = useDeleteTicket();

  // Transform API tickets to local format
  const tickets: Ticket[] = useMemo(() => {
    if (!ticketsData?.data) return [];
    return ticketsData.data.map((t: ApiTicket) => ({
      id: t.id,
      number: `#${t.id.slice(-4).toUpperCase()}`,
      userId: t.customerId || "",
      userName: t.customerName || "Usuário",
      userEmail: t.customerEmail || "",
      userAvatar: t.customerAvatar,
      type: (t.type as Ticket["type"]) || "other",
      subject: t.subject,
      description: t.content || "",
      productId: t.productId,
      productName: t.productName,
      status: mapApiStatus(t.status),
      priority: (t.priority as Ticket["priority"]) || "medium",
      createdAt: t.createdAt?.toString() || new Date().toISOString(),
      messages: (t.messages || []).map((m: ApiTicketMessage) => ({
        id: m.id,
        content: m.content,
        isFromSupport: (m as any).sender === 'admin' || (m as any).senderId !== t.customerId,
        adminName: (m as any).sender === 'admin' || (m as any).senderId !== t.customerId ? ((m as any).senderName || "Suporte") : undefined,
        createdAt: m.createdAt?.toString() || new Date().toISOString(),
      })),
    }));
  }, [ticketsData]);

  // Map API status to local status
  function mapApiStatus(status: string): Ticket["status"] {
    switch (status) {
      case "open": return "pending";
      case "in_progress": return "in_progress";
      case "resolved": return "answered";
      case "closed": return "closed";
      default: return "pending";
    }
  }

  // Map local status to API status
  function mapLocalStatusToApi(status: Ticket["status"]): string {
    switch (status) {
      case "pending": return "open";
      case "in_progress": return "in_progress";
      case "answered": return "resolved";
      case "closed": return "closed";
      default: return "open";
    }
  }

  const stats = useMemo(() => ({
    total: tickets.length,
    pending: tickets.filter(t => t.status === "pending").length,
    in_progress: tickets.filter(t => t.status === "in_progress").length,
    closed: tickets.filter(t => t.status === "closed").length,
  }), [tickets]);

  const handleStatusChange = async (ticketId: string, newStatus: Ticket["status"]) => {
    try {
      await updateTicketMutation.mutateAsync({
        id: ticketId,
        data: { status: mapLocalStatusToApi(newStatus) as "open" | "in_progress" | "resolved" | "closed" },
      });
    } catch {
      // Error handled by mutation
    }
  };

  const handleDelete = async (ticketId: string) => {
    try {
      await deleteTicketMutation.mutateAsync(ticketId);
      if (expandedTicket === ticketId) setExpandedTicket(null);
    } catch {
      // Error handled by mutation
    }
  };

  const handleReply = async (ticketId: string) => {
    if (!replyText.trim()) return;

    try {
      await addMessageMutation.mutateAsync({
        ticketId,
        content: replyText,
      });
      setReplyText("");
    } catch {
      // Error handled by mutation
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between"
      >
        <div className="flex items-center gap-3">
          <Headphones className="h-8 w-8 text-primary" />
          <div>
            <h1 className="font-display text-3xl font-bold">Chamados</h1>
            <p className="text-muted-foreground">Gerencie os tickets de suporte</p>
          </div>
        </div>
        {stats.pending > 0 && (
          <Badge className="bg-destructive/20 text-destructive border-destructive/30 text-sm px-3 py-1">
            <AlertCircle className="h-4 w-4 mr-1" />
            {stats.pending} pendente{stats.pending > 1 ? "s" : ""}
          </Badge>
        )}
      </motion.div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.1 }}>
          <Card className="border-border bg-card">
            <CardContent className="flex items-center gap-4 p-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/20">
                <MessageCircle className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold font-display">{stats.total}</p>
                <p className="text-sm text-muted-foreground">Total</p>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.15 }}>
          <Card className="border-border bg-card">
            <CardContent className="flex items-center gap-4 p-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-warning/20">
                <Clock className="h-5 w-5 text-warning" />
              </div>
              <div>
                <p className="text-2xl font-bold font-display text-warning">{stats.pending}</p>
                <p className="text-sm text-muted-foreground">Pendentes</p>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.2 }}>
          <Card className="border-border bg-card">
            <CardContent className="flex items-center gap-4 p-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-500/20">
                <Loader2 className="h-5 w-5 text-blue-500" />
              </div>
              <div>
                <p className="text-2xl font-bold font-display text-blue-500">{stats.in_progress}</p>
                <p className="text-sm text-muted-foreground">Em Análise</p>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.25 }}>
          <Card className="border-border bg-card">
            <CardContent className="flex items-center gap-4 p-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-success/20">
                <CheckCircle className="h-5 w-5 text-success" />
              </div>
              <div>
                <p className="text-2xl font-bold font-display text-success">{stats.closed}</p>
                <p className="text-sm text-muted-foreground">Concluídos</p>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por assunto, nome ou número..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-full md:w-[180px]">
            <Filter className="h-4 w-4 mr-2" />
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os status</SelectItem>
            <SelectItem value="pending">Pendentes</SelectItem>
            <SelectItem value="in_progress">Em Análise</SelectItem>
            <SelectItem value="answered">Respondidos</SelectItem>
            <SelectItem value="closed">Concluídos</SelectItem>
          </SelectContent>
        </Select>
        <Select value={filterPriority} onValueChange={setFilterPriority}>
          <SelectTrigger className="w-full md:w-[180px]">
            <SelectValue placeholder="Prioridade" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as prioridades</SelectItem>
            <SelectItem value="high">Alta</SelectItem>
            <SelectItem value="medium">Média</SelectItem>
            <SelectItem value="low">Baixa</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Tickets List */}
      <div className="space-y-4">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : tickets.map((ticket, index) => {
          const status = statusConfig[ticket.status];
          const priority = priorityConfig[ticket.priority];
          const StatusIcon = status.icon;
          const isExpanded = expandedTicket === ticket.id;

          return (
            <motion.div
              key={ticket.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
            >
              <Card className={`border-border bg-card overflow-hidden ${ticket.status === "pending" ? "border-l-4 border-l-warning" : ""}`}>
                <CardContent className="p-0">
                  {/* Ticket Header */}
                  <div
                    className="flex items-center justify-between p-4 cursor-pointer hover:bg-muted/50 transition-colors"
                    onClick={() => setExpandedTicket(isExpanded ? null : ticket.id)}
                  >
                    <div className="flex items-center gap-4">
                      <Avatar className="h-10 w-10">
                        <AvatarImage src={ticket.userAvatar} />
                        <AvatarFallback>{ticket.userName.slice(0, 2).toUpperCase()}</AvatarFallback>
                      </Avatar>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm text-muted-foreground">{ticket.number}</span>
                          <span className="font-semibold">{ticket.subject}</span>
                          <Badge className={priority.color}>{priority.label}</Badge>
                        </div>
                        <div className="flex items-center gap-2 text-sm text-muted-foreground mt-1">
                          <User className="h-3 w-3" />
                          <span>{ticket.userName}</span>
                          {ticket.productName && (
                            <>
                              <span>•</span>
                              <Package className="h-3 w-3" />
                              <span>{ticket.productName}</span>
                            </>
                          )}
                          <span>•</span>
                          <Calendar className="h-3 w-3" />
                          <span>{new Date(ticket.createdAt).toLocaleDateString("pt-BR")}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Badge className={status.color}>
                        <StatusIcon className="h-3 w-3 mr-1" />
                        {status.label}
                      </Badge>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent onClick={(e) => e.stopPropagation()}>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Excluir chamado?</AlertDialogTitle>
                            <AlertDialogDescription>
                              O chamado {ticket.number} e todas as mensagens serão apagados
                              permanentemente, inclusive para o aluno. Esta ação não pode ser desfeita.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel onClick={(e) => e.stopPropagation()}>
                              Cancelar
                            </AlertDialogCancel>
                            <AlertDialogAction
                              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDelete(ticket.id);
                              }}
                            >
                              Excluir
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                      {isExpanded ? (
                        <ChevronUp className="h-5 w-5 text-muted-foreground" />
                      ) : (
                        <ChevronDown className="h-5 w-5 text-muted-foreground" />
                      )}
                    </div>
                  </div>

                  {/* Expanded Content */}
                  {isExpanded && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="border-t border-border"
                    >
                      {/* Messages */}
                      <div className="p-4 space-y-4 max-h-[400px] overflow-y-auto bg-muted/30">
                        {ticket.messages.map((message) => (
                          <div
                            key={message.id}
                            className={`flex ${message.isFromSupport ? "justify-end" : "justify-start"}`}
                          >
                            <div
                              className={`max-w-[70%] p-3 rounded-lg ${
                                message.isFromSupport
                                  ? "bg-primary text-primary-foreground"
                                  : "bg-card border border-border"
                              }`}
                            >
                              {message.isFromSupport && (
                                <p className="text-xs font-medium mb-1 opacity-80">{message.adminName}</p>
                              )}
                              <p className="text-sm">{message.content}</p>
                              <p className={`text-xs mt-1 ${message.isFromSupport ? "opacity-70" : "text-muted-foreground"}`}>
                                {new Date(message.createdAt).toLocaleString("pt-BR")}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Reply Section */}
                      {ticket.status !== "closed" && (
                        <div className="p-4 border-t border-border space-y-3">
                          <div className="flex items-center gap-2">
                            <span className="text-sm text-muted-foreground">Responder como:</span>
                            <Select value={replyAs} onValueChange={setReplyAs}>
                              <SelectTrigger className="w-[140px] h-8">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="Suporte">Suporte</SelectItem>
                                <SelectItem value="Admin">Admin</SelectItem>
                                <SelectItem value="Financeiro">Financeiro</SelectItem>
                                <SelectItem value="Instrutor">Instrutor</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="flex gap-2">
                            <Textarea
                              placeholder="Digite sua resposta..."
                              value={replyText}
                              onChange={(e) => setReplyText(e.target.value)}
                              className="min-h-[80px]"
                            />
                          </div>
                          <div className="flex items-center justify-between">
                            <div className="flex gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleStatusChange(ticket.id, "in_progress")}
                              >
                                <Loader2 className="h-4 w-4 mr-1" />
                                Em Análise
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleStatusChange(ticket.id, "closed")}
                              >
                                <CheckCircle className="h-4 w-4 mr-1" />
                                Concluir
                              </Button>
                            </div>
                            <Button onClick={() => handleReply(ticket.id)} className="gap-2">
                              <Send className="h-4 w-4" />
                              Enviar Resposta
                            </Button>
                          </div>
                        </div>
                      )}
                    </motion.div>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          );
        })}

        {!isLoading && tickets.length === 0 && (
          <div className="text-center py-12">
            <Headphones className="h-16 w-16 mx-auto mb-4 text-muted-foreground opacity-50" />
            <h3 className="text-lg font-semibold mb-2">Nenhum chamado encontrado</h3>
            <p className="text-muted-foreground">Tente ajustar os filtros ou termos de busca</p>
          </div>
        )}
      </div>
    </div>
  );
}
