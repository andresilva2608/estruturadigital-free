import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { CopyableId } from "@/components/admin/CopyableId";
import { RefreshCw, DollarSign, Gift } from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  Dialog,
  DialogContent,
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
import { toast } from "sonner";
import { paymentsApi, type InstallmentOption } from "@/lib/api/payments";
import { Checkbox } from "@/components/ui/checkbox";
import { useCheckoutConfig } from "@/hooks/useCheckout";

interface OfferVisibility {
  checkout: boolean;
  memberArea: boolean;
}

interface Offer {
  id: number;
  uniqueId: string;
  name: string;
  slug: string;
  price: number;
  originalPrice: number;
  isMain: boolean;
  isActive: boolean;
  installments: number;
  description: string;
  expiresAt?: string;
  billingType?: 'one_time' | 'subscription';
  visibility?: OfferVisibility;
  creditsGranted?: number;
  orderBumpIds?: string[];
  subscriptionConfig?: {
    period: 'monthly' | 'quarterly' | 'semiannual' | 'annual';
    recurringPrice: number;
    setupFee: number;
    trialDays: number;
  };
}

interface OfferModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  offer?: Offer | null;
  onSave: (offer: Partial<Offer>) => void;
  /** Modalidade padrão sugerida ao criar uma nova oferta (a oferta pode ter modalidade própria). */
  productBillingType?: 'one_time' | 'subscription';
  /** Preço definido no produto — pré-preenche a oferta nova (a oferta é a fonte de verdade). */
  productPrice?: number;
  /** Config de assinatura do produto — pré-preenche período/trial da oferta nova. */
  productSubscriptionConfig?: {
    period?: 'monthly' | 'quarterly' | 'semiannual' | 'annual';
    trialDays?: number;
  };
  /** Produto da oferta — usado para ler as taxas reais de parcelamento do MP do tenant. */
  productId?: string;
}

const DEFAULT_VISIBILITY: OfferVisibility = { checkout: true, memberArea: false };

export function OfferModal({ open, onOpenChange, offer, onSave, productBillingType = 'one_time', productPrice = 0, productSubscriptionConfig, productId }: OfferModalProps) {
  const navigate = useNavigate();
  const [formData, setFormData] = useState<{
    name: string;
    slug: string;
    price: number;
    originalPrice: number;
    isMain: boolean;
    isActive: boolean;
    installments: number;
    description: string;
    expiresAt: string;
    billingType: 'one_time' | 'subscription';
    visibility: OfferVisibility;
    creditsGranted: number;
    orderBumpIds?: string[];
    subscriptionConfig: {
      period: 'monthly' | 'quarterly' | 'semiannual' | 'annual';
      recurringPrice: number;
      setupFee: number;
      trialDays: number;
    };
  }>({
    name: "",
    slug: "",
    price: 0,
    originalPrice: 0,
    isMain: false,
    isActive: true,
    installments: 12,
    description: "",
    expiresAt: "",
    billingType: productBillingType,
    visibility: { ...DEFAULT_VISIBILITY },
    creditsGranted: 0,
    orderBumpIds: undefined,
    subscriptionConfig: {
      period: 'monthly',
      recurringPrice: 0,
      setupFee: 0,
      trialDays: 0,
    },
  });

  useEffect(() => {
    if (offer) {
      // Normaliza billingType legado (monthly/yearly) para subscription
      const normalizedBilling: 'one_time' | 'subscription' =
        offer.billingType === 'subscription' ? 'subscription'
        : (offer.billingType as any) === 'monthly' || (offer.billingType as any) === 'yearly' ? 'subscription'
        : offer.billingType === 'one_time' ? 'one_time'
        : productBillingType;
      setFormData({
        name: offer.name,
        slug: offer.slug || "",
        price: offer.price,
        originalPrice: offer.originalPrice,
        isMain: offer.isMain,
        isActive: offer.isActive ?? true,
        installments: offer.installments || 12,
        description: offer.description || "",
        expiresAt: offer.expiresAt || "",
        billingType: normalizedBilling,
        visibility: { ...DEFAULT_VISIBILITY, ...(offer.visibility || {}) },
        creditsGranted: offer.creditsGranted ?? 0,
        orderBumpIds: offer.orderBumpIds,
        subscriptionConfig: offer.subscriptionConfig || {
          period: 'monthly',
          recurringPrice: offer.price,
          setupFee: 0,
          trialDays: 0,
        },
      });
    } else {
      // Oferta nova: pré-preenche com o preço/período do produto (a oferta é a fonte de verdade).
      setFormData({
        name: "",
        slug: "",
        price: productPrice || 0,
        originalPrice: 0,
        isMain: false,
        isActive: true,
        installments: 12,
        description: "",
        expiresAt: "",
        billingType: productBillingType,
        visibility: { ...DEFAULT_VISIBILITY },
        creditsGranted: 0,
        orderBumpIds: undefined,
        subscriptionConfig: {
          period: productSubscriptionConfig?.period || 'monthly',
          recurringPrice: productPrice || 0,
          setupFee: 0,
          trialDays: productSubscriptionConfig?.trialDays || 0,
        },
      });
    }
  }, [offer, open, productBillingType, productPrice, productSubscriptionConfig]);

  const handleSubmit = () => {
    // Preço 0 é válido (oferta de produto grátis); apenas nome é obrigatório e o preço não pode ser negativo.
    if (!formData.name || formData.price < 0) {
      toast.error("Informe um nome e um preço válido (0 ou mais)");
      return;
    }

    const uniqueId = offer?.uniqueId || `offer_${Math.random().toString(36).substring(2, 10)}`;

    // Assinatura: o "Preço de Venda" da oferta é o valor recorrente (fonte de verdade única).
    const normalizedForm = formData.billingType === 'subscription'
      ? {
          ...formData,
          subscriptionConfig: {
            ...formData.subscriptionConfig,
            recurringPrice: formData.price,
          },
        }
      : formData;

    // O toast de sucesso/erro é disparado pela mutation (useCreateOffer/useUpdateOffer)
    // após a resposta do backend — não anunciamos sucesso aqui de forma otimista.
    onSave({
      ...offer,
      ...normalizedForm,
      uniqueId,
    });

    onOpenChange(false);
  };

  const discount = formData.originalPrice > 0 
    ? Math.round((1 - formData.price / formData.originalPrice) * 100) 
    : 0;

  // Parcelas REAIS (com juros) lidas do Mercado Pago do tenant. Enquanto não
  // carregam, caímos no cálculo ingênuo (preço/N) apenas como placeholder visual.
  const { data: checkoutCfg } = useCheckoutConfig(productId || "");
  const catalogBumps: Array<{ id: string; name: string; price: number; enabled?: boolean }> =
    ((checkoutCfg as any)?.checkoutConfig?.orderBumps || (checkoutCfg as any)?.orderBumps || []) as any[];

  const [mpInstallments, setMpInstallments] = useState<InstallmentOption[]>([]);
  const [loadingInstallments, setLoadingInstallments] = useState(false);
  const [installmentsError, setInstallmentsError] = useState<string | null>(null);

  useEffect(() => {
    // Só faz sentido para compra avulsa (assinatura não parcela no cartão).
    if (!open || formData.billingType !== 'one_time' || formData.price <= 0) {
      setMpInstallments([]);
      setInstallmentsError(null);
      return;
    }
    let cancelled = false;
    setLoadingInstallments(true);
    setInstallmentsError(null);
    const t = setTimeout(async () => {
      try {
        const res = await paymentsApi.getInstallments(formData.price, productId);
        if (!cancelled) setMpInstallments(res.installments || []);
      } catch (e: any) {
        if (!cancelled) {
          setMpInstallments([]);
          setInstallmentsError(
            e?.response?.data?.error || 'Não foi possível ler as taxas de parcelamento do Mercado Pago.'
          );
        }
      } finally {
        if (!cancelled) setLoadingInstallments(false);
      }
    }, 500);
    return () => { cancelled = true; clearTimeout(t); };
  }, [open, formData.price, formData.billingType, productId]);

  const fmtBRL = (v: number) => v.toFixed(2).replace('.', ',');
  const selectedInstallment = mpInstallments.find((i) => i.installments === formData.installments);
  const installmentValue = selectedInstallment
    ? fmtBRL(selectedInstallment.installmentAmount)
    : (formData.installments > 0 ? fmtBRL(formData.price / formData.installments) : '0,00');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">
            {offer ? "Editar Oferta" : "Criar Nova Oferta"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Basic Info */}
          <div className="space-y-4">
            <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">
              Informações Básicas
            </h3>

            {offer?.uniqueId && (
              <div className="space-y-2">
                <Label>ID da Oferta</Label>
                <CopyableId id={offer.uniqueId} />
                <p className="text-xs text-muted-foreground">
                  Use este ID para integrações com ferramentas de nota fiscal
                </p>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="name">Nome da Oferta *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Ex: Black Friday 2024"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="slug">Slug (URL)</Label>
                <Input
                  id="slug"
                  value={formData.slug}
                  onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                  placeholder="black-friday-2024"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Descrição</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Descrição da oferta para o checkout..."
                rows={2}
              />
            </div>
          </div>

          {/* Modalidade de cobrança (por oferta) */}
          <div className="space-y-4">
            <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">
              Modalidade
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div
                onClick={() => setFormData({ ...formData, billingType: 'one_time' })}
                className={`p-3 rounded-lg border-2 cursor-pointer transition-all ${
                  formData.billingType === 'one_time'
                    ? 'border-primary bg-primary/10'
                    : 'border-border hover:border-primary/50'
                }`}
              >
                <div className="flex items-center gap-2">
                  <DollarSign className={`h-5 w-5 ${formData.billingType === 'one_time' ? 'text-primary' : 'text-muted-foreground'}`} />
                  <div>
                    <p className="font-semibold text-sm">Pagamento Único</p>
                    <p className="text-xs text-muted-foreground">Compra avulsa / pacote</p>
                  </div>
                </div>
              </div>
              <div
                onClick={() => setFormData({ ...formData, billingType: 'subscription', installments: 1 })}
                className={`p-3 rounded-lg border-2 cursor-pointer transition-all ${
                  formData.billingType === 'subscription'
                    ? 'border-primary bg-primary/10'
                    : 'border-border hover:border-primary/50'
                }`}
              >
                <div className="flex items-center gap-2">
                  <RefreshCw className={`h-5 w-5 ${formData.billingType === 'subscription' ? 'text-primary' : 'text-muted-foreground'}`} />
                  <div>
                    <p className="font-semibold text-sm">Assinatura</p>
                    <p className="text-xs text-muted-foreground">Cobrança recorrente</p>
                  </div>
                </div>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Um mesmo produto pode ter ofertas de modalidades diferentes (ex.: assinatura + pacotes avulsos).
            </p>
          </div>

          {/* Pricing */}
          <div className="space-y-4">
            <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">
              Preços
            </h3>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="price">
                  {formData.billingType === 'subscription' ? 'Valor da Assinatura *' : 'Preço de Venda *'}
                </Label>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">R$</span>
                  <Input
                    id="price"
                    type="number"
                    min="0"
                    step="0.01"
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: parseFloat(e.target.value) || 0 })}
                    className="text-lg font-bold text-success"
                  />
                </div>
                {formData.billingType === 'subscription' && (
                  <p className="text-xs text-muted-foreground">
                    Valor cobrado a cada renovação (este é o preço que vale no checkout).
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="originalPrice">Preço Original (De)</Label>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">R$</span>
                  <Input
                    id="originalPrice"
                    type="number"
                    min="0"
                    step="0.01"
                    value={formData.originalPrice}
                    onChange={(e) => setFormData({ ...formData, originalPrice: parseFloat(e.target.value) || 0 })}
                    className="line-through text-muted-foreground"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Desconto</Label>
                <div className="h-10 flex items-center justify-center rounded-md bg-success/20 text-success font-bold">
                  {discount}% OFF
                </div>
              </div>
            </div>

            {/* Parcelamento só faz sentido em pagamento único. Na assinatura a cobrança
                é por período (mensal/trimestral/semestral/anual), sem parcelar. */}
            {formData.billingType === 'one_time' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="installments">Parcelamento (até X vezes)</Label>
                  <Select
                    value={formData.installments.toString()}
                    onValueChange={(value) => setFormData({ ...formData, installments: parseInt(value) })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => {
                        const opt = mpInstallments.find((i) => i.installments === n);
                        const label =
                          n === 1
                            ? "1x à vista"
                            : opt
                            ? `${n}x de R$ ${fmtBRL(opt.installmentAmount)}${opt.hasInterest ? " (com juros)" : " sem juros"}`
                            : `${n}x`;
                        return (
                          <SelectItem key={n} value={n.toString()}>
                            {label}
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Valor da Parcela</Label>
                  <div className="h-10 flex items-center px-3 rounded-md bg-muted text-sm">
                    {loadingInstallments
                      ? "Calculando…"
                      : `${formData.installments}x de R$ ${installmentValue}`}
                  </div>
                </div>
              </div>
            )}

            {formData.billingType === 'one_time' && (
              selectedInstallment?.hasInterest ? (
                <p className="text-xs text-muted-foreground">
                  Total parcelado: R$ {fmtBRL(selectedInstallment.totalAmount)} ({selectedInstallment.installments}x de R$ {fmtBRL(selectedInstallment.installmentAmount)}). Juros do parcelamento aplicado pelo Mercado Pago.
                </p>
              ) : selectedInstallment && !selectedInstallment.hasInterest && formData.installments > 1 ? (
                <p className="text-xs text-muted-foreground">
                  Parcelamento sem juros configurado na sua conta do Mercado Pago.
                </p>
              ) : installmentsError ? (
                <p className="text-xs text-warning">{installmentsError} Exibindo estimativa sem juros.</p>
              ) : null
            )}
          </div>

          {/* Subscription Settings (when THIS offer is subscription) */}
          {formData.billingType === 'subscription' && (
            <div className="space-y-4">
              <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide flex items-center gap-2">
                <RefreshCw className="h-4 w-4" />
                Configurações de Assinatura
              </h3>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Período de Cobrança</Label>
                  <Select
                    value={formData.subscriptionConfig.period}
                    onValueChange={(value: 'monthly' | 'quarterly' | 'semiannual' | 'annual') =>
                      setFormData({
                        ...formData,
                        subscriptionConfig: { ...formData.subscriptionConfig, period: value },
                      })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="monthly">Mensal</SelectItem>
                      <SelectItem value="quarterly">Trimestral</SelectItem>
                      <SelectItem value="semiannual">Semestral</SelectItem>
                      <SelectItem value="annual">Anual</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Dias de Trial</Label>
                  <Input
                    type="number"
                    min="0"
                    value={formData.subscriptionConfig.trialDays}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        subscriptionConfig: {
                          ...formData.subscriptionConfig,
                          trialDays: parseInt(e.target.value) || 0,
                        },
                      })
                    }
                  />
                  <p className="text-xs text-muted-foreground">
                    Período gratuito antes da primeira cobrança
                  </p>
                </div>
              </div>

              {/* Subscription Preview */}
              <div className="p-4 rounded-lg bg-primary/10 border border-primary/30">
                <div className="flex items-center gap-2 mb-2">
                  <RefreshCw className="h-4 w-4 text-primary" />
                  <span className="font-semibold text-primary">Prévia da Oferta</span>
                </div>
                <div className="text-sm space-y-1">
                  <p>
                    <span className="text-muted-foreground">Recorrência:</span>{" "}
                    <span className="font-medium">
                      R$ {formData.price.toFixed(2)} / {
                        formData.subscriptionConfig.period === 'monthly' ? 'mês' :
                        formData.subscriptionConfig.period === 'quarterly' ? 'trimestre' :
                        formData.subscriptionConfig.period === 'semiannual' ? 'semestre' : 'ano'
                      }
                    </span>
                  </p>
                  {formData.subscriptionConfig.trialDays > 0 && (
                    <p>
                      <span className="text-muted-foreground">Trial:</span>{" "}
                      <span className="font-medium">{formData.subscriptionConfig.trialDays} dias grátis</span>
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Créditos concedidos (pacote) — apenas para pagamento único */}
          {formData.billingType === 'one_time' && (
            <div className="space-y-4">
              <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">
                Créditos do Pacote
              </h3>
              <div className="space-y-2">
                <Label htmlFor="creditsGranted">Créditos concedidos ao comprar</Label>
                <Input
                  id="creditsGranted"
                  type="number"
                  min="0"
                  step="1"
                  value={formData.creditsGranted}
                  onChange={(e) => setFormData({ ...formData, creditsGranted: parseInt(e.target.value) || 0 })}
                />
                <p className="text-xs text-muted-foreground">
                  Quantos créditos o aluno recebe ao comprar esta oferta. Deixe 0 se a oferta não concede créditos.
                  Os créditos são consumidos conforme o uso dentro do produto.
                </p>
              </div>
            </div>
          )}

          {/* Settings */}
          <div className="space-y-4">
            <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">
              Configurações
            </h3>

            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 rounded-lg border border-border">
                <div>
                  <Label>Oferta Principal</Label>
                  <p className="text-xs text-muted-foreground">
                    Será exibida como padrão no checkout
                  </p>
                </div>
                <Switch
                  checked={formData.isMain}
                  onCheckedChange={(checked) => setFormData({ ...formData, isMain: checked })}
                />
              </div>

              <div className="flex items-center justify-between p-3 rounded-lg border border-border">
                <div>
                  <Label>Oferta Ativa</Label>
                  <p className="text-xs text-muted-foreground">
                    Disponível para compra
                  </p>
                </div>
                <Switch
                  checked={formData.isActive}
                  onCheckedChange={(checked) => setFormData({ ...formData, isActive: checked })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="expiresAt">Data de Expiração (opcional)</Label>
                <Input
                  id="expiresAt"
                  type="datetime-local"
                  value={formData.expiresAt}
                  onChange={(e) => setFormData({ ...formData, expiresAt: e.target.value })}
                />
                <p className="text-xs text-muted-foreground">
                  Deixe em branco para oferta sem expiração
                </p>
              </div>
            </div>
          </div>

          {/* Visibilidade */}
          <div className="space-y-4">
            <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">
              Onde exibir
            </h3>
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 rounded-lg border border-border">
                <div>
                  <Label>Exibir no Checkout</Label>
                  <p className="text-xs text-muted-foreground">
                    Disponível na página de checkout público (link/ID da oferta)
                  </p>
                </div>
                <Switch
                  checked={formData.visibility.checkout}
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, visibility: { ...formData.visibility, checkout: checked } })
                  }
                />
              </div>

              <div className="flex items-center justify-between p-3 rounded-lg border border-border">
                <div>
                  <Label>Exibir na Área de Membros</Label>
                  <p className="text-xs text-muted-foreground">
                    Aparece para o aluno dentro do produto (ex.: pacotes/upgrades)
                  </p>
                </div>
                <Switch
                  checked={formData.visibility.memberArea}
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, visibility: { ...formData.visibility, memberArea: checked } })
                  }
                />
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">
              Order bumps neste checkout
            </h3>
            <p className="text-xs text-muted-foreground">
              Marque os que entram neste link. Preço e ordem se editam na tela de bumps.
            </p>
            {catalogBumps.length > 0 && (
              <div className="space-y-2 rounded-md border p-3">
                {catalogBumps.map((bump) => {
                  const usingAll = formData.orderBumpIds == null;
                  const checked = usingAll ? bump.enabled !== false : formData.orderBumpIds!.includes(bump.id);
                  return (
                    <label key={bump.id} className="flex items-start gap-2 text-sm cursor-pointer">
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(v) => {
                          const allEnabled = catalogBumps.filter((b) => b.enabled !== false).map((b) => b.id);
                          const current = formData.orderBumpIds ?? allEnabled;
                          const next = v
                            ? Array.from(new Set([...current, bump.id]))
                            : current.filter((id) => id !== bump.id);
                          setFormData({ ...formData, orderBumpIds: next });
                        }}
                      />
                      <span>
                        {bump.name} <span className="text-muted-foreground">· R$ {bump.price}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
            {productId && (
              <Button
                type="button"
                variant="outline"
                className="w-full gap-2"
                onClick={() => {
                  onOpenChange(false);
                  const oid = offer?.uniqueId || (offer as { id?: string })?.id;
                  navigate(
                    `/admin/products/${productId}/checkout?tab=bumps${oid ? `&offerId=${oid}` : ""}`,
                  );
                }}
              >
                <Gift className="h-4 w-4" />
                Editar order bumps
              </Button>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button 
            onClick={handleSubmit}
            className="bg-gradient-to-r from-primary to-secondary hover:opacity-90"
          >
            {offer ? "Salvar Alterações" : "Criar Oferta"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
