import { Calendar, Clock, Package, CreditCard, TrendingUp, Eye, RefreshCw, Loader2, DollarSign } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { CopyableId } from "@/components/admin/CopyableId";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useCustomerPurchases, useCustomerRefunds, useRefundCustomerProducts, useCustomerEnrollments, useRepairEnrollments } from "@/hooks/useCustomers";

interface Customer {
  id: string;
  cpf: string;
  name: string;
  email: string;
  phone: string;
  avatar: string;
  products: string[];
  totalSpent: string;
  progress: number;
  engagement: string;
  status: string;
  firstAccess: string;
  lastAccess: string;
}

interface CustomerDetailsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customer: Customer | null;
  defaultTab?: string;
}


const engagementColors = {
  high: "bg-success/20 text-success",
  medium: "bg-warning/20 text-warning",
  low: "bg-destructive/20 text-destructive",
};

const engagementLabels = {
  high: "Alto",
  medium: "Médio",
  low: "Baixo",
};

const statusColors = {
  active: "bg-success/20 text-success",
  inactive: "bg-muted text-muted-foreground",
  blocked: "bg-destructive/20 text-destructive",
};

const statusLabels = {
  active: "Ativo",
  inactive: "Inativo",
  blocked: "Bloqueado",
};


export function CustomerDetailsModal({ open, onOpenChange, customer, defaultTab }: CustomerDetailsModalProps) {
  const [tab, setTab] = useState(defaultTab || "products");
  const [selectedRefundProducts, setSelectedRefundProducts] = useState<string[]>([]);
  const [refundReason, setRefundReason] = useState("");
  const refundMutation = useRefundCustomerProducts();
  const { data: purchases = [], isLoading: purchasesLoading } = useCustomerPurchases(customer?.id || "");
  const { data: refunds = [], isLoading: refundsLoading } = useCustomerRefunds(customer?.id || "");
  const { data: enrollments = [], refetch: refetchEnrollments } = useCustomerEnrollments(customer?.id || "");
  const repairMutation = useRepairEnrollments();

  // Build product name map from enriched enrollments
  const productNames = useMemo(() => {
    const map: Record<string, string> = {};
    (enrollments as any[]).forEach((e: any) => {
      if (e.productId && e.productName) map[e.productId] = e.productName;
    });
    return map;
  }, [enrollments]);

  useEffect(() => {
    if (open) {
      setTab(defaultTab || "products");
      setSelectedRefundProducts([]);
      setRefundReason("");
    }
  }, [open, defaultTab]);

  if (!customer) return null;

  const fmt = (val?: number | null) => {
    if (val == null || isNaN(val as number)) return "-";
    return `R$ ${Number(val).toFixed(2).replace(".", ",")}`;
  };

  const refundStatusColor = (status?: string) => {
    if (status === "refunded") return "bg-success/20 text-success";
    if (status === "failed") return "bg-destructive/20 text-destructive";
    return "bg-muted text-muted-foreground";
  };

  const toggleRefundProduct = (productId: string) => {
    setSelectedRefundProducts((prev) =>
      prev.includes(productId) ? prev.filter((p) => p !== productId) : [...prev, productId]
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[800px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">Detalhes do Cliente</DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Customer Header */}
          <div className="flex items-start gap-4 p-4 rounded-lg bg-muted/50">
            <Avatar className="h-16 w-16">
              <AvatarImage src={customer.avatar} />
              <AvatarFallback className="bg-primary/20 text-primary text-xl">
                {customer.name.split(" ").map((n) => n[0]).join("")}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-semibold">{customer.name}</h2>
                <Badge className={statusColors[customer.status as keyof typeof statusColors]}>
                  {statusLabels[customer.status as keyof typeof statusLabels]}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground">{customer.email}</p>
              <p className="text-sm text-muted-foreground">{customer.phone}</p>
              <CopyableId id={customer.cpf} label="CPF" className="mt-2" />
            </div>
            <div className="text-right">
              <p className="text-2xl font-bold text-success">{customer.totalSpent}</p>
              <p className="text-sm text-muted-foreground">Total gasto</p>
            </div>
          </div>

          {/* Quick Stats */}
          <div className="grid grid-cols-4 gap-4">
            <Card className="border-border">
              <CardContent className="p-4 text-center">
                <Calendar className="h-5 w-5 mx-auto text-primary mb-2" />
                <p className="text-sm font-medium">
                  {(customer as any).firstAccessAt
                    ? new Date((customer as any).firstAccessAt).toLocaleString("pt-BR")
                    : "—"}
                </p>
                <p className="text-xs text-muted-foreground">Primeiro acesso</p>
              </CardContent>
            </Card>
            <Card className="border-border">
              <CardContent className="p-4 text-center">
                <Clock className="h-5 w-5 mx-auto text-secondary mb-2" />
                <p className="text-sm font-medium">
                  {(customer as any).lastAccessAt
                    ? new Date((customer as any).lastAccessAt).toLocaleString("pt-BR")
                    : "—"}
                </p>
                <p className="text-xs text-muted-foreground">Último acesso</p>
              </CardContent>
            </Card>
            <Card className="border-border">
              <CardContent className="p-4 text-center">
                <Package className="h-5 w-5 mx-auto text-warning mb-2" />
                <p className="text-sm font-medium">{(enrollments as any[]).length || (customer.products || []).length}</p>
                <p className="text-xs text-muted-foreground">Produtos</p>
              </CardContent>
            </Card>
            <Card className="border-border">
              <CardContent className="p-4 text-center">
                <TrendingUp className="h-5 w-5 mx-auto text-success mb-2" />
                <Badge className={engagementColors[customer.engagement as keyof typeof engagementColors]}>
                  {engagementLabels[customer.engagement as keyof typeof engagementLabels]}
                </Badge>
                <p className="text-xs text-muted-foreground mt-1">Engajamento</p>
              </CardContent>
            </Card>
          </div>

          {/* Tabs */}
          <Tabs value={tab} onValueChange={setTab} className="space-y-4">
            <TabsList className="grid grid-cols-5 w-full">
              <TabsTrigger value="products">Produtos</TabsTrigger>
              <TabsTrigger value="subscriptions" className="gap-1">
                <RefreshCw className="h-3 w-3" />
                Assinaturas
              </TabsTrigger>
              <TabsTrigger value="purchases">Compras</TabsTrigger>
              <TabsTrigger value="refunds" className="gap-1">
                <DollarSign className="h-3 w-3" />
                Reembolsos
              </TabsTrigger>
              <TabsTrigger value="history">Histórico</TabsTrigger>
            </TabsList>

            {/* Products Tab */}
            <TabsContent value="products" className="space-y-4">
              <div className="flex justify-end">
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5 text-xs"
                  disabled={repairMutation.isPending}
                  onClick={() => repairMutation.mutate(customer.id, { onSuccess: () => refetchEnrollments() })}
                >
                  <RefreshCw className={`h-3 w-3 ${repairMutation.isPending ? "animate-spin" : ""}`} />
                  {repairMutation.isPending ? "Reparando..." : "Reparar matrículas de bump"}
                </Button>
              </div>
              {(enrollments as any[]).length > 0 ? (
                (enrollments as any[]).map((e: any) => (
                  <Card key={e.id} className="border-border">
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                            {e.productThumbnail
                              ? <img src={e.productThumbnail} alt="" className="h-10 w-10 rounded-lg object-cover" />
                              : <Package className="h-5 w-5 text-primary" />}
                          </div>
                          <div>
                            <h4 className="font-medium">{e.productName || e.productId}</h4>
                            <p className="text-xs text-muted-foreground">
                              {e.createdAt ? `Matriculado em ${new Date(e.createdAt).toLocaleDateString("pt-BR")}` : "Produto atribuído"}
                            </p>
                          </div>
                        </div>
                        <Badge variant="secondary" className={e.status === "active" ? "bg-success/20 text-success" : "bg-muted text-muted-foreground"}>
                          {e.status === "active" ? "Ativo" : e.status || "Ativo"}
                        </Badge>
                      </div>
                    </CardContent>
                  </Card>
                ))
              ) : (
                <div className="py-8 text-center text-muted-foreground">
                  <Package className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p>Nenhum produto atribuído</p>
                </div>
              )}
            </TabsContent>

            {/* Subscriptions Tab */}
            <TabsContent value="subscriptions" className="space-y-4">
              <div className="py-8 text-center text-muted-foreground">
                <RefreshCw className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p>Nenhuma assinatura encontrada</p>
                <p className="text-xs mt-1">Assinaturas serão exibidas quando integradas com o gateway de pagamento</p>
              </div>
            </TabsContent>

            {/* Purchases Tab */}
            <TabsContent value="purchases" className="space-y-4">
              {purchasesLoading ? (
                <div className="py-8 text-center text-muted-foreground">
                  <Loader2 className="h-6 w-6 mx-auto mb-2 animate-spin" />
                  <p>Carregando compras...</p>
                </div>
              ) : (purchases as any[]).length > 0 ? (
                (purchases as any[]).flatMap((p: any) => {
                  const payMethod = p.paymentMethod === "credit_card" ? `Cartão • ${p.installments || 1}x` :
                    p.paymentMethod === "pix" ? "PIX" :
                    p.paymentMethod === "boleto" ? "Boleto" : p.paymentMethod || "—";
                  const statusBadge = (status: string) => (
                    <Badge variant="secondary" className={
                      status === "paid" ? "bg-success/20 text-success" :
                      status === "refunded" ? "bg-warning/20 text-warning" :
                      "bg-muted text-muted-foreground"
                    }>
                      {status === "paid" ? "Pago" : status === "pending" ? "Pendente" : status === "refunded" ? "Reembolsado" : status}
                    </Badge>
                  );
                  const rows = [
                    // Main product row
                    <Card key={`${p.id}-main`} className="border-border">
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <Badge variant="outline" className="text-xs px-1.5 py-0 border-primary text-primary">Produto Principal</Badge>
                            </div>
                            <p className="font-medium">{p.productName || productNames[p.productId] || p.productId}</p>
                            <p className="text-xs text-muted-foreground">ID: {p.productId}</p>
                            <p className="text-xs text-muted-foreground">
                              {p.createdAt ? new Date(p.createdAt).toLocaleString("pt-BR") : "-"} • {payMethod}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="font-bold">{fmt(p.originalAmount ?? p.amount)}</p>
                            {statusBadge(p.status)}
                          </div>
                        </div>
                      </CardContent>
                    </Card>,
                    // Order bump rows
                    ...(p.orderBumps || []).map((b: any) => (
                      <Card key={`${p.id}-bump-${b.id}`} className="border-border">
                        <CardContent className="p-4">
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-1">
                                <Badge variant="outline" className="text-xs px-1.5 py-0 border-secondary text-secondary">Order Bump</Badge>
                              </div>
                              <p className="font-medium">{b.productName || b.name || b.productId || b.id}</p>
                              {b.productId && <p className="text-xs text-muted-foreground">ID: {b.productId}</p>}
                              <p className="text-xs text-muted-foreground">
                                {p.createdAt ? new Date(p.createdAt).toLocaleString("pt-BR") : "-"} • {payMethod}
                              </p>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="font-bold">{b.price != null ? fmt(b.price) : "—"}</p>
                              {statusBadge(p.status)}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    )),
                  ];
                  return rows;
                })
              ) : (
                <div className="py-8 text-center text-muted-foreground">
                  <CreditCard className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p>Nenhuma compra registrada</p>
                </div>
              )}
            </TabsContent>

            <TabsContent value="refunds" className="space-y-4">
              <Card className="border-border">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Reembolsar produtos</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {(() => {
                    const refundProducts = (enrollments as any[]).length > 0
                      ? (enrollments as any[]).map((e: any) => ({ id: e.productId || e.id, name: e.productName || e.productId || e.id }))
                      : (customer.products || []).map((pid: string) => ({ id: pid, name: productNames[pid] || pid }));
                    return (
                      <>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Checkbox
                              checked={selectedRefundProducts.length === refundProducts.length && refundProducts.length > 0}
                              onCheckedChange={() => setSelectedRefundProducts(prev => prev.length === refundProducts.length ? [] : refundProducts.map(p => p.id))}
                            />
                            <span className="text-sm">Selecionar todos</span>
                          </div>
                          <Badge variant="secondary" className="text-xs">
                            {selectedRefundProducts.length}/{refundProducts.length} selecionado(s)
                          </Badge>
                        </div>
                        <div className="space-y-2">
                          {refundProducts.length > 0 ? (
                            refundProducts.map((prod: any) => (
                              <div key={prod.id} className="flex items-center justify-between rounded-lg border border-border p-3">
                                <div className="flex items-center gap-3">
                                  <Checkbox checked={selectedRefundProducts.includes(prod.id)} onCheckedChange={() => toggleRefundProduct(prod.id)} />
                                  <div>
                                    <p className="text-sm font-medium">{prod.name}</p>
                                    <p className="text-xs text-muted-foreground">ID: {prod.id}</p>
                                  </div>
                                </div>
                              </div>
                            ))
                          ) : (
                            <div className="py-6 text-center text-muted-foreground text-sm">
                              Nenhum produto ativo para reembolsar.
                            </div>
                          )}
                        </div>
                      </>
                    );
                  })()}

                  <div className="grid gap-2">
                    <Label>Motivo (opcional)</Label>
                    <Textarea value={refundReason} onChange={(e) => setRefundReason(e.target.value)} placeholder="Ex: pedido do cliente / chargeback / erro na compra" />
                  </div>

                  <div className="flex justify-end gap-2">
                    <Button
                      variant="outline"
                      onClick={() => { setSelectedRefundProducts([]); setRefundReason(""); }}
                      disabled={refundMutation.isPending}
                    >
                      Limpar
                    </Button>
                    <Button
                      onClick={() =>
                        refundMutation.mutate({
                          customerId: customer.id,
                          productIds: selectedRefundProducts,
                          refundAll: false,
                          reason: refundReason || undefined,
                        })
                      }
                      disabled={refundMutation.isPending || selectedRefundProducts.length === 0}
                    >
                      {refundMutation.isPending ? "Processando..." : "Reembolsar selecionados"}
                    </Button>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-border">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Histórico de reembolsos</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {refundsLoading ? (
                    <div className="py-6 text-center text-muted-foreground">
                      <Loader2 className="h-6 w-6 mx-auto mb-2 animate-spin" />
                      <p>Carregando reembolsos...</p>
                    </div>
                  ) : refunds.length > 0 ? (
                    refunds.map((r: any) => (
                      <div key={r.id} className="flex items-start justify-between gap-4 rounded-lg border border-border p-3">
                        <div>
                          <p className="text-sm font-medium">{r.productName || productNames[r.productId] || r.productId}</p>
                          <p className="text-xs text-muted-foreground">{r.createdAt ? new Date(r.createdAt).toLocaleString("pt-BR") : "-"}</p>
                          {r.reason && <p className="text-xs text-muted-foreground">Motivo: {r.reason}</p>}
                          {r.providerError && <p className="text-xs text-destructive">Erro: {r.providerError}</p>}
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-bold">{fmt(r.amount)}</p>
                          <Badge variant="secondary" className={refundStatusColor(r.status)}>{r.status}</Badge>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="py-6 text-center text-muted-foreground text-sm">
                      Nenhum reembolso registrado.
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* History Tab */}
            <TabsContent value="history" className="space-y-2">
              {(() => {
                const events: { date: string; label: string; sub?: string; icon: React.ReactNode }[] = [];
                if ((customer as any).createdAt)
                  events.push({ date: (customer as any).createdAt, label: "Cadastro criado", icon: <Package className="h-4 w-4 text-primary" /> });
                if ((customer as any).firstAccessAt)
                  events.push({ date: (customer as any).firstAccessAt, label: "Primeiro acesso", icon: <Calendar className="h-4 w-4 text-success" /> });
                (purchases as any[]).filter(p => p.status === "paid").forEach(p => {
                  events.push({ date: p.createdAt || p.paidAt, label: `Compra aprovada`, sub: p.productName || p.productId, icon: <CreditCard className="h-4 w-4 text-secondary" /> });
                  // Order bump events
                  (p.orderBumps || []).forEach((b: any) => {
                    events.push({ date: p.createdAt || p.paidAt, label: `Order Bump adquirido`, sub: b.productName || b.name || b.productId || b.id, icon: <Package className="h-4 w-4 text-warning" /> });
                  });
                });
                if ((customer as any).lastAccessAt && (customer as any).lastAccessAt !== (customer as any).firstAccessAt)
                  events.push({ date: (customer as any).lastAccessAt, label: "Último acesso", icon: <Clock className="h-4 w-4 text-warning" /> });
                events.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
                if (events.length === 0) return (
                  <div className="py-8 text-center text-muted-foreground">
                    <Eye className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p>Nenhum histórico disponível</p>
                  </div>
                );
                return (
                  <div className="space-y-2">
                    {events.map((ev, i) => (
                      <div key={i} className="flex items-start gap-3 p-3 rounded-lg border border-border">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted flex-shrink-0">
                          {ev.icon}
                        </div>
                        <div className="flex-1">
                          <p className="text-sm font-medium">{ev.label}</p>
                          {ev.sub && <p className="text-xs text-muted-foreground">{ev.sub}</p>}
                        </div>
                        <p className="text-xs text-muted-foreground whitespace-nowrap">
                          {ev.date ? new Date(ev.date).toLocaleString("pt-BR") : "—"}
                        </p>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </TabsContent>
          </Tabs>
        </div>
      </DialogContent>
    </Dialog>
  );
}
