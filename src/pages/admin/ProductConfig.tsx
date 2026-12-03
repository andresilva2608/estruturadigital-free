import { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Save,
  Eye,
  Package,
  Layers,
  DollarSign,
  ShoppingCart,
  Plus,
  Trash2,
  GripVertical,
  Image,
  Upload,
  Tag,
  Gift,
  Clock,
  Users,
  TrendingUp,
  BarChart2,
  Bot,
  Edit,
  CreditCard,
  RefreshCw,
  Calendar,
  X,
  Loader2,
  FolderOpen,
  Copy,
  CopyPlus,
  Check,
  ExternalLink,
  BookOpen,
  Zap,
  Shield,
  MessageSquare,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { OfferModal } from "@/components/admin/OfferModal";
import { CopyableId } from "@/components/admin/CopyableId";
import { ContentManager } from "@/components/admin/content/ContentManager";
import { toast } from "sonner";
import { SortableItem, VerticalSortableList, reorderById } from "@/components/admin/SortableItem";
import { useProduct, useUpdateProduct, useProductOffers, useProductStats } from "@/hooks/useProducts";
import { useCreateOffer, useUpdateOffer, useDeleteOffer } from "@/hooks/useOffers";
import { useCheckoutConfig, useSaveCheckoutConfig } from "@/hooks/useCheckout";
import { useProjects, useProject } from "@/hooks/useProjects";
import { useCompanyProfile } from "@/hooks/useCompanyProfile";
import { uploadsApi } from "@/lib/api/uploads";
import { useAuth } from "@/contexts/AuthContext";
import api from "@/lib/api/client";

const CATEGORY_OPTIONS = [
  { value: "dev", label: "Desenvolvimento / Programação" },
  { value: "design", label: "Design / UI UX" },
  { value: "marketing", label: "Marketing / Vendas" },
  { value: "business", label: "Negócios / Empreendedorismo" },
  { value: "finance", label: "Finanças / Investimentos" },
  { value: "health", label: "Saúde / Fitness" },
  { value: "education", label: "Educação / Concursos" },
  { value: "languages", label: "Idiomas" },
  { value: "lifestyle", label: "Desenvolvimento Pessoal / Lifestyle" },
  { value: "music", label: "Música" },
  { value: "spirituality", label: "Espiritualidade" },
];

interface AppIntegrationConfig {
  enabled: boolean;
  baseUrl: string;
  apiKey: string;
  provisionPath: string;
  revokePath: string;
}

interface SubscriptionConfig {
  period: 'monthly' | 'quarterly' | 'semiannual' | 'annual';
  price: number;
  trialDays: number;
  allowCancellation: boolean;
  maxCycles: number | null;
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
  visibility?: { checkout: boolean; memberArea: boolean };
  creditsGranted?: number;
  orderBumpIds?: string[];
  subscriptionConfig?: {
    period: 'monthly' | 'quarterly' | 'semiannual' | 'annual';
    recurringPrice: number;
    setupFee: number;
    trialDays: number;
  };
}


export default function ProductConfig() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState(() => {
    // Abre direto na aba indicada pelo hash da URL (ex.: .../config#content)
    const hash = window.location.hash.replace("#", "");
    const validTabs = ["general", "offers", "checkout", "content"];
    return validTabs.includes(hash) ? hash : "general";
  });
  const [offers, setOffers] = useState<Offer[]>([]);
  const [orderBumps, setOrderBumps] = useState<{ id: string; name: string; price: number; enabled: boolean }[]>([]);
  const [bumpsLoaded, setBumpsLoaded] = useState(false);
  // Config de créditos do produto (consumo por uso). tokensPerCredit = fórmula (tokens por crédito).
  // applicationCost = custo (em créditos) da "Aplicação prática" do a área de membros (0 = grátis).
  const [creditsConfig, setCreditsConfig] = useState<{ enabled: boolean; tokensPerCredit: number; applicationCost: number }>({
    enabled: false,
    tokensPerCredit: 1000,
    applicationCost: 0,
  });

  // Load product data from backend
  const { data: product, isLoading: loadingProduct } = useProduct(id || "");
  const { data: productStats, isLoading: loadingStats } = useProductStats(id || "");
  const updateProduct = useUpdateProduct();
  const { data: checkoutCfg } = useCheckoutConfig(id || "");
  const saveCheckoutConfig = useSaveCheckoutConfig(id || "");
  const { data: projectsData } = useProjects();
  const projects = projectsData?.data || [];
  const { data: offersData } = useProductOffers(id || "");
  // Projeto do produto: usado para gerar links públicos no domínio personalizado (appDomain)
  const { data: productProject } = useProject((product as any)?.projectId || "");

  // Form state populated from backend
  const [productName, setProductName] = useState("");
  const [productDescription, setProductDescription] = useState("");
  const [productCategory, setProductCategory] = useState("dev");
  const [customCategory, setCustomCategory] = useState("");
  const [productTags, setProductTags] = useState("");
  const [showInShowcase, setShowInShowcase] = useState(true);
  const [showPriceInShowcase, setShowPriceInShowcase] = useState(true);
  const [commentsPrivateByDefault, setCommentsPrivateByDefault] = useState(false);
  // Produto grátis: aluno entra pelo checkout sem pagar (acesso liberado na hora).
  const [isFree, setIsFree] = useState(false);
  // Teste grátis: não-assinante inicia N dias de acesso completo (só a área de membros hoje).
  const [freeTrialEnabled, setFreeTrialEnabled] = useState(false);
  const [freeTrialDays, setFreeTrialDays] = useState(7);
  const [showcaseOfferId, setShowcaseOfferId] = useState("");
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const { user } = useAuth();
  const { data: currentCompany } = useCompanyProfile(user?.companyId);
  
  const hasExternalAppFeature = (currentCompany as any)?.modules?.external_apps?.enabled === true;

  const [appUrl, setAppUrl] = useState("");
  const [appSecret, setAppSecret] = useState("");
  const [ssoTest, setSsoTest] = useState<null | { testing: boolean; reachable?: boolean; statusCode?: number | null; latencyMs?: number; error?: string }>(null);

  const handleTestSso = async () => {
    if (!id || !appUrl) return;
    setSsoTest({ testing: true });
    try {
      const { data } = await api.post(`/products/${id}/test-sso`);
      setSsoTest({ testing: false, ...data });
    } catch {
      setSsoTest({ testing: false, reachable: false, error: "Erro ao testar conexão" });
    }
  };
  const [appIntegration, setAppIntegration] = useState<AppIntegrationConfig>({
    enabled: false,
    baseUrl: "",
    apiKey: "",
    provisionPath: "/api/estruturadigital/provision",
    revokePath: "/api/estruturadigital/revoke",
  });

  // Populate form when product loads
  useEffect(() => {
    if (product) {
      setProductName(product.name || "");
      setProductDescription(product.description || "");
      const incomingCategory = product.category || "dev";
      const isKnownCategory = CATEGORY_OPTIONS.some((option) => option.value === incomingCategory);
      setProductCategory(incomingCategory);
      setCustomCategory(isKnownCategory ? "" : incomingCategory);
      setProductTags((product as any).settings?.tags || (product as any).tags || "");
      setShowInShowcase(product.showInShowcase ?? true);
      setShowPriceInShowcase((product as any).showPriceInShowcase !== false);
      setCommentsPrivateByDefault((product as any).settings?.commentsPrivateByDefault ?? false);
      setIsFree((product as any).settings?.isFree === true);
      setFreeTrialEnabled((product as any).settings?.freeTrialEnabled === true);
      setFreeTrialDays(Number((product as any).settings?.freeTrialDays) > 0 ? Number((product as any).settings?.freeTrialDays) : 7);
      const creditsCfg = (product as any).settings?.credits || {};
      setCreditsConfig({
        enabled: !!creditsCfg.enabled,
        tokensPerCredit: Number(creditsCfg.tokensPerCredit) > 0 ? Number(creditsCfg.tokensPerCredit) : 1000,
        applicationCost: Number(creditsCfg.applicationCost) > 0 ? Number(creditsCfg.applicationCost) : 0,
      });
      setShowcaseOfferId((product as any).showcaseOfferId || "");
      setSelectedProjectId((product as any).projectId || "");
      setAppUrl((product as any).appUrl || "");
      // Generate a random secret if one doesn't exist for EXTERNAL_APP
      if ((product as any).type === "EXTERNAL_APP" && !(product as any).appSecret) {
        const secret = 'sk_live_' + Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
        setAppSecret(secret);
      } else {
        setAppSecret((product as any).appSecret || "");
      }
      
      const existingIntegration = (product as any).settings?.appIntegration as AppIntegrationConfig | undefined;
      if (existingIntegration) {
        setAppIntegration({
          enabled: !!existingIntegration.enabled,
          baseUrl: existingIntegration.baseUrl || "",
          apiKey: existingIntegration.apiKey || "",
          provisionPath: existingIntegration.provisionPath || "/api/estruturadigital/provision",
          revokePath: existingIntegration.revokePath || "/api/estruturadigital/revoke",
        });
      }
      if ((product as any).billingType) {
        setBillingType((product as any).billingType === 'subscription' ? 'subscription' : 'one_time');
      }
      // Populate images
      if ((product as any).thumbnail) {
        setThumbnailPreview((product as any).thumbnail);
        setThumbnailPath((product as any).thumbnailPath || null);
      }
      if ((product as any).banner) {
        setBannerPreview((product as any).banner);
        setBannerPath((product as any).bannerPath || null);
      }
      // Populate subscription config
      if ((product as any).subscriptionConfig) {
        setSubscriptionConfig(prev => ({ ...prev, ...(product as any).subscriptionConfig }));
      }
    }
  }, [product]);

  // Populate offers from backend
  useEffect(() => {
    if (offersData && Array.isArray(offersData)) {
      setOffers(offersData.map((o: any, idx: number) => {
        // Normaliza billingType legado (monthly/yearly) -> subscription
        const billingType: 'one_time' | 'subscription' =
          o.billingType === 'subscription' || o.billingType === 'monthly' || o.billingType === 'yearly'
            ? 'subscription'
            : 'one_time';
        return {
          id: idx + 1,
          uniqueId: o.id || `offer_${idx}`,
          name: o.name || "",
          slug: o.slug || "",
          price: o.price || 0,
          originalPrice: o.originalPrice || 0,
          isMain: o.isMain || idx === 0,
          isActive: o.status !== 'inactive',
          installments: o.installments || 12,
          description: o.description || "",
          billingType,
          visibility: {
            checkout: o.visibility?.checkout ?? true,
            memberArea: o.visibility?.memberArea ?? false,
          },
          subscriptionConfig: o.subscriptionConfig,
          orderBumpIds: o.orderBumpIds,
        };
      }));
    }
  }, [offersData]);

  useEffect(() => {
    if (bumpsLoaded) return;
    const raw =
      (checkoutCfg as any)?.checkoutConfig?.orderBumps ||
      (checkoutCfg as any)?.orderBumps;
    if (!Array.isArray(raw)) return;
    setOrderBumps(
      raw.map((b: any) => ({
        id: String(b.id),
        name: b.name || "Order bump",
        price: Number(b.price) || 0,
        enabled: b.enabled !== false,
      })),
    );
    setBumpsLoaded(true);
  }, [checkoutCfg, bumpsLoaded]);

  const persistCheckoutBumps = () => {
    if (!id) return;
    const existing =
      (checkoutCfg as any)?.checkoutConfig ||
      (typeof checkoutCfg === "object" && checkoutCfg ? checkoutCfg : {});
    const { id: _drop, name: _n, description: _d, price: _p, checkoutConfig: _c, ...rest } =
      existing as Record<string, unknown>;
    const base =
      (checkoutCfg as any)?.checkoutConfig && typeof (checkoutCfg as any).checkoutConfig === "object"
        ? (checkoutCfg as any).checkoutConfig
        : rest;
    saveCheckoutConfig.mutate({
      ...base,
      orderBumps: orderBumps.map((b) => ({
        ...((base.orderBumps || []).find((x: any) => String(x.id) === String(b.id)) || {}),
        id: b.id,
        name: b.name,
        price: b.price,
        enabled: b.enabled,
      })),
    });
  };

  // Save handler
  const handleSaveProduct = () => {
    if (!id) return;
    const existingSettings = (product as any)?.settings || {};
    
    // Produto grátis sem oferta: cria a oferta de acesso grátis (preço 0) para gerar o
    // link de checkout. A oferta é a fonte de verdade — o checkout libera acesso na hora.
    if (isFree && offers.length === 0) {
      createOffer.mutate({
        name: "Acesso Grátis",
        price: 0,
        originalPrice: 0,
        installments: 1,
        description: "Acesso gratuito ao produto",
        isMain: true,
        status: 'active',
        billingType: 'one_time',
      } as any);
    }

    // Create default offer if billingType is one_time and no offers exist
    if (!isFree && billingType === 'one_time' && offers.length === 0 && (subscriptionConfig.price > 0 || (product as any).price > 0)) {
      const price = subscriptionConfig.price || (product as any).price;
      createOffer.mutate({
        name: "Oferta Principal",
        price: price,
        originalPrice: price,
        installments: 12,
        description: "Oferta padrão do produto",
        isMain: true,
        status: 'active',
        billingType: 'one_time',
      } as any);
    }

    // Cria a oferta padrão de assinatura (a oferta é a fonte de verdade do preço:
    // o checkout lê o preço da oferta, não do produto).
    if (billingType === 'subscription' && offers.length === 0 && subscriptionConfig.price > 0) {
      createOffer.mutate({
        name: "Assinatura",
        price: subscriptionConfig.price,
        originalPrice: subscriptionConfig.price,
        installments: 1,
        description: "Assinatura do produto",
        isMain: true,
        status: 'active',
        billingType: 'subscription',
        subscriptionConfig: {
          period: subscriptionConfig.period,
          recurringPrice: subscriptionConfig.price,
          trialDays: subscriptionConfig.trialDays || 0,
        },
      } as any);
    }

    updateProduct.mutate({
      id,
      data: {
        name: productName,
        description: productDescription,
        category: productCategory,
        showInShowcase,
        showPriceInShowcase,
        showcaseOfferId: showcaseOfferId || undefined,
        billingType: billingType,
        projectId: selectedProjectId || undefined,
        thumbnail: thumbnailPreview || undefined,
        appUrl: appUrl || undefined,
        appSecret: appSecret || undefined,
        settings: {
          ...existingSettings,
          tags: productTags,
          commentsPrivateByDefault,
          isFree,
          freeTrialEnabled,
          freeTrialDays: freeTrialDays > 0 ? Math.floor(freeTrialDays) : 7,
          credits: {
            enabled: creditsConfig.enabled,
            tokensPerCredit: creditsConfig.tokensPerCredit > 0 ? creditsConfig.tokensPerCredit : 1000,
            applicationCost: creditsConfig.applicationCost > 0 ? creditsConfig.applicationCost : 0,
          },
          ...(product?.type === "app"
            ? {
                appIntegration: appIntegration,
              }
            : {}),
        },
        subscriptionConfig: billingType === 'subscription' ? subscriptionConfig : undefined,
        ...(thumbnailPath && { thumbnailPath }),
        ...(bannerPreview && { banner: bannerPreview }),
        ...(bannerPath && { bannerPath }),
      } as any,
    });
    if (checkoutCfg && (bumpsLoaded || orderBumps.length > 0)) {
      persistCheckoutBumps();
    }
  };

  // Offer Modal State
  const [offerModalOpen, setOfferModalOpen] = useState(false);
  const [editingOffer, setEditingOffer] = useState<Offer | null>(null);


  // Offer mutations (connected to backend)
  const createOffer = useCreateOffer(id || "");
  const updateOfferMutation = useUpdateOffer(id || "");
  const deleteOfferMutation = useDeleteOffer(id || "");

  // Image upload refs and states
  const thumbnailRef = useRef<HTMLInputElement>(null);
  const bannerRef = useRef<HTMLInputElement>(null);
  const [thumbnailPreview, setThumbnailPreview] = useState<string | null>(null);
  const [bannerPreview, setBannerPreview] = useState<string | null>(null);
  const [thumbnailPath, setThumbnailPath] = useState<string | null>(null);
  const [bannerPath, setBannerPath] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);

  const handleImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    context: 'product-cover' | 'general',
    setPreview: (url: string | null) => void,
    setPath: (path: string | null) => void,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Show preview immediately
    setPreview(URL.createObjectURL(file));
    setUploadingImage(true);

    try {
      const { downloadUrl, storagePath } = await uploadsApi.uploadFile(file, context, { productId: id });
      setPreview(downloadUrl);
      setPath(storagePath);
      toast.success("Imagem carregada com sucesso!");
    } catch (err) {
      console.error("Upload error:", err);
      setPreview(null);
      setPath(null);
      toast.error("Erro ao fazer upload da imagem");
    } finally {
      setUploadingImage(false);
    }
  };

  // Subscription State
  const [billingType, setBillingType] = useState<'one_time' | 'subscription'>('one_time');
  const [subscriptionConfig, setSubscriptionConfig] = useState<SubscriptionConfig>({
    period: 'monthly',
    price: 97,
    trialDays: 0,
    allowCancellation: true,
    maxCycles: null,
  });

  const handleAddOffer = () => {
    setEditingOffer(null);
    setOfferModalOpen(true);
  };

  const handleEditOffer = (offer: Offer) => {
    setEditingOffer(offer);
    setOfferModalOpen(true);
  };

  const handleSaveOffer = (data: Partial<Offer>) => {
    if (editingOffer && editingOffer.uniqueId) {
      // Update existing offer via backend
      updateOfferMutation.mutate({
        offerId: editingOffer.uniqueId,
        data: {
          name: data.name,
          price: data.price,
          originalPrice: data.originalPrice,
          installments: data.installments,
          description: data.description,
          slug: data.slug,
          isMain: data.isMain,
          status: data.isActive === false ? 'inactive' : 'active',
          billingType: data.billingType,
          visibility: data.visibility,
          creditsGranted: data.creditsGranted,
          subscriptionConfig: data.subscriptionConfig,
          orderBumpIds: data.orderBumpIds,
        } as any,
      });
    } else {
      // Create new offer via backend
      createOffer.mutate({
        name: data.name || "Nova Oferta",
        price: data.price || 0,
        originalPrice: data.originalPrice || 0,
        installments: data.installments || 12,
        description: data.description || "",
        slug: data.slug,
        isMain: data.isMain || false,
        status: 'active',
        billingType: data.billingType,
        visibility: data.visibility,
        creditsGranted: data.creditsGranted,
        subscriptionConfig: data.subscriptionConfig,
        orderBumpIds: data.orderBumpIds,
      } as any);
    }
    setOfferModalOpen(false);
  };

  const handleDuplicateOffer = (offer: Offer) => {
    createOffer.mutate({
      name: `${offer.name} (cópia)`,
      slug: offer.slug ? `${offer.slug}-copia` : undefined,
      price: offer.price,
      originalPrice: offer.originalPrice,
      installments: offer.installments || 12,
      description: offer.description || "",
      isMain: false,
      status: "active",
      billingType: offer.billingType,
      visibility: offer.visibility,
      creditsGranted: offer.creditsGranted,
      subscriptionConfig: offer.subscriptionConfig,
      orderBumpIds: offer.orderBumpIds,
    } as any);
  };

  const handleDeleteOffer = (offerId: number) => {
    const offer = offers.find(o => o.id === offerId);
    if (offer?.uniqueId) {
      deleteOfferMutation.mutate(offer.uniqueId);
    }
  };

  const handleViewCheckout = () => {
    navigate(`/admin/products/${id}/checkout`);
  };

  const mainOffer = offers.find(o => o.isMain && o.isActive) || offers.find(o => o.isActive) || offers[0];

  // Rótulo do período de uma oferta de assinatura (mensal/trimestral/...).
  const periodLabelOf = (o: Offer) => {
    const p = o.subscriptionConfig?.period;
    return p === 'annual' ? 'Anual'
      : p === 'semiannual' ? 'Semestral'
      : p === 'quarterly' ? 'Trimestral'
      : 'Mensal';
  };

  const formatCurrency = (value: number) =>
    value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  if (loadingProduct) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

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
            <h1 className="font-display text-3xl font-bold">Configurar Produto</h1>
            <p className="text-muted-foreground">{product?.name || "Carregando..."}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" className="gap-2" onClick={handleViewCheckout}>
            <Eye className="h-4 w-4" />
            Ver Checkout
          </Button>
          <Button className="gap-2" onClick={handleSaveProduct} disabled={updateProduct.isPending || uploadingImage}>
            {updateProduct.isPending || uploadingImage ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {uploadingImage ? "Fazendo upload..." : "Salvar"}
          </Button>
        </div>
      </motion.div>

      {/* Quick Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card className="border-border bg-card">
          <CardContent className="flex items-center gap-4 p-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/20">
              <Users className="h-6 w-6 text-primary" />
            </div>
            <div>
              {loadingStats ? (
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              ) : (
                <p className="text-2xl font-bold font-display">{productStats?.totalStudents ?? 0}</p>
              )}
              <p className="text-sm text-muted-foreground">Alunos</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-border bg-card">
          <CardContent className="flex items-center gap-4 p-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-success/20">
              <DollarSign className="h-6 w-6 text-success" />
            </div>
            <div>
              {loadingStats ? (
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              ) : (
                <p className="text-2xl font-bold font-display text-success">
                  {(productStats?.totalRevenue ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                </p>
              )}
              <p className="text-sm text-muted-foreground">Receita Total</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-border bg-card">
          <CardContent className="flex items-center gap-4 p-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-secondary/20">
              <TrendingUp className="h-6 w-6 text-secondary" />
            </div>
            <div>
              {loadingStats ? (
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              ) : (
                <p className="text-2xl font-bold font-display">{productStats?.conversionRate ?? 0}%</p>
              )}
              <p className="text-sm text-muted-foreground">Taxa Conversão</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-border bg-card">
          <CardContent className="flex items-center gap-4 p-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-warning/20">
              <BarChart2 className="h-6 w-6 text-warning" />
            </div>
            <div>
              {loadingStats ? (
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              ) : (
                <p className="text-2xl font-bold font-display">{productStats?.completionRate ?? 0}%</p>
              )}
              <p className="text-sm text-muted-foreground">Conclusão</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="bg-muted/50 p-1">
          <TabsTrigger value="general" className="gap-2">
            <Package className="h-4 w-4" />
            Geral
          </TabsTrigger>
          <TabsTrigger value="offers" className="gap-2">
            <Tag className="h-4 w-4" />
            Ofertas
          </TabsTrigger>
          <TabsTrigger value="checkout" className="gap-2">
            <ShoppingCart className="h-4 w-4" />
            Checkout / Funil
          </TabsTrigger>
          <TabsTrigger value="content" className="gap-2">
            <Layers className="h-4 w-4" />
            Conteúdo
          </TabsTrigger>
        </TabsList>

        {/* General Tab */}
        <TabsContent value="general">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="border-border bg-card">
              <CardHeader>
                <CardTitle className="font-display">Informações do Produto</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-2">
                  <Label>Projeto</Label>
                  <Select value={selectedProjectId} onValueChange={setSelectedProjectId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione um projeto" />
                    </SelectTrigger>
                    <SelectContent>
                      {projects.map((p: any) => (
                        <SelectItem key={p.id} value={p.id}>
                          <div className="flex items-center gap-2">
                            <FolderOpen className="h-4 w-4 text-muted-foreground" />
                            {p.name}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    Projeto ao qual este produto pertence
                  </p>
                </div>
                <div className="grid gap-2">
                  <Label>Nome do Produto</Label>
                  <Input value={productName} onChange={(e) => setProductName(e.target.value)} />
                </div>
                <div className="grid gap-2">
                  <Label>Descrição</Label>
                  <Textarea
                    value={productDescription}
                    onChange={(e) => setProductDescription(e.target.value)}
                    rows={4}
                  />
                </div>
                <div className="grid gap-2">
                  <Label>Categoria</Label>
                  <Select
                    value={
                      productCategory && CATEGORY_OPTIONS.some((option) => option.value === productCategory)
                        ? productCategory
                        : "other"
                    }
                    onValueChange={(value) => {
                      if (value === "other") {
                        const nextCustom = customCategory || "";
                        setProductCategory(nextCustom || "Outro");
                        setCustomCategory(nextCustom);
                      } else {
                        setProductCategory(value);
                        setCustomCategory("");
                      }
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione um nicho" />
                    </SelectTrigger>
                    <SelectContent>
                      {CATEGORY_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                      <SelectItem value="other">Outro (digitar nicho específico)</SelectItem>
                    </SelectContent>
                  </Select>
                  {(!CATEGORY_OPTIONS.some((option) => option.value === productCategory) || customCategory) && (
                    <Input
                      className="mt-2"
                      placeholder="Ex: Fisioterapia, Direito Trabalhista, Tráfego Pago para Restaurantes"
                      value={customCategory}
                      onChange={(e) => {
                        const value = e.target.value;
                        setCustomCategory(value);
                        setProductCategory(value || "Outro");
                      }}
                    />
                  )}
                </div>
                <div className="grid gap-2">
                  <Label>Tags</Label>
                  <Input value={productTags} onChange={(e) => setProductTags(e.target.value)} placeholder="firebase, backend, react" />
                </div>

                {/* External App Configuration */}
                {(product as any)?.type === "EXTERNAL_APP" && (
                  <div className="mt-6 space-y-0 rounded-xl border border-primary/20 bg-primary/5 overflow-hidden">
                    {/* Header */}
                    <div className="flex items-center justify-between px-6 py-4 border-b border-primary/10">
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center">
                          <Zap className="h-4 w-4 text-primary" />
                        </div>
                        <div>
                          <h3 className="font-semibold">Configuração do App (SSO)</h3>
                          <p className="text-xs text-muted-foreground">Integração via token seguro — acesso instantâneo</p>
                        </div>
                      </div>
                      <a
                        href="/docs/external-app"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1.5 text-xs text-primary hover:underline font-medium"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        Ver documentação
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>

                    {/* Fields */}
                    <div className="px-6 py-5 space-y-5">
                      {/* SSO URL */}
                      <div className="grid gap-1.5">
                        <Label className="text-sm font-medium">SSO Endpoint URL</Label>
                        <div className="flex gap-2">
                          <span className="flex items-center px-3 rounded-md border border-input bg-muted text-muted-foreground text-xs font-mono">https://</span>
                          <Input
                            placeholder="seu-app.com/auth/sso"
                            value={appUrl.replace(/^https?:\/\//, '')}
                            onChange={(e) => { setAppUrl(`https://${e.target.value.replace(/^https?:\/\//, '')}`); setSsoTest(null); }}
                            className="flex-1 font-mono text-sm"
                          />
                          {appUrl && (
                            <Button
                              variant="outline"
                              size="icon"
                              title="Copiar URL"
                              onClick={() => {
                                navigator.clipboard.writeText(appUrl);
                                toast.success("URL copiada!");
                              }}
                            >
                              <Copy className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                        <div className="flex items-center gap-3 flex-wrap">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 text-xs gap-1.5"
                            disabled={!appUrl || ssoTest?.testing}
                            onClick={handleTestSso}
                          >
                            {ssoTest?.testing ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Zap className="h-3 w-3" />
                            )}
                            {ssoTest?.testing ? "Testando..." : "Testar conexão"}
                          </Button>

                          {ssoTest && !ssoTest.testing && (
                            ssoTest.reachable ? (
                              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600">
                                <Check className="h-3.5 w-3.5" />
                                Acessível · {ssoTest.statusCode} · {ssoTest.latencyMs}ms
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-destructive">
                                <X className="h-3.5 w-3.5" />
                                {ssoTest.error ?? `Falha · ${ssoTest.statusCode ?? "sem resposta"}`}
                              </span>
                            )
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Endpoint no seu backend que receberá o aluno via GET com <code className="bg-muted px-1 rounded text-[11px]">?token=...</code>
                        </p>
                      </div>

                      {/* Client Secret */}
                      <div className="grid gap-1.5">
                        <div className="flex items-center justify-between">
                          <Label className="text-sm font-medium flex items-center gap-1.5">
                            <Shield className="h-3.5 w-3.5 text-muted-foreground" />
                            Client Secret
                          </Label>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 text-xs text-destructive hover:text-destructive"
                            onClick={() => {
                              if (confirm("ATENÇÃO: Gerar um novo segredo invalidará todos os tokens atuais. Continuar?")) {
                                setAppSecret('sk_live_' + Math.random().toString(36).substring(2) + Math.random().toString(36).substring(2));
                              }
                            }}
                          >
                            <RefreshCw className="h-3 w-3 mr-1" />
                            Gerar novo
                          </Button>
                        </div>
                        <div className="flex gap-2">
                          <Input
                            value={appSecret}
                            readOnly
                            className="font-mono bg-muted text-xs tracking-wide"
                            type="text"
                          />
                          <Button
                            variant="outline"
                            size="icon"
                            title="Copiar secret"
                            onClick={() => {
                              navigator.clipboard.writeText(appSecret);
                              toast.success("Client Secret copiado!");
                            }}
                          >
                            <Copy className="h-4 w-4" />
                          </Button>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Use no seu backend para validar a assinatura do JWT. Nunca exponha no frontend.
                        </p>
                      </div>
                    </div>

                    {/* Quick guide */}
                    <div className="border-t border-primary/10 px-6 py-4 bg-muted/30">
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Como funciona</p>
                      <ol className="space-y-2">
                        {[
                          { icon: <Zap className="h-3.5 w-3.5 text-blue-500" />, text: "Aluno clica em \"Acessar\" → Estrutura Digital verifica a matrícula" },
                          { icon: <Shield className="h-3.5 w-3.5 text-green-500" />, text: "Token JWT (60s) é gerado e assinado com o Client Secret" },
                          { icon: <ExternalLink className="h-3.5 w-3.5 text-purple-500" />, text: "Aluno é redirecionado para o SSO Endpoint com o token" },
                          { icon: <Check className="h-3.5 w-3.5 text-emerald-500" />, text: "Seu app valida o JWT, cria a sessão e autentica o aluno" },
                        ].map(({ icon, text }, i) => (
                          <li key={i} className="flex items-start gap-2.5">
                            <span className="mt-0.5 flex-shrink-0">{icon}</span>
                            <span className="text-xs text-muted-foreground">{text}</span>
                          </li>
                        ))}
                      </ol>
                      <a
                        href="/docs/external-app"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-4 inline-flex items-center gap-1.5 text-xs text-primary hover:underline font-medium"
                      >
                        Ver exemplos de código (Node, PHP, Python, Go)
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>
                )}

                {product?.type === "app" && (
                  <div className="mt-4 space-y-4 rounded-lg border border-border bg-muted/20 p-4">
                    <div className="flex items-center justify-between">
                      <div className="space-y-1">
                        <Label className="font-medium">Integração com App Externo</Label>
                        <p className="text-xs text-muted-foreground">
                          Configure a URL do seu app para liberar e revogar acessos quando o pagamento for confirmado.
                        </p>
                      </div>
                      <Switch
                        checked={appIntegration.enabled}
                        onCheckedChange={(checked) =>
                          setAppIntegration((prev) => ({ ...prev, enabled: checked }))
                        }
                      />
                    </div>
                    {appIntegration.enabled && (
                      <div className="grid gap-3">
                        <div className="grid gap-2">
                          <Label>Base URL do App</Label>
                          <Input
                            placeholder="https://meuapp.com"
                            value={appIntegration.baseUrl}
                            onChange={(e) =>
                              setAppIntegration((prev) => ({ ...prev, baseUrl: e.target.value }))
                            }
                          />
                        </div>
                        <div className="grid gap-2">
                          <Label>Endpoint de Provisionamento</Label>
                          <Input
                            placeholder="/api/estruturadigital/provision"
                            value={appIntegration.provisionPath}
                            onChange={(e) =>
                              setAppIntegration((prev) => ({
                                ...prev,
                                provisionPath: e.target.value,
                              }))
                            }
                          />
                        </div>
                        <div className="grid gap-2">
                          <Label>Endpoint de Revogação (opcional)</Label>
                          <Input
                            placeholder="/api/estruturadigital/revoke"
                            value={appIntegration.revokePath}
                            onChange={(e) =>
                              setAppIntegration((prev) => ({
                                ...prev,
                                revokePath: e.target.value,
                              }))
                            }
                          />
                        </div>
                        <div className="grid gap-2">
                          <Label>Token / API Key</Label>
                          <Input
                            type="password"
                            placeholder="Chave usada para autenticar as chamadas no seu app"
                            value={appIntegration.apiKey}
                            onChange={(e) =>
                              setAppIntegration((prev) => ({ ...prev, apiKey: e.target.value }))
                            }
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}
                <div className="flex items-center justify-between p-4 rounded-lg border border-border bg-muted/30">
                  <div>
                    <Label className="font-medium">Aparecer na Vitrine</Label>
                    <p className="text-xs text-muted-foreground">
                      Exibe o produto na vitrine para alunos que ainda não compraram
                    </p>
                  </div>
                  <Switch checked={showInShowcase} onCheckedChange={setShowInShowcase} />
                </div>

                <div className="flex items-center justify-between p-4 rounded-lg border border-success/30 bg-success/5">
                  <div>
                    <Label className="font-medium flex items-center gap-2">
                      <Gift className="h-4 w-4 text-success" />
                      Produto grátis
                    </Label>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      O aluno recebe acesso na hora pelo checkout, sem pagar. Não exige Mercado Pago
                      nem dados de cartão — apenas nome e e-mail.
                    </p>
                  </div>
                  <Switch checked={isFree} onCheckedChange={setIsFree} />
                </div>


                <div className="flex items-center justify-between p-4 rounded-lg border border-border bg-muted/30">
                  <div>
                    <Label className="font-medium flex items-center gap-2">
                      <MessageSquare className="h-4 w-4 text-muted-foreground" />
                      Comentários privados por padrão
                    </Label>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Novos comentários dos alunos serão visíveis apenas para eles e para o admin
                    </p>
                  </div>
                  <Switch checked={commentsPrivateByDefault} onCheckedChange={setCommentsPrivateByDefault} />
                </div>

                {showInShowcase && (
                  <div className="space-y-3 pl-1">
                    <div className="flex items-center justify-between p-4 rounded-lg border border-border bg-muted/20">
                      <div>
                        <Label className="font-medium">Exibir preço na vitrine</Label>
                        <p className="text-xs text-muted-foreground">
                          Mostra o valor do produto para alunos que ainda não compraram
                        </p>
                      </div>
                      <Switch checked={showPriceInShowcase} onCheckedChange={setShowPriceInShowcase} />
                    </div>

                    <div className="p-4 rounded-lg border border-border bg-muted/20 space-y-2">
                      <Label className="font-medium">Oferta da vitrine</Label>
                      <p className="text-xs text-muted-foreground">
                        Oferta para a qual o aluno será direcionado ao clicar na vitrine
                      </p>
                      <Select
                        value={showcaseOfferId || "_main"}
                        onValueChange={(v) => setShowcaseOfferId(v === "_main" ? "" : v)}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Oferta principal (automático)" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="_main">Oferta principal (automático)</SelectItem>
                          {offers.filter(o => o.isActive).map((o) => (
                            <SelectItem key={o.uniqueId} value={o.uniqueId}>
                              {o.name} — {isFree || o.price === 0 ? "Grátis" : `R$ ${formatCurrency(o.price)}`}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Billing Model Card */}
            <Card className="border-border bg-card">
              <CardHeader>
                <CardTitle className="font-display flex items-center gap-2">
                  <CreditCard className="h-5 w-5 text-primary" />
                  Modelo de Cobrança
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Billing Type Toggle */}
                <div className="grid grid-cols-2 gap-4">
                  <div
                    onClick={() => setBillingType('one_time')}
                    className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${
                      billingType === 'one_time'
                        ? 'border-primary bg-primary/10'
                        : 'border-border hover:border-primary/50'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <DollarSign className={`h-6 w-6 ${billingType === 'one_time' ? 'text-primary' : 'text-muted-foreground'}`} />
                      <div>
                        <p className="font-semibold">Pagamento Único</p>
                        <p className="text-xs text-muted-foreground">Cobrança única no momento da compra</p>
                      </div>
                    </div>
                  </div>
                  <div
                    onClick={() => setBillingType('subscription')}
                    className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${
                      billingType === 'subscription'
                        ? 'border-primary bg-primary/10'
                        : 'border-border hover:border-primary/50'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <RefreshCw className={`h-6 w-6 ${billingType === 'subscription' ? 'text-primary' : 'text-muted-foreground'}`} />
                      <div>
                        <p className="font-semibold">Assinatura Recorrente</p>
                        <p className="text-xs text-muted-foreground">Cobrança automática periódica</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Subscription Settings */}
                {billingType === 'subscription' && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="space-y-4 pt-4 border-t border-border"
                  >
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label>Período de Cobrança</Label>
                        <Select
                          value={subscriptionConfig.period}
                          onValueChange={(value: SubscriptionConfig['period']) =>
                            setSubscriptionConfig({ ...subscriptionConfig, period: value })
                          }
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="monthly">Mensal</SelectItem>
                            <SelectItem value="quarterly">Trimestral (3 meses)</SelectItem>
                            <SelectItem value="semiannual">Semestral (6 meses)</SelectItem>
                            <SelectItem value="annual">Anual (12 meses)</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-2">
                        <Label>Valor da Assinatura</Label>
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-muted-foreground">R$</span>
                          <Input
                            type="number"
                            min="0"
                            step="0.01"
                            value={subscriptionConfig.price}
                            onChange={(e) =>
                              setSubscriptionConfig({
                                ...subscriptionConfig,
                                price: parseFloat(e.target.value) || 0,
                              })
                            }
                            className="text-lg font-bold text-success"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between p-3 rounded-lg border border-border">
                        <div>
                          <Label>Período de Trial Gratuito</Label>
                          <p className="text-xs text-muted-foreground">
                            Dias gratuitos antes da primeira cobrança
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Input
                            type="number"
                            min="0"
                            value={subscriptionConfig.trialDays}
                            onChange={(e) =>
                              setSubscriptionConfig({
                                ...subscriptionConfig,
                                trialDays: parseInt(e.target.value) || 0,
                              })
                            }
                            className="w-20 text-center"
                          />
                          <span className="text-sm text-muted-foreground">dias</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between p-3 rounded-lg border border-border">
                      <div>
                        <Label>Permitir Cancelamento pelo Aluno</Label>
                        <p className="text-xs text-muted-foreground">
                          O aluno pode cancelar a assinatura a qualquer momento
                        </p>
                      </div>
                      <Switch
                        checked={subscriptionConfig.allowCancellation}
                        onCheckedChange={(checked) =>
                          setSubscriptionConfig({ ...subscriptionConfig, allowCancellation: checked })
                        }
                      />
                    </div>

                    <div className="space-y-2">
                      <Label>Ciclos de Cobrança</Label>
                      <Select
                        value={subscriptionConfig.maxCycles?.toString() || "unlimited"}
                        onValueChange={(value) =>
                          setSubscriptionConfig({
                            ...subscriptionConfig,
                            maxCycles: value === "unlimited" ? null : parseInt(value),
                          })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="unlimited">Ilimitado</SelectItem>
                          <SelectItem value="3">3 ciclos</SelectItem>
                          <SelectItem value="6">6 ciclos</SelectItem>
                          <SelectItem value="12">12 ciclos</SelectItem>
                          <SelectItem value="24">24 ciclos</SelectItem>
                        </SelectContent>
                      </Select>
                      <p className="text-xs text-muted-foreground">
                        Número máximo de cobranças antes do cancelamento automático
                      </p>
                    </div>

                    {/* Subscription Summary */}
                    <div className="p-4 rounded-lg bg-primary/10 border border-primary/30">
                      <div className="flex items-center gap-2 mb-2">
                        <RefreshCw className="h-4 w-4 text-primary" />
                        <span className="font-semibold text-primary">Resumo da Assinatura</span>
                      </div>
                      <div className="text-sm space-y-1">
                        <p>
                          <span className="text-muted-foreground">Cobrança:</span>{" "}
                          <span className="font-medium">
                            R$ {subscriptionConfig.price.toFixed(2)} / {
                              subscriptionConfig.period === 'monthly' ? 'mês' :
                              subscriptionConfig.period === 'quarterly' ? 'trimestre' :
                              subscriptionConfig.period === 'semiannual' ? 'semestre' : 'ano'
                            }
                          </span>
                        </p>
                        {subscriptionConfig.trialDays > 0 && (
                          <p>
                            <span className="text-muted-foreground">Trial:</span>{" "}
                            <span className="font-medium">{subscriptionConfig.trialDays} dias grátis</span>
                          </p>
                        )}
                        <p>
                          <span className="text-muted-foreground">Ciclos:</span>{" "}
                          <span className="font-medium">
                            {subscriptionConfig.maxCycles ? `${subscriptionConfig.maxCycles} cobranças` : 'Ilimitado'}
                          </span>
                        </p>
                      </div>
                    </div>
                  </motion.div>
                )}
              </CardContent>
            </Card>

            {/* Créditos / Consumo Card */}
            <Card className="border-border bg-card">
              <CardHeader>
                <CardTitle className="font-display flex items-center gap-2">
                  <Zap className="h-5 w-5 text-primary" />
                  Créditos de Uso
                </CardTitle>
                <CardDescription>
                  Cobre o uso de recursos do produto por créditos. O aluno compra pacotes de crédito
                  (ofertas) e o saldo é consumido conforme o uso. O consumo e o saldo aparecem no painel do aluno.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between p-3 rounded-lg border border-border">
                  <div>
                    <Label>Ativar créditos neste produto</Label>
                    <p className="text-xs text-muted-foreground">
                      Quando ligado, recursos de uso intensivo passam a consumir créditos do aluno.
                    </p>
                  </div>
                  <Switch
                    checked={creditsConfig.enabled}
                    onCheckedChange={(checked) => setCreditsConfig({ ...creditsConfig, enabled: checked })}
                  />
                </div>

                {creditsConfig.enabled && (
                  <div className="space-y-2">
                    <Label>Consumo por uso</Label>
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        min="1"
                        step="1"
                        value={creditsConfig.tokensPerCredit}
                        onChange={(e) =>
                          setCreditsConfig({
                            ...creditsConfig,
                            tokensPerCredit: parseInt(e.target.value) || 1000,
                          })
                        }
                        className="w-40"
                      />
                      <span className="text-sm text-muted-foreground">unidades de processamento = 1 crédito</span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Define quanto cada crédito rende. Quanto maior o número, mais uso o aluno consegue por crédito.
                      O cálculo é feito automaticamente a cada uso (arredondado para cima, mínimo de 1 crédito).
                    </p>
                  </div>
                )}

              </CardContent>
            </Card>


            <Card className="border-border bg-card">
              <CardHeader>
                <CardTitle className="font-display">Imagens</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-2">
                  <Label>Thumbnail (16:9)</Label>
                  <input
                    type="file"
                    ref={thumbnailRef}
                    className="hidden"
                    accept="image/*"
                    onChange={(e) => handleImageUpload(e, 'product-cover', setThumbnailPreview, setThumbnailPath)}
                  />
                  <div 
                    className="aspect-video max-w-[280px] rounded-lg border border-dashed border-border bg-muted flex items-center justify-center cursor-pointer hover:border-primary transition-colors overflow-hidden relative"
                    onClick={() => thumbnailRef.current?.click()}
                  >
                    {thumbnailPreview ? (
                      <>
                        <img src={thumbnailPreview} alt="Thumbnail" className="h-full w-full object-cover" />
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            setThumbnailPreview(null);
                          }}
                          className="absolute top-2 right-2 h-6 w-6 rounded-full bg-destructive text-white flex items-center justify-center"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </>
                    ) : (
                      <div className="text-center">
                        <Image className="h-10 w-10 mx-auto text-muted-foreground mb-2" />
                        <p className="text-sm text-muted-foreground">Clique para fazer upload</p>
                        <p className="text-xs text-muted-foreground">1280x720px recomendado</p>
                      </div>
                    )}
                  </div>
                </div>
                <div className="grid gap-2">
                  <Label>Banner do Produto (Área do Aluno / Checkout)</Label>
                  <input
                    type="file"
                    ref={bannerRef}
                    className="hidden"
                    accept="image/*"
                    onChange={(e) => handleImageUpload(e, 'general', setBannerPreview, setBannerPath)}
                  />
                  <div 
                    className="h-32 rounded-lg border border-dashed border-border bg-muted flex items-center justify-center cursor-pointer hover:border-primary transition-colors overflow-hidden relative"
                    onClick={() => bannerRef.current?.click()}
                  >
                    {bannerPreview ? (
                      <>
                        <img src={bannerPreview} alt="Banner" className="h-full w-full object-cover" />
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            setBannerPreview(null);
                          }}
                          className="absolute top-2 right-2 h-6 w-6 rounded-full bg-destructive text-white flex items-center justify-center"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </>
                    ) : (
                      <div className="text-center">
                        <Upload className="h-6 w-6 mx-auto text-muted-foreground mb-1" />
                        <p className="text-sm text-muted-foreground">Upload Banner</p>
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Offers Tab */}
        <TabsContent value="offers">
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-display font-semibold">Ofertas do Produto</h2>
                <p className="text-muted-foreground">
                  Cada oferta gera um link de checkout. Edite o preço aqui ou duplique para um novo link.
                </p>
              </div>
              <Button className="gap-2" onClick={handleAddOffer}>
                <Plus className="h-4 w-4" />
                Nova Oferta
              </Button>
            </div>

            <div className="grid gap-4">
              {offers.map((offer) => (
                <Card key={offer.id} className="border-border bg-card">
                  <CardContent className="p-6">
                    <div className="flex items-center gap-4">
                      <div className="cursor-grab">
                        <GripVertical className="h-5 w-5 text-muted-foreground" />
                      </div>
                      <div className="flex-1 grid gap-4 md:grid-cols-4 items-center">
                        <div className="md:col-span-2">
                          <div className="flex items-center gap-2 mb-1 flex-wrap">
                            <span className="font-medium">{offer.name}</span>
                            <Badge variant="outline">
                              {offer.billingType === 'subscription'
                                ? `Assinatura · ${periodLabelOf(offer)}`
                                : 'Pagamento único'}
                            </Badge>
                            {offer.isMain && (
                              <Badge variant="default">Principal</Badge>
                            )}
                            {!offer.isActive && (
                              <Badge variant="secondary">Inativa</Badge>
                            )}
                            {offer.visibility?.memberArea && (
                              <Badge variant="secondary">Área de membros</Badge>
                            )}
                            {offer.visibility && offer.visibility.checkout === false && (
                              <Badge variant="secondary">Fora do checkout</Badge>
                            )}
                          </div>
                          <CopyableId id={offer.uniqueId} />
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="flex-1">
                            <Label className="text-xs text-muted-foreground">Preço</Label>
                            <p className="text-lg font-bold text-success">
                              {isFree || offer.price === 0 ? "Grátis" : `R$ ${offer.price}`}
                            </p>
                          </div>
                          {!(isFree || offer.price === 0) && (
                            <div className="flex-1">
                              <Label className="text-xs text-muted-foreground">De</Label>
                              <p className="text-sm line-through text-muted-foreground">R$ {offer.originalPrice}</p>
                            </div>
                          )}
                        </div>
                        <div className="flex items-center justify-end gap-2">
                          <Button variant="outline" size="sm" onClick={() => handleEditOffer(offer)}>
                            <Edit className="h-4 w-4 mr-1" />
                            Editar
                          </Button>
                          <Button variant="outline" size="sm" onClick={() => handleDuplicateOffer(offer)}>
                            <CopyPlus className="h-4 w-4 mr-1" />
                            Duplicar
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="text-destructive"
                            onClick={() => handleDeleteOffer(offer.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </TabsContent>

        {/* Checkout Tab */}
        <TabsContent value="checkout">
          <Card className="border-border bg-card">
            <CardHeader>
              <CardTitle className="font-display flex items-center gap-2">
                <ShoppingCart className="h-5 w-5 text-primary" />
                Checkout
              </CardTitle>
              <CardDescription>
                Configure a página de checkout deste produto em um único lugar.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Use o Checkout Builder para personalizar layout, elementos de conversão,
                formas de pagamento do checkout deste produto.
              </p>
              <Button className="gap-2" onClick={handleViewCheckout}>
                <Eye className="h-4 w-4" />
                Abrir Checkout Builder
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Order Bumps Tab */}

        {/* Content Tab */}
        <TabsContent value="content">
          <ContentManager
            productId={id || ""}
            productName={product?.name || "Produto"}
            appDomain={(productProject as any)?.appDomain || (product as any)?.appDomain}
          />
        </TabsContent>
      </Tabs>

      {/* Offer Modal */}
      <OfferModal
        open={offerModalOpen}
        onOpenChange={setOfferModalOpen}
        offer={editingOffer}
        onSave={handleSaveOffer}
        productBillingType={billingType}
        productPrice={subscriptionConfig.price || (product as any)?.price || 0}
        productSubscriptionConfig={{
          period: subscriptionConfig.period,
          trialDays: subscriptionConfig.trialDays || 0,
        }}
        productId={id || ""}
      />

    </div>
  );
}
