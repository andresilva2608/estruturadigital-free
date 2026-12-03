import { useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Save,
  Plus,
  Trash2,
  GripVertical,
  Tag,
  Percent,
  Clock,
  Star,
  Copy,
  Check,
  ExternalLink,
  Edit,
  MoreVertical,
  CopyPlus,
} from "lucide-react";
import { useOffers, useCreateOffer, useUpdateOffer, useDeleteOffer } from "@/hooks/useOffers";
import { useProduct } from "@/hooks/useProducts";
import { useProject } from "@/hooks/useProjects";
import { useCheckoutConfig } from "@/hooks/useCheckout";
import { Checkbox } from "@/components/ui/checkbox";
import { Link, useParams } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface Offer {
  id: string;
  name: string;
  slug: string;
  price: number;
  originalPrice: number;
  isMain: boolean;
  isActive: boolean;
  expiresAt?: string;
  salesCount: number;
  conversionRate: number;
  installments: number;
  pixDiscount: number;
  description: string;
  orderBumpIds?: string[];
  billingType?: "one_time" | "subscription";
  subscriptionConfig?: {
    period: "monthly" | "quarterly" | "semiannual" | "annual";
    recurringPrice?: number;
    trialDays?: number;
  };
}

const EMPTY_OFFER: Partial<Offer> = {
  name: "",
  slug: "",
  price: 0,
  originalPrice: 0,
  isMain: false,
  isActive: true,
  installments: 12,
  pixDiscount: 10,
  description: "",
  billingType: "one_time",
  subscriptionConfig: { period: "monthly", recurringPrice: 0, trialDays: 0 },
};

export default function Offers() {
  const { id: productId } = useParams();
  const [copied, setCopied] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingOffer, setEditingOffer] = useState<Offer | null>(null);

  // API hooks
  const { data: offersData } = useOffers(productId || "");
  const createOfferMutation = useCreateOffer(productId || "");
  const updateOfferMutation = useUpdateOffer(productId || "");
  const deleteOfferMutation = useDeleteOffer(productId || "");
  const { data: product } = useProduct(productId || "");
  const { data: project } = useProject((product as any)?.projectId || "");
  const { data: checkoutCfg } = useCheckoutConfig(productId || "");
  const catalogBumps: Array<{ id: string; name: string; price: number; enabled?: boolean }> =
    ((checkoutCfg as any)?.checkoutConfig?.orderBumps || (checkoutCfg as any)?.orderBumps || []) as any[];

  const offers: Offer[] = (offersData as any) || [];

  // Helper to safely format numbers
  const safeNumber = (val: any) => {
    const num = Number(val);
    return isNaN(num) ? 0 : num;
  };

  const isSubscription = (o: Offer) =>
    o.billingType === "subscription" || (o.billingType as any) === "monthly" || (o.billingType as any) === "yearly";
  const periodLabelOf = (o: Offer) => {
    const p = o.subscriptionConfig?.period;
    return p === "annual" ? "anual" : p === "semiannual" ? "semestral" : p === "quarterly" ? "trimestral" : "mensal";
  };

  const [newOffer, setNewOffer] = useState<Partial<Offer>>({ ...EMPTY_OFFER });

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
  };

  const payDomain = (project as any)?.payDomain;
  const checkoutBase = payDomain ? `https://${payDomain}` : window.location.origin;

  const getOfferUrl = (offerId: string) => {
    return `${checkoutBase}/checkout/${offerId}`;
  };

  const handleSaveOffer = () => {
    const src = editingOffer || newOffer;
    // Sanitiza números: campo limpo vira NaN/null e o backend (Zod) rejeita.
    const normalized: any = {
      ...src,
      price: safeNumber(src.price),
      originalPrice: safeNumber(src.originalPrice),
      installments: safeNumber(src.installments) || 12,
      pixDiscount: safeNumber(src.pixDiscount),
    };
    // Assinatura: o preço da oferta é o valor recorrente (fonte de verdade única).
    if (normalized.billingType === "subscription") {
      normalized.subscriptionConfig = {
        period: src.subscriptionConfig?.period || "monthly",
        recurringPrice: normalized.price,
        trialDays: safeNumber(src.subscriptionConfig?.trialDays),
      };
    } else {
      delete normalized.subscriptionConfig;
    }
    if (editingOffer) {
      updateOfferMutation.mutate({ offerId: editingOffer.id, data: normalized });
    } else {
      createOfferMutation.mutate(normalized);
    }
    setDialogOpen(false);
    setEditingOffer(null);
    setNewOffer({ ...EMPTY_OFFER });
  };

  const handleEditOffer = (offer: Offer) => {
    setEditingOffer(offer);
    setDialogOpen(true);
  };

  const handleDeleteOffer = (id: string) => {
    deleteOfferMutation.mutate(id);
  };

  const handleDuplicateOffer = (offer: Offer) => {
    createOfferMutation.mutate({
      name: `${offer.name} (cópia)`,
      slug: offer.slug ? `${offer.slug}-copia` : undefined,
      price: safeNumber(offer.price),
      originalPrice: safeNumber(offer.originalPrice),
      isMain: false,
      isActive: offer.isActive,
      installments: offer.installments || 12,
      pixDiscount: offer.pixDiscount || 0,
      description: offer.description,
      billingType: offer.billingType || "one_time",
      subscriptionConfig: offer.subscriptionConfig,
      orderBumpIds: offer.orderBumpIds ? [...offer.orderBumpIds] : undefined,
    } as any);
  };

  const handleSetMainOffer = (id: string) => {
    updateOfferMutation.mutate({
      offerId: id,
      data: { isMain: true } as any,
    });
  };

  const currentOffer = editingOffer || newOffer;
  const setCurrentOffer = editingOffer
    ? (data: Partial<Offer>) => setEditingOffer({ ...editingOffer, ...data })
    : (data: Partial<Offer>) => setNewOffer({ ...newOffer, ...data });

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between"
      >
        <div className="flex items-center gap-4">
          <Link to="/admin/products">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div>
            <h1 className="font-display text-2xl font-bold">Links de checkout</h1>
            <p className="text-muted-foreground">
              Cada oferta é um link salvo. Edite preço, bumps ou duplique para variar sem perder o original.
              {product ? ` · ${(product as any).name}` : ""}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {productId && (
            <Button variant="outline" className="gap-2" asChild>
              <Link to={`/admin/products/${productId}/checkout`}>
                Order bumps / Checkout
              </Link>
            </Button>
          )}
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button
                className="gap-2"
                onClick={() => {
                  setEditingOffer(null);
                  setNewOffer({ ...EMPTY_OFFER });
                }}
              >
                <Plus className="h-4 w-4" />
                Nova Oferta
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>
                  {editingOffer ? "Editar Oferta" : "Nova Oferta"}
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="grid gap-2">
                  <Label>Nome da Oferta</Label>
                  <Input
                    value={currentOffer.name}
                    onChange={(e) => setCurrentOffer({ name: e.target.value })}
                    placeholder="Ex: Black Friday 2025"
                  />
                </div>
                <div className="grid gap-2">
                  <Label>Slug (URL)</Label>
                  <Input
                    value={currentOffer.slug}
                    onChange={(e) =>
                      setCurrentOffer({
                        slug: e.target.value.toLowerCase().replace(/\s+/g, "-"),
                      })
                    }
                    placeholder="Ex: black-friday"
                  />
                </div>
                <div className="grid gap-2">
                  <Label>Modalidade</Label>
                  <Select
                    value={currentOffer.billingType || "one_time"}
                    onValueChange={(value) =>
                      setCurrentOffer({ billingType: value as "one_time" | "subscription" })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="one_time">Pagamento único</SelectItem>
                      <SelectItem value="subscription">Assinatura (recorrente)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {currentOffer.billingType === "subscription" && (
                  <>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="grid gap-2">
                        <Label>Período</Label>
                        <Select
                          value={currentOffer.subscriptionConfig?.period || "monthly"}
                          onValueChange={(value) =>
                            setCurrentOffer({
                              subscriptionConfig: {
                                ...(currentOffer.subscriptionConfig || { period: "monthly" }),
                                period: value as "monthly" | "quarterly" | "semiannual" | "annual",
                              },
                            })
                          }
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="monthly">Mensal</SelectItem>
                            <SelectItem value="quarterly">Trimestral</SelectItem>
                            <SelectItem value="semiannual">Semestral (6 meses)</SelectItem>
                            <SelectItem value="annual">Anual (12 meses)</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="grid gap-2">
                        <Label>Dias de trial</Label>
                        <Input
                          type="number"
                          min="0"
                          value={currentOffer.subscriptionConfig?.trialDays ?? 0}
                          onChange={(e) =>
                            setCurrentOffer({
                              subscriptionConfig: {
                                ...(currentOffer.subscriptionConfig || { period: "monthly" }),
                                trialDays: parseInt(e.target.value) || 0,
                              },
                            })
                          }
                        />
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground -mt-2">
                      Cartão = renovação automática a cada período. PIX = paga o período à vista e o
                      acesso expira ao fim. O preço abaixo é o valor cobrado por período.
                    </p>
                  </>
                )}
                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-2">
                    <Label>{currentOffer.billingType === "subscription" ? "Valor da assinatura (R$)" : "Preço (R$)"}</Label>
                    <Input
                      type="number"
                      value={currentOffer.price}
                      onChange={(e) =>
                        setCurrentOffer({ price: parseFloat(e.target.value) || 0 })
                      }
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label>
                      {currentOffer.billingType === "subscription"
                        ? 'Preço "De" /período (opcional)'
                        : 'Preço "De" (opcional)'}
                    </Label>
                    <Input
                      type="number"
                      value={currentOffer.originalPrice}
                      onChange={(e) =>
                        setCurrentOffer({
                          originalPrice: parseFloat(e.target.value) || 0,
                        })
                      }
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Valor riscado, só para mostrar desconto (ex.: "de R$ 99 por R$ 49").
                      Deixe 0 se não usar.
                    </p>
                  </div>
                </div>
                {/* Parcelas e desconto PIX não se aplicam a assinatura (cobrança por período). */}
                {currentOffer.billingType !== "subscription" && (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2">
                      <Label>Parcelas</Label>
                      <Select
                        value={currentOffer.installments?.toString()}
                        onValueChange={(value) =>
                          setCurrentOffer({ installments: parseInt(value) })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {[1, 2, 3, 6, 10, 12].map((n) => (
                            <SelectItem key={n} value={n.toString()}>
                              {n}x
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-2">
                      <Label>Desconto PIX (%)</Label>
                      <Input
                        type="number"
                        value={currentOffer.pixDiscount}
                        onChange={(e) =>
                          setCurrentOffer({ pixDiscount: parseInt(e.target.value) || 0 })
                        }
                      />
                    </div>
                  </div>
                )}
                <div className="grid gap-2">
                  <Label>Validade (opcional)</Label>
                  <Input
                    type="date"
                    value={currentOffer.expiresAt || ""}
                    onChange={(e) =>
                      setCurrentOffer({ expiresAt: e.target.value })
                    }
                  />
                </div>
                <div className="grid gap-2">
                  <Label>Descrição</Label>
                  <Textarea
                    value={currentOffer.description}
                    onChange={(e) =>
                      setCurrentOffer({ description: e.target.value })
                    }
                    placeholder="Descrição interna da oferta"
                    rows={2}
                  />
                </div>
                <div className="grid gap-2">
                  <Label>Order bumps neste checkout</Label>
                  {catalogBumps.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      Nenhum bump no Checkout Builder deste produto. Os bumps ficam no produto; aqui você escolhe quais entram neste link.
                    </p>
                  ) : (
                    <div className="space-y-2 rounded-md border p-3 max-h-48 overflow-y-auto">
                      {catalogBumps.map((bump) => {
                        const selected = (currentOffer.orderBumpIds || []).includes(bump.id);
                        const usingAll = currentOffer.orderBumpIds == null;
                        const checked = usingAll ? !!bump.enabled : selected;
                        return (
                          <label key={bump.id} className="flex items-start gap-2 text-sm cursor-pointer">
                            <Checkbox
                              checked={checked}
                              onCheckedChange={(v) => {
                                const allIds = catalogBumps.map((b) => b.id);
                                const current = currentOffer.orderBumpIds ?? (usingAll ? allIds.filter((id) => catalogBumps.find((b) => b.id === id)?.enabled !== false) : []);
                                const next = v
                                  ? Array.from(new Set([...current, bump.id]))
                                  : current.filter((id) => id !== bump.id);
                                setCurrentOffer({ orderBumpIds: next });
                              }}
                            />
                            <span>
                              {bump.name}{" "}
                              <span className="text-muted-foreground">· R$ {bump.price}</span>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
                <div className="flex items-center justify-between">
                  <Label>Oferta Ativa</Label>
                  <Switch
                    checked={currentOffer.isActive}
                    onCheckedChange={(checked) =>
                      setCurrentOffer({ isActive: checked })
                    }
                  />
                </div>
                <Button onClick={handleSaveOffer} className="w-full">
                  <Save className="h-4 w-4 mr-2" />
                  Salvar Oferta
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </motion.div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Total de Ofertas</p>
            <p className="text-2xl font-bold font-display">{offers.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Ofertas Ativas</p>
            <p className="text-2xl font-bold font-display text-green-500">
              {offers.filter((o) => o.isActive).length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Total de Vendas</p>
            <p className="text-2xl font-bold font-display">
              {offers.reduce((sum, o) => sum + safeNumber(o.salesCount), 0)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Melhor Conversão</p>
            <p className="text-2xl font-bold font-display text-primary">
              {offers.length
                ? Math.max(...offers.map((o) => safeNumber(o.conversionRate))).toFixed(1)
                : "0"}
              %
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Offers List */}
      <div className="grid gap-4">
        {offers.map((offer, index) => (
          <motion.div
            key={offer.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
          >
            <Card className={`${offer.isMain ? "border-primary" : ""}`}>
              <CardContent className="p-6">
                <div className="flex items-start gap-4">
                  <GripVertical className="h-5 w-5 text-muted-foreground cursor-grab mt-1" />
                  
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <span className="font-mono text-xs text-muted-foreground">
                        {offer.id}
                      </span>
                      <h3 className="font-semibold text-lg">{offer.name}</h3>
                      {offer.isMain && (
                        <Badge className="bg-primary">
                          <Star className="h-3 w-3 mr-1" />
                          Principal
                        </Badge>
                      )}
                      <Badge variant={offer.isActive ? "default" : "secondary"}>
                        {offer.isActive ? "Ativa" : "Inativa"}
                      </Badge>
                      {isSubscription(offer) && (
                        <Badge variant="outline" className="text-primary border-primary/30">
                          Assinatura · {periodLabelOf(offer)}
                        </Badge>
                      )}
                      {offer.expiresAt && (
                        <Badge variant="outline" className="gap-1">
                          <Clock className="h-3 w-3" />
                          Expira: {new Date(offer.expiresAt).toLocaleDateString("pt-BR")}
                        </Badge>
                      )}
                    </div>

                    <p className="text-sm text-muted-foreground mb-4">
                      {offer.description}
                    </p>
                    {catalogBumps.length > 0 && (
                      <div className="mb-4 flex flex-wrap gap-1.5">
                        {(offer.orderBumpIds
                          ? catalogBumps.filter((b) => offer.orderBumpIds!.includes(b.id))
                          : catalogBumps.filter((b) => b.enabled !== false)
                        ).map((b) => (
                          <Badge key={b.id} variant="outline" className="text-xs font-normal">
                            + {b.name.replace(/^Leve também:\s*/i, "")} · R$ {b.price}
                          </Badge>
                        ))}
                        {offer.orderBumpIds && offer.orderBumpIds.length === 0 && (
                          <span className="text-xs text-muted-foreground">Sem order bumps neste link</span>
                        )}
                      </div>
                    )}

                    <div className="flex items-center gap-6">
                      <div>
                        <span className="text-2xl font-bold text-success">
                          R$ {offer.price}
                        </span>
                        <span className="text-sm text-muted-foreground line-through ml-2">
                          R$ {offer.originalPrice}
                        </span>
                        {offer.originalPrice > 0 && offer.originalPrice > offer.price && (
                          <Badge variant="outline" className="ml-2 text-green-500 border-green-500/30">
                            <Percent className="h-3 w-3 mr-1" />
                            {Math.round(
                              ((offer.originalPrice - offer.price) / offer.originalPrice) * 100
                            )}
                            % OFF
                          </Badge>
                        )}
                      </div>
                      {(offer.installments || 0) > 1 && (
                        <div className="text-sm text-muted-foreground">
                          até {offer.installments}x de R${" "}
                          {(offer.price / offer.installments).toFixed(2)}
                        </div>
                      )}
                      {(offer.pixDiscount || 0) > 0 && (
                        <div className="text-sm text-muted-foreground">
                          PIX: R$ {(offer.price * (1 - offer.pixDiscount / 100)).toFixed(2)}{" "}
                          <span className="text-green-500">({offer.pixDiscount}% desc)</span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-6 mt-4 pt-4 border-t">
                      <div>
                        <p className="text-lg font-bold">{safeNumber(offer.salesCount)}</p>
                        <p className="text-xs text-muted-foreground">Vendas</p>
                      </div>
                      <div>
                        <p className="text-lg font-bold text-primary">
                          {safeNumber(offer.conversionRate).toFixed(1)}%
                        </p>
                        <p className="text-xs text-muted-foreground">Conversão</p>
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <Input
                            value={getOfferUrl(offer.id)}
                            readOnly
                            className="font-mono text-xs"
                          />
                          <Button
                            size="icon"
                            variant="outline"
                            onClick={() =>
                              handleCopy(getOfferUrl(offer.id), offer.id)
                            }
                          >
                            {copied === offer.id ? (
                              <Check className="h-4 w-4" />
                            ) : (
                              <Copy className="h-4 w-4" />
                            )}
                          </Button>
                          <Button size="icon" variant="outline" asChild>
                            <a
                              href={getOfferUrl(offer.id)}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <ExternalLink className="h-4 w-4" />
                            </a>
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="gap-1 shrink-0"
                            onClick={() => handleDuplicateOffer(offer)}
                          >
                            <CopyPlus className="h-4 w-4" />
                            Duplicar
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Switch
                      checked={offer.isActive}
                      onCheckedChange={(checked) =>
                        updateOfferMutation.mutate({
                          offerId: offer.id,
                          data: { isActive: checked } as any,
                        })
                      }
                    />
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon">
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => handleEditOffer(offer)}>
                          <Edit className="h-4 w-4 mr-2" />
                          Editar preço e bumps
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleDuplicateOffer(offer)}>
                          <CopyPlus className="h-4 w-4 mr-2" />
                          Duplicar link
                        </DropdownMenuItem>
                        {!offer.isMain && (
                          <DropdownMenuItem
                            onClick={() => handleSetMainOffer(offer.id)}
                          >
                            <Star className="h-4 w-4 mr-2" />
                            Definir como Principal
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem
                          onClick={() =>
                            handleCopy(getOfferUrl(offer.id), offer.id)
                          }
                        >
                          <Copy className="h-4 w-4 mr-2" />
                          Copiar URL
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        {!offer.isMain && (
                          <DropdownMenuItem
                            className="text-destructive"
                            onClick={() => handleDeleteOffer(offer.id)}
                          >
                            <Trash2 className="h-4 w-4 mr-2" />
                            Excluir
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
