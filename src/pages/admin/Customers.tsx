import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Plus,
  Search,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  MoreVertical,
  Mail,
  MessageSquare,
  TrendingUp,
  Download,
  Edit,
  Trash2,
  Eye,
  Copy,
  DollarSign,
  Loader2,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CustomerModal } from "@/components/admin/CustomerModal";
import { CustomerDetailsModal } from "@/components/admin/CustomerDetailsModal";
import { CopyableId } from "@/components/admin/CopyableId";
import { useCustomers, useCreateCustomer, useUpdateCustomer, useDeleteCustomer, useSendMagicLink } from "@/hooks/useCustomers";
import { toast } from "sonner";
import { downloadCsv } from "@/lib/utils/csv";

const engagementColors: Record<string, string> = {
  high: "bg-success/20 text-success",
  medium: "bg-warning/20 text-warning",
  low: "bg-destructive/20 text-destructive",
};

const engagementLabels: Record<string, string> = {
  high: "Alto",
  medium: "Médio",
  low: "Baixo",
};

function foldAccents(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

/** Dígitos nacionais (sem +55). Gera variante com/sem o 9 do celular. */
function brNationalPhones(raw: string): string[] {
  let d = String(raw || "").replace(/\D/g, "");
  if (d.startsWith("55") && d.length >= 12) d = d.slice(2);
  if (!d) return [];
  const out = new Set<string>([d]);
  if (d.length === 11 && d[2] === "9") out.add(d.slice(0, 2) + d.slice(3));
  if (d.length === 10) out.add(d.slice(0, 2) + "9" + d.slice(2));
  return [...out];
}

/** Casa qualquer digitação: (68) 99901-7559, 68999017559, 99901-7559, +55... */
function phonesMatch(stored: string, query: string): boolean {
  const q = String(query || "").replace(/\D/g, "");
  if (q.length < 8) return false;
  const storedNums = brNationalPhones(stored);
  const queryNums = brNationalPhones(query);
  const storedTails = new Set(storedNums.filter((n) => n.length >= 8).map((n) => n.slice(-8)));
  const queryTails = queryNums.filter((n) => n.length >= 8).map((n) => n.slice(-8));
  if (queryTails.some((t) => storedTails.has(t))) return true;
  return storedNums.some((s) => queryNums.some((n) => s.includes(n) || n.includes(s)));
}

/** Exibe celular BR de forma estável, aceitando valor cru, com/sem +55 e pontuação. */
function formatPhone(raw?: string | null): string {
  if (!raw) return "";
  const digits = String(raw).replace(/\D/g, "");
  if (!digits) return String(raw).trim();
  let rest = digits;
  let prefix = "";
  if (rest.startsWith("55") && rest.length >= 12) {
    prefix = "+55 ";
    rest = rest.slice(2);
  }
  if (rest.length === 11) return `${prefix}(${rest.slice(0, 2)}) ${rest.slice(2, 7)}-${rest.slice(7)}`;
  if (rest.length === 10) return `${prefix}(${rest.slice(0, 2)}) ${rest.slice(2, 6)}-${rest.slice(6)}`;
  return String(raw).trim();
}

export default function CustomersPage() {
  const [modalOpen, setModalOpen] = useState(false);
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<any>(null);
  const [viewingCustomer, setViewingCustomer] = useState<any>(null);
  const [detailsTab, setDetailsTab] = useState<string>("products");
  const [searchParams] = useSearchParams();
  const deepLinkQuery = searchParams.get("q") || "";
  const [searchTerm, setSearchTerm] = useState(deepLinkQuery);
  const [statusFilter, setStatusFilter] = useState("all");
  const [engagementFilter, setEngagementFilter] = useState("all");

  const { data: customersData, isLoading, error } = useCustomers();
  const createCustomer = useCreateCustomer();
  const updateCustomer = useUpdateCustomer();
  const deleteCustomer = useDeleteCustomer();
  const sendMagicLink = useSendMagicLink();

  const customers = customersData?.data || [];

  // Deep-link (ex.: Últimas Vendas do dashboard): ?q=email abre direto o cliente
  const autoOpenedRef = useRef(false);
  useEffect(() => {
    if (autoOpenedRef.current || !deepLinkQuery || customers.length === 0) return;
    autoOpenedRef.current = true;
    const match = customers.find(
      (c: any) => c.email?.toLowerCase() === deepLinkQuery.toLowerCase()
    );
    if (match) {
      setViewingCustomer(match);
      setDetailsTab("products");
      setDetailsModalOpen(true);
    }
  }, [customers, deepLinkQuery]);

  type SortField = "name" | "productsCount" | "totalSpent" | "overallProgress" | "engagement" | "lastAccessAt";
  const [sortField, setSortField] = useState<SortField | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const filteredCustomers = useMemo(() => {
    const engagementRank: Record<string, number> = { high: 3, medium: 2, low: 1 };
    const term = searchTerm.trim().toLowerCase();
    // telefone/CPF salvos crus (com/sem DDI 55, espaços e pontuação): compara só
    // dígitos e ignora o 55 inicial nos dois lados, evitando falso negativo
    const stripDDI = (d: string) => d.replace(/^55/, "");
    const termDigits = stripDDI(term.replace(/\D/g, ""));
    const list = customers.filter((customer: any) => {
      const matchesSearch = !term ||
        foldAccents(customer.name || "").includes(foldAccents(term)) ||
        (customer.email || "").toLowerCase().includes(term) ||
        (termDigits.length >= 8 && phonesMatch(String(customer.phone || ""), searchTerm)) ||
        (termDigits.length >= 3 && (
          stripDDI(String(customer.phone || "").replace(/\D/g, "")).includes(termDigits) ||
          stripDDI(String(customer.cpf || "").replace(/\D/g, "")).includes(termDigits)
        ));
      const matchesStatus = statusFilter === "all" || customer.status === statusFilter;
      const matchesEngagement = engagementFilter === "all" || customer.engagement === engagementFilter;
      return matchesSearch && matchesStatus && matchesEngagement;
    });
    if (!sortField) return list;
    const val = (c: any): string | number => {
      switch (sortField) {
        case "name": return (c.name || "").toLowerCase();
        case "productsCount": return c.productsCount || 0;
        case "totalSpent": return Number(c.totalSpent) || 0;
        case "overallProgress": return c.overallProgress || 0;
        case "engagement": return engagementRank[c.engagement] || 0;
        case "lastAccessAt": return c.lastAccessAt || "";
      }
    };
    return [...list].sort((a: any, b: any) => {
      const va = val(a), vb = val(b);
      const cmp = typeof va === "string" ? va.localeCompare(vb as string) : va - (vb as number);
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [customers, searchTerm, statusFilter, engagementFilter, sortField, sortDir]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir(field === "name" ? "asc" : "desc");
    }
  };

  const SortIcon = ({ field }: { field: SortField }) =>
    sortField !== field ? (
      <ArrowUpDown className="h-3.5 w-3.5 opacity-40" />
    ) : sortDir === "asc" ? (
      <ArrowUp className="h-3.5 w-3.5 text-primary" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-primary" />
    );

  const SortableHead = ({ field, children }: { field: SortField; children: React.ReactNode }) => (
    <button
      onClick={() => handleSort(field)}
      className="flex items-center gap-1 hover:text-foreground transition-colors"
    >
      {children}
      <SortIcon field={field} />
    </button>
  );

  const handleViewCustomer = (customer: any) => {
    setViewingCustomer(customer);
    setDetailsTab("products");
    setDetailsModalOpen(true);
  };

  const handleAddCustomer = () => {
    setEditingCustomer(null);
    setModalOpen(true);
  };

  const handleEditCustomer = (customer: any) => {
    setEditingCustomer(customer);
    setModalOpen(true);
  };

  const handleDeleteCustomer = (id: string) => {
    if (confirm("Tem certeza que deseja remover este cliente?")) {
      deleteCustomer.mutate(id);
    }
  };

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      try {
        const textarea = document.createElement("textarea");
        textarea.value = text;
        textarea.style.position = "fixed";
        textarea.style.left = "-9999px";
        document.body.appendChild(textarea);
        textarea.select();
        const ok = document.execCommand("copy");
        document.body.removeChild(textarea);
        return ok;
      } catch {
        return false;
      }
    }
  };

  const handleResendAccess = async (customerId: string) => {
    sendMagicLink.mutate(
      { customerId, sendVia: "email" },
      {
        onSuccess: async (data) => {
          if (data.warning) {
            toast.warning(`Erro ao enviar email. O link foi copiado para a área de transferência.`);
            await copyToClipboard(data.magicLink);
          } else {
            toast.success("Acesso reenviado por email!");
          }
        },
      }
    );
  };

  const handleSendAccessLink = (customerId: string) => {
    sendMagicLink.mutate(
      { customerId, sendVia: "whatsapp" },
      {
        onSuccess: async (data) => {
          if (data.warning) {
            toast.warning(`Erro ao enviar WhatsApp. O link foi copiado para a área de transferência.`);
            await copyToClipboard(data.magicLink);
          } else {
            toast.success("Link de acesso enviado!");
          }
        },
      }
    );
  };

  const handleCopyMagicLink = (customerId: string) => {
    sendMagicLink.mutate(
      { customerId, sendVia: "none" },
      {
        onSuccess: async (data) => {
          const ok = await copyToClipboard(data.magicLink);
          if (ok) toast.success("Link mágico copiado!");
          else toast.error("Não foi possível copiar o link");
        },
      }
    );
  };

  const handleRefund = (customer: any) => {
    setViewingCustomer(customer);
    setDetailsTab("refunds");
    setDetailsModalOpen(true);
  };

  const handleSaveCustomer = (data: any) => {
    if (editingCustomer?.id) {
      updateCustomer.mutate({
        id: editingCustomer.id,
        data: {
          name: data.name,
          email: data.email,
          phone: data.phone,
          cpf: data.cpf,
          status: data.status,
          products: data.products,
          ...(data.password ? { password: data.password } : {}),
        },
      });
    } else {
      createCustomer.mutate({
        name: data.name,
        email: data.email,
        phone: data.phone,
        cpf: data.cpf,
        products: data.products,
      });
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-4">
        <Users className="h-16 w-16 text-muted-foreground opacity-50" />
        <p className="text-muted-foreground">Erro ao carregar clientes. Tente novamente.</p>
        <Button variant="outline" onClick={() => window.location.reload()}>
          Recarregar
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold">Clientes</h1>
          <p className="text-sm text-muted-foreground">
            Gerencie seus alunos e acompanhe o engajamento
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            className="gap-2"
            onClick={() => {
              downloadCsv("clientes", ["Nome", "Email", "Telefone", "Status", "Gasto", "Engajamento"],
                filteredCustomers.map((c: any) => [
                  c.name, c.email, c.phone, c.status, c.totalSpent, c.engagement,
                ]),
              );
            }}
          >
            <Download className="h-4 w-4" />
            Exportar
          </Button>
          <Button 
            onClick={handleAddCustomer}
            className="gap-2 bg-gradient-to-r from-primary to-secondary hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
            Adicionar Cliente
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-lg border border-border bg-card p-4"
        >
          <p className="text-sm text-muted-foreground">Total de Clientes</p>
          <p className="text-2xl font-bold font-display">{customers.length}</p>
          {(() => {
            const now = new Date();
            const thisMonth = now.getMonth();
            const thisYear = now.getFullYear();
            const parseDate = (raw: any) => {
              if (!raw) return null;
              if (typeof raw === "string" || raw instanceof Date) {
                const d = new Date(raw);
                return isNaN(d.getTime()) ? null : d;
              }
              if (raw._seconds) return new Date(raw._seconds * 1000);
              if (raw.seconds) return new Date(raw.seconds * 1000);
              return null;
            };
            const createdThisMonth = customers.filter((c: any) => {
              const d = parseDate(c.createdAt);
              return d && d.getMonth() === thisMonth && d.getFullYear() === thisYear;
            }).length;
            const prev = new Date(thisYear, thisMonth - 1, 1);
            const createdPrev = customers.filter((c: any) => {
              const d = parseDate(c.createdAt);
              return d && d.getMonth() === prev.getMonth() && d.getFullYear() === prev.getFullYear();
            }).length;
            const pct = createdPrev > 0
              ? Math.round(((createdThisMonth - createdPrev) / createdPrev) * 100)
              : createdThisMonth > 0 ? 100 : 0;
            return (
          <div className={`flex items-center gap-1 text-xs mt-1 ${pct >= 0 ? "text-success" : "text-destructive"}`}>
            <TrendingUp className="h-3 w-3" />
            <span>{pct >= 0 ? "+" : ""}{pct}% este mês</span>
          </div>
            );
          })()}
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="rounded-lg border border-border bg-card p-4"
        >
          <p className="text-sm text-muted-foreground">Ativos</p>
          <p className="text-2xl font-bold font-display">
            {customers.filter((c: any) => c.status === "active").length}
          </p>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="rounded-lg border border-border bg-card p-4"
        >
          <p className="text-sm text-muted-foreground">Inativos</p>
          <p className="text-2xl font-bold font-display">
            {customers.filter((c: any) => c.status === "inactive").length}
          </p>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="rounded-lg border border-border bg-card p-4"
        >
          <p className="text-sm text-muted-foreground">Bloqueados</p>
          <p className="text-2xl font-bold font-display">
            {customers.filter((c: any) => c.status === "blocked").length}
          </p>
        </motion.div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar por nome, email, telefone ou CPF..."
            className="pl-10 bg-muted/50 border-transparent"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="flex gap-2 flex-wrap">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[140px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="active">Ativos</SelectItem>
              <SelectItem value="inactive">Inativos</SelectItem>
              <SelectItem value="blocked">Bloqueados</SelectItem>
            </SelectContent>
          </Select>
          <Select value={engagementFilter} onValueChange={setEngagementFilter}>
            <SelectTrigger className="w-[160px]">
              <SelectValue placeholder="Engajamento" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os níveis</SelectItem>
              <SelectItem value="high">Alto</SelectItem>
              <SelectItem value="medium">Médio</SelectItem>
              <SelectItem value="low">Baixo</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Table */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="rounded-xl border border-border overflow-hidden"
      >
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50 hover:bg-muted/50">
              <TableHead className="w-[340px]"><SortableHead field="name">Cliente</SortableHead></TableHead>
              <TableHead><SortableHead field="productsCount">Produtos</SortableHead></TableHead>
              <TableHead><SortableHead field="totalSpent">Total Gasto</SortableHead></TableHead>
              <TableHead><SortableHead field="overallProgress">Progresso</SortableHead></TableHead>
              <TableHead><SortableHead field="engagement">Engajamento</SortableHead></TableHead>
              <TableHead><SortableHead field="lastAccessAt">Último Acesso</SortableHead></TableHead>
              <TableHead className="w-[50px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredCustomers.map((customer) => (
              <TableRow
                key={customer.id}
                className="group cursor-pointer hover:bg-muted/30"
              >
                <TableCell>
                  <div className="flex items-center gap-3">
                    <Avatar>
                      <AvatarImage src={customer.avatar} />
                      <AvatarFallback className="bg-primary/20 text-primary">
                        {customer.name
                          .split(" ")
                          .map((n) => n[0])
                          .join("")}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <button 
                        onClick={() => handleViewCustomer(customer)}
                        className="font-medium group-hover:text-primary transition-colors text-left hover:underline"
                      >
                        {customer.name}
                      </button>
                      <p className="text-xs text-muted-foreground">
                        {customer.email}
                      </p>
                      {formatPhone(customer.phone) ? (
                        <CopyableId id={formatPhone(customer.phone)} label="Cel" className="mt-1" />
                      ) : null}
                      <CopyableId id={customer.cpf || customer.id} label="CPF" className="mt-1" />
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant="secondary" className="text-xs">
                    {customer.productsCount || 0} produto(s)
                  </Badge>
                </TableCell>
                <TableCell className="font-medium">
                  {customer.totalSpent ? `R$ ${Number(customer.totalSpent).toFixed(2).replace('.', ',')}` : 'R$ 0,00'}
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2 min-w-[100px]">
                    <Progress value={customer.overallProgress || 0} className="h-1.5" />
                    <span className="text-xs text-muted-foreground w-8">
                      {customer.overallProgress || 0}%
                    </span>
                  </div>
                </TableCell>
                <TableCell>
                  <Badge
                    className={
                      engagementColors[
                        customer.engagement as keyof typeof engagementColors
                      ]
                    }
                  >
                    {
                      engagementLabels[
                        customer.engagement as keyof typeof engagementLabels
                      ]
                    }
                  </Badge>
                </TableCell>
                <TableCell className="text-muted-foreground text-sm">
                  {customer.lastAccessAt ? new Date(customer.lastAccessAt).toLocaleDateString("pt-BR") : '-'}
                </TableCell>
                <TableCell>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => handleEditCustomer(customer)}>
                        <Edit className="mr-2 h-4 w-4" />
                        Editar Cliente
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => handleResendAccess(customer.id)}>
                        <Mail className="mr-2 h-4 w-4" />
                        Reenviar Acesso
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => handleCopyMagicLink(customer.id)}>
                        <Copy className="mr-2 h-4 w-4" />
                        Pegar link mágico
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => handleSendAccessLink(customer.id)}>
                        <MessageSquare className="mr-2 h-4 w-4" />
                        Enviar Link de acesso
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => handleRefund(customer)}>
                        <DollarSign className="mr-2 h-4 w-4" />
                        Reembolsar
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => handleViewCustomer(customer)}>
                        <Eye className="mr-2 h-4 w-4" />
                        Ver Detalhes
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem 
                        className="text-destructive"
                        onClick={() => handleDeleteCustomer(customer.id)}
                      >
                        <Trash2 className="mr-2 h-4 w-4" />
                        Remover
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </motion.div>

      {/* Modal */}
      <CustomerModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        customer={editingCustomer}
        onSave={handleSaveCustomer}
      />

      {/* Details Modal */}
      <CustomerDetailsModal
        open={detailsModalOpen}
        onOpenChange={setDetailsModalOpen}
        customer={viewingCustomer}
        defaultTab={detailsTab}
      />
    </div>
  );
}
