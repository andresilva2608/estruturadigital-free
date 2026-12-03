import { useState } from "react";
import { motion } from "framer-motion";
import {
  Headphones,
  MessageCircle,
  Send,
  Clock,
  CheckCircle,
  AlertCircle,
  Loader2,
  Phone,
  Plus,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Skeleton } from "@/components/ui/skeleton";
import { useStudentTickets, useCreateStudentTicket, useStudentProjectConfig } from "@/hooks/useStudent";
import { ticketsApi } from "@/lib/api/tickets";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type { Ticket, TicketMessage } from "@/lib/types";

const defaultFaqItems = [
  {
    question: "Como acessar o certificado do curso?",
    answer: "O certificado é liberado automaticamente após você concluir 100% das aulas do curso. Você pode baixá-lo na página 'Certificados' do seu painel.",
  },
  {
    question: "Posso assistir as aulas offline?",
    answer: "Sim! Através do nosso aplicativo móvel você pode baixar as aulas para assistir offline. Basta clicar no ícone de download em cada aula.",
  },
];

const statusConfig: Record<string, { label: string; color: string; dot: string; textColor: string; icon: typeof Clock }> = {
  pending:     { label: "Pendente",   color: "bg-warning/20 text-warning",          dot: "bg-amber-400",    textColor: "text-amber-400",          icon: Clock },
  open:        { label: "Aberto",     color: "bg-warning/20 text-warning",          dot: "bg-amber-400",    textColor: "text-amber-400",          icon: Clock },
  in_progress: { label: "Em Análise", color: "bg-blue-500/20 text-blue-500",        dot: "bg-blue-400",     textColor: "text-blue-400",           icon: Loader2 },
  answered:    { label: "Respondido", color: "bg-success/20 text-success",          dot: "bg-emerald-400",  textColor: "text-emerald-400",        icon: CheckCircle },
  closed:      { label: "Concluído",  color: "bg-muted text-muted-foreground",      dot: "bg-slate-500",    textColor: "text-muted-foreground",   icon: CheckCircle },
  resolved:    { label: "Resolvido",  color: "bg-success/20 text-success",          dot: "bg-emerald-400",  textColor: "text-emerald-400",        icon: CheckCircle },
};

const typeLabels: Record<string, string> = {
  question: "Dúvida",
  technical: "Problema Técnico",
  request: "Solicitação",
  other: "Outro",
};

export default function StudentSupport() {
  const [newTicketOpen, setNewTicketOpen] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [newMessage, setNewMessage] = useState("");
  const [ticketForm, setTicketForm] = useState({
    type: "",
    subject: "",
    message: "",
  });

  const { data: ticketsData, isLoading, refetch } = useStudentTickets();
  const createTicketMutation = useCreateStudentTicket();
  const { data: projectConfig } = useStudentProjectConfig();

  const tickets = ticketsData?.data ?? [];

  // Load FAQ and contact from project config
  const supportSettings = (projectConfig?.settings as any)?.support;
  const faqItems = supportSettings?.faq?.length > 0 ? supportSettings.faq : defaultFaqItems;
  const whatsappNumber = supportSettings?.whatsapp || "";
  const whatsappMessageRaw = supportSettings?.whatsappMessage as string | undefined;
  const supportEmail = supportSettings?.email || "";

  const handleCreateTicket = () => {
    if (!ticketForm.subject.trim() || !ticketForm.message.trim() || !ticketForm.type) return;

    createTicketMutation.mutate(ticketForm, {
      onSuccess: () => {
        setNewTicketOpen(false);
        setTicketForm({ type: "", subject: "", message: "" });
      },
    });
  };

  const handleSendMessage = async () => {
    if (!newMessage.trim() || !selectedTicket) return;
    
    try {
      await ticketsApi.addMessage(selectedTicket.id, newMessage);
      setNewMessage("");
      toast.success('Mensagem enviada!');
      // Refresh tickets
      await refetch();
      // Update selected ticket to show new message
      const updatedTickets = ticketsData?.data || [];
      const updatedTicket = updatedTickets.find((t: any) => t.id === selectedTicket.id);
      if (updatedTicket) {
        setSelectedTicket(updatedTicket);
      }
    } catch (error) {
      console.error('Error sending message:', error);
      toast.error('Erro ao enviar mensagem');
    }
  };

  const whatsappMessage = encodeURIComponent(
    whatsappMessageRaw && whatsappMessageRaw.trim().length > 0
      ? whatsappMessageRaw
      : "Olá! Preciso de ajuda com..."
  );
  const whatsappUrl = whatsappNumber ? `https://wa.me/${whatsappNumber}?text=${whatsappMessage}` : "";

  return (
    <div className="mx-auto w-full max-w-screen-2xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8"
      >
        <div className="flex items-center gap-3 mb-2">
          <Headphones className="h-8 w-8 text-primary" />
          <h1 className="font-display text-3xl font-bold">Suporte</h1>
        </div>
        <p className="text-muted-foreground">
          Estamos aqui para ajudar você
        </p>
      </motion.div>

      {/* Contact Options */}
      <div className={`grid gap-4 ${whatsappUrl ? "md:grid-cols-2" : "md:grid-cols-1"} mb-8`}>
        {whatsappUrl && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.1 }}
          >
            <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
              <Card className="border-border bg-card hover:border-success/50 hover:shadow-lg transition-all cursor-pointer group active:scale-[0.98]">
                <CardContent className="flex items-center gap-4 p-6">
                  <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-success/20 group-hover:bg-success/30 transition-colors">
                    <Phone className="h-7 w-7 text-success" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-lg">WhatsApp</h3>
                    <p className="text-sm text-muted-foreground">Atendimento rápido em horário comercial</p>
                    <p className="text-xs text-muted-foreground mt-1">Seg a Sex, 9h às 18h</p>
                  </div>
                  <Badge className="bg-success/20 text-success border-success/30">Online</Badge>
                </CardContent>
              </Card>
            </a>
          </motion.div>
        )}

        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.15 }}
        >
          <Card
            className="border-border bg-card hover:border-primary/50 hover:shadow-lg transition-all cursor-pointer group active:scale-[0.98] touch-manipulation"
            onClick={() => setNewTicketOpen(true)}
          >
            <CardContent className="flex items-center gap-4 p-6">
              <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-gradient-to-br from-primary/60 to-primary shadow-md shadow-primary/20 flex-shrink-0">
                <MessageCircle className="h-7 w-7 text-primary-foreground" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-lg">Abrir Chamado</h3>
                <p className="text-sm text-muted-foreground">Atendimento por ticket com acompanhamento</p>
                <p className="text-xs text-muted-foreground mt-1">Resposta em até 24h úteis</p>
              </div>
              <Button size="icon" variant="ghost">
                <Plus className="h-5 w-5" />
              </Button>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* My Tickets */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="mb-8"
      >
        <Card className="border-border bg-card">
          <CardHeader>
            <CardTitle className="font-display">Meus Chamados</CardTitle>
            <CardDescription>Acompanhe suas solicitações</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex items-center gap-4 p-4">
                    <Skeleton className="h-10 w-10 rounded-lg" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-4 w-3/4" />
                      <Skeleton className="h-3 w-1/2" />
                    </div>
                    <Skeleton className="h-6 w-20" />
                  </div>
                ))}
              </div>
            ) : tickets.length > 0 ? (
              <div className="space-y-2">
                {tickets.map((ticket) => {
                  const status = statusConfig[ticket.status] ?? statusConfig.pending;
                  return (
                    <div
                      key={ticket.id}
                      className="flex items-center gap-3 p-4 rounded-xl border border-border/60 bg-card/30 cursor-pointer touch-manipulation active:opacity-70 active:scale-[0.99] transition-all"
                      onClick={() => setSelectedTicket(ticket)}
                    >
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-muted flex-shrink-0">
                        <MessageCircle className="h-5 w-5 text-muted-foreground" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[11px] text-muted-foreground font-medium mb-0.5">
                          #{ticket.id.slice(0, 6).toUpperCase()}
                        </p>
                        <p className="font-semibold text-sm text-foreground leading-tight line-clamp-1 mb-1">
                          {ticket.subject}
                        </p>
                        <div className="flex items-center gap-2">
                          <span className="px-1.5 py-0.5 bg-muted rounded text-[10px] font-medium text-muted-foreground">
                            {typeLabels[ticket.type] ?? ticket.type}
                          </span>
                          <span className="text-[11px] text-muted-foreground">
                            {new Date(ticket.updatedAt).toLocaleDateString("pt-BR")}
                          </span>
                        </div>
                      </div>
                      <div className={cn("flex items-center gap-1.5 flex-shrink-0", status.textColor)}>
                        <span className={cn("h-2 w-2 rounded-full", status.dot)} />
                        <span className="text-xs font-semibold">{status.label}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <MessageCircle className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>Você ainda não abriu nenhum chamado</p>
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>

      {/* FAQ */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25 }}
      >
        <Card className="border-border bg-card">
          <CardHeader>
            <CardTitle className="font-display">Perguntas Frequentes</CardTitle>
            <CardDescription>Encontre respostas rápidas para as dúvidas mais comuns</CardDescription>
          </CardHeader>
          <CardContent>
            <Accordion type="single" collapsible className="w-full">
              {faqItems.map((item, index) => (
                <AccordionItem key={index} value={`item-${index}`}>
                  <AccordionTrigger className="text-left hover:no-underline">
                    {item.question}
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground">
                    {item.answer}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </CardContent>
        </Card>
      </motion.div>

      {/* New Ticket Modal */}
      <Dialog open={newTicketOpen} onOpenChange={setNewTicketOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Abrir Novo Chamado</DialogTitle>
            <DialogDescription>
              Descreva sua dúvida ou problema em detalhes
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="type">Tipo</Label>
              <Select
                value={ticketForm.type}
                onValueChange={(value) => setTicketForm((prev) => ({ ...prev, type: value }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione o tipo" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="question">Dúvida</SelectItem>
                  <SelectItem value="technical">Problema Técnico</SelectItem>
                  <SelectItem value="request">Solicitação</SelectItem>
                  <SelectItem value="other">Outro</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="subject">Assunto</Label>
              <Input
                id="subject"
                placeholder="Resumo do seu chamado"
                value={ticketForm.subject}
                onChange={(e) => setTicketForm((prev) => ({ ...prev, subject: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Descrição</Label>
              <Textarea
                id="description"
                placeholder="Descreva em detalhes..."
                rows={5}
                value={ticketForm.message}
                onChange={(e) => setTicketForm((prev) => ({ ...prev, message: e.target.value }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNewTicketOpen(false)}>
              Cancelar
            </Button>
            <Button
              onClick={handleCreateTicket}
              className="gap-2"
              disabled={createTicketMutation.isPending || !ticketForm.subject || !ticketForm.type}
            >
              {createTicketMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              Enviar Chamado
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Ticket Detail Modal */}
      <Dialog open={!!selectedTicket} onOpenChange={() => setSelectedTicket(null)}>
        <DialogContent className="sm:max-w-[600px] max-h-[80vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">
                #{selectedTicket?.id.slice(0, 6)}
              </span>
              <DialogTitle>{selectedTicket?.subject}</DialogTitle>
            </div>
            <DialogDescription>
              {selectedTicket && (
                <Badge className={statusConfig[selectedTicket.status]?.color ?? ""}>
                  {statusConfig[selectedTicket.status]?.label ?? selectedTicket.status}
                </Badge>
              )}
            </DialogDescription>
          </DialogHeader>
          
          {/* Messages */}
          <div className="flex-1 overflow-y-auto space-y-4 py-4 min-h-[200px]">
            {selectedTicket?.messages && selectedTicket.messages.length > 0 ? (
              selectedTicket.messages.map((message: any) => {
                const isFromSupport = message.sender === 'admin' || (message.senderId && message.senderId !== selectedTicket.customerId);
                const senderName = isFromSupport 
                  ? (message.senderName || message.senderEmail?.split('@')[0] || 'Suporte')
                  : 'Você';
                const messageDate = new Date(message.createdAt || message.created_at || new Date());
                
                return (
                  <div
                    key={message.id}
                    className={`flex ${isFromSupport ? "justify-start" : "justify-end"}`}
                  >
                    <div
                      className={`max-w-[80%] p-4 rounded-lg ${
                        isFromSupport
                          ? "bg-muted border border-border"
                          : "bg-primary text-primary-foreground"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <p className={`text-xs font-semibold ${
                          isFromSupport ? "text-foreground" : "text-primary-foreground"
                        }`}>
                          {senderName}
                        </p>
                        <p className={`text-xs ${
                          isFromSupport ? "text-muted-foreground" : "text-primary-foreground/70"
                        }`}>
                          {messageDate.toLocaleDateString("pt-BR", { 
                            day: '2-digit', 
                            month: '2-digit', 
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </p>
                      </div>
                      <p className={`text-sm whitespace-pre-wrap ${
                        isFromSupport ? "text-foreground" : "text-primary-foreground"
                      }`}>
                        {message.content}
                      </p>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="text-center text-muted-foreground py-8">
                <MessageCircle className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p className="text-sm">Nenhuma mensagem ainda</p>
                <p className="text-xs mt-1">A primeira mensagem aparecerá aqui</p>
              </div>
            )}
          </div>

          {/* Reply Input */}
          {selectedTicket?.status !== "closed" && selectedTicket?.status !== "resolved" && (
            <div className="flex gap-2 pt-4 border-t border-border">
              <Input
                placeholder="Digite sua mensagem..."
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSendMessage()}
              />
              <Button onClick={handleSendMessage} size="icon">
                <Send className="h-4 w-4" />
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
