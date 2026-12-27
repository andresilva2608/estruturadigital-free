import { PLATFORM_PALETTES } from "@/lib/platform";
import { uploadsApi } from "@/lib/api/uploads";
import api from "@/lib/api/client";
import { useState, useEffect, useMemo, useRef } from "react";
import { useSaveCheckoutConfig, useCheckoutConfig } from "@/hooks/useCheckout";
import { useProduct, useProducts, useProductOffers } from "@/hooks/useProducts";
import { useProject } from "@/hooks/useProjects";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Save,
  Eye,
  Plus,
  Trash2,
  GripVertical,
  Upload,
  Clock,
  Star,
  Shield,
  MessageSquare,
  Gift,
  CreditCard,
  Copy,
  Check,
  Smartphone,
  Monitor,
  Palette,
  Layers,
  ChevronDown,
  Tag,
  Percent,
  Timer,
  BadgeCheck,
  QrCode,
  Receipt,
  HelpCircle,
  X,
  Image,
  Loader2,
  UserCircle,
  AlertCircle,
  Package,
  Search,
} from "lucide-react";
import { Link, useParams, useNavigate, useSearchParams } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { useOffers } from "@/hooks/useOffers";
import { SortableItem, VerticalSortableList, reorderById } from "@/components/admin/SortableItem";
import { useMercadoPagoConfig, useStripeConfig, useProductPaymentConfig, useSaveProductPaymentConfig } from "@/hooks/usePayments";

interface OrderBump {
  id: string;
  offerId?: string;
  name: string;
  description: string;
  price: number;
  originalPrice: number;
  enabled: boolean;
  image?: string;
}

interface Testimonial {
  id: string;
  name: string;
  role: string;
  content: string;
  avatar?: string;
  rating: number;
}

interface Banner {
  id: string;
  type: "top" | "bottom";
  text: string;
  backgroundColor: string;
  textColor: string;
  enabled: boolean;
}

// Modal to select product and offer for Order Bump
function AddOrderBumpModal({ onAdd }: { onAdd: (bump: any) => void }) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"product" | "offer">("product");
  const [selectedProduct, setSelectedProduct] = useState<any>(null);
  const [searchTerm, setSearchTerm] = useState("");
  
  const { data: productsData } = useProducts();
  const { data: offersData } = useProductOffers(selectedProduct?.id || "");
  
  const products = productsData?.data || [];
  const offers = (offersData as any) || [];

  const filteredProducts = products.filter((p: any) => 
    p.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleProductSelect = (product: any) => {
    setSelectedProduct(product);
    setStep("offer");
  };

  const handleOfferSelect = (offer: any) => {
    onAdd({
      id: crypto.randomUUID(),
      offerId: offer.uniqueId || offer.id,
      productId: selectedProduct.id,
      name: `Leve também: ${selectedProduct.name}`,
      description: selectedProduct.description || offer.description || "Adicione este item especial ao seu pedido por um preço exclusivo.",
      image: selectedProduct.thumbnail || "",
      price: offer.price,
      originalPrice: offer.originalPrice,
      enabled: true,
    });
    setOpen(false);
    setStep("product");
    setSelectedProduct(null);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="w-full gap-2" variant="outline">
          <Plus className="h-4 w-4" />
          Adicionar Order Bump
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {step === "product" ? "Selecionar Produto" : "Selecionar Oferta"}
          </DialogTitle>
          <DialogDescription className="hidden">
            Selecione um produto para adicionar como order bump
          </DialogDescription>
        </DialogHeader>

        {step === "product" ? (
          <div className="space-y-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input 
                placeholder="Buscar produto..." 
                className="pl-9"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div className="max-h-[300px] overflow-y-auto space-y-2">
              {filteredProducts.map((product: any) => (
                <div 
                  key={product.id}
                  className="flex items-center gap-3 p-3 rounded-lg border hover:bg-muted/50 cursor-pointer transition-colors"
                  onClick={() => handleProductSelect(product)}
                >
                  <div className="h-10 w-10 rounded bg-muted flex items-center justify-center overflow-hidden">
                    {product.thumbnail ? (
                      <img src={product.thumbnail} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <Package className="h-5 w-5 text-muted-foreground" />
                    )}
                  </div>
                  <div>
                    <p className="font-medium text-sm">{product.name}</p>
                    <p className="text-xs text-muted-foreground capitalize">{product.type}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <Button variant="ghost" size="sm" onClick={() => setStep("product")} className="gap-1 pl-0 text-muted-foreground">
              <ArrowLeft className="h-4 w-4" /> Voltar
            </Button>
            <div className="max-h-[300px] overflow-y-auto space-y-2">
              {offers.length === 0 ? (
                <p className="text-center text-sm text-muted-foreground py-4">Este produto não possui ofertas ativas.</p>
              ) : (
                offers.map((offer: any) => (
                  <div 
                    key={offer.id}
                    className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 cursor-pointer transition-colors"
                    onClick={() => handleOfferSelect(offer)}
                  >
                    <div>
                      <p className="font-medium text-sm">{offer.name}</p>
                      <p className="text-xs text-muted-foreground">{offer.installments}x</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-sm text-primary">R$ {offer.price.toFixed(2)}</p>
                      {offer.originalPrice > offer.price && (
                        <p className="text-xs text-muted-foreground line-through">R$ {offer.originalPrice.toFixed(2)}</p>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default function CheckoutBuilder() {
  const { id: productId } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { data: offersData, isFetched: offersFetched } = useOffers(productId || "");
  const { data: product } = useProduct(productId || "");
  const { data: project } = useProject((product as any)?.projectId || "");
  const { data: savedConfig, isFetched: checkoutFetched } = useCheckoutConfig(productId || "");
  const [searchParams] = useSearchParams();
  const offers = Array.isArray(offersData) ? offersData : (offersData as any)?.data || [];
  const offerIdFromUrl = searchParams.get("offerId") || "";
  const previewOffer =
    offers.find((o: any) => o.id === offerIdFromUrl || o.uniqueId === offerIdFromUrl) ||
    offers.find((o: any) => o.isMain && o.isActive !== false) ||
    offers.find((o: any) => o.isActive !== false && Number(o.price) > 0) ||
    offers[0] ||
    null;
  const firstOfferId = previewOffer?.id || (offers.length > 0 ? offers[0].id : null);
  const tabFromUrl = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState(
    tabFromUrl === "bumps" || tabFromUrl === "payment" || tabFromUrl === "elements" || tabFromUrl === "design"
      ? tabFromUrl
      : "design",
  );
  useEffect(() => {
    const t = searchParams.get("tab");
    if (t === "bumps" || t === "payment" || t === "elements" || t === "design") {
      setActiveTab(t);
    }
  }, [searchParams]);
  const [viewMode, setViewMode] = useState<"desktop" | "mobile">("desktop");
  const [copied, setCopied] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [scarcityTime, setScarcityTime] = useState(900);
  const [dataLoaded, setDataLoaded] = useState(false);

  // Upload da imagem do produto para checkout
  const productImageRef = useRef<HTMLInputElement>(null);
  const [uploadingProductImage, setUploadingProductImage] = useState(false);

  // Thumbnails dos produtos referenciados pelos bumps (fallback p/ bumps salvos sem imagem,
  // mesmo comportamento do backend no checkout público)
  const { data: allProductsData } = useProducts();
  const bumpProductThumbs = useMemo(() => {
    const map = new Map<string, string>();
    (allProductsData?.data || []).forEach((p: any) => {
      if (p.thumbnail) map.set(p.id, p.thumbnail);
    });
    return map;
  }, [allProductsData]);

  // --- NOVO: estado para testar conexão MP ---
  const [testingConnection, setTestingConnection] = useState(false);
  const { data: mpConfig } = useMercadoPagoConfig();
  const { data: stripeConfig } = useStripeConfig();
  const { data: productPaymentConfig } = useProductPaymentConfig(productId || "");
  const saveProductPaymentConfig = useSaveProductPaymentConfig(productId || "");

  // Countdown effect
  useEffect(() => {
    if (checkoutSettings.showScarcity && scarcityTime > 0) {
      const timer = setInterval(() => {
        setScarcityTime((prev) => prev - 1);
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [scarcityTime]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const [orderBumps, setOrderBumps] = useState<OrderBump[]>([]);

  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);

  const [banners, setBanners] = useState<Banner[]>([]);

  const [checkoutSettings, setCheckoutSettings] = useState({
    productName: "",
    productAuthor: "",
    productDescription: "",
    productImage: "",
    price: 0,
    installments: 12,
    installmentPrice: 0,
    billingType: "one_time" as "one_time" | "subscription",
    period: "monthly" as "monthly" | "quarterly" | "semiannual" | "annual",
    buttonText: "Comprar agora",
    primaryColor: PLATFORM_PALETTES.light.primary,
    scarcityColor: "#DC2626",
    showGuarantee: true,
    guaranteeDays: 7,
    showTestimonials: false,
    showScarcity: false,
    scarcityMinutes: 15,
    showSecurityBadges: true,
    urgencyText: "",
    showCouponField: true,
    enableTwoCards: false,
    autoAdjustBannerMobile: true,
  });

  // Banner upload states
  const bannerDesktopRef = useRef<HTMLInputElement>(null);
  const bannerMobileRef = useRef<HTMLInputElement>(null);
  const [bannerDesktopPreview, setBannerDesktopPreview] = useState<string | null>(null);
  const [bannerMobilePreview, setBannerMobilePreview] = useState<string | null>(null);

  const handleBannerUpload = (e: React.ChangeEvent<HTMLInputElement>, setPreview: (url: string | null) => void) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setPreview(url);
      toast({ title: "Banner carregado!", description: "A imagem foi carregada com sucesso" });
    }
  };

  const [paymentSettings, setPaymentSettings] = useState({
    gateway: "mercadopago",
    enablePix: true,
    enablePixDiscount: false,
    enableCreditCard: true,
    enableBoleto: true,
    enableHotmartAccount: false,
    installments: 12,
    pixDiscount: 10,
    mercadoPagoPublicKey: "",
    mercadoPagoAccessToken: "",
    stripeSecretKey: "",
  });

  // --- NOVO: estado de método selecionado começa vazio para que order bumps só apareçam após seleção ---
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<string>("");

  // --- NOVO: estado dos order bumps selecionados no preview ---
  const [selectedBumps, setSelectedBumps] = useState<string[]>([]);

  // Parcelas selecionadas no preview
  const [previewInstallments, setPreviewInstallments] = useState(12);

  // Carregar dados reais do produto e config salva
  useEffect(() => {
    if (dataLoaded) return;

    const raw = savedConfig as any;
    const cfg = raw?.checkoutConfig && typeof raw.checkoutConfig === "object" ? raw.checkoutConfig : raw || {};

    // Só carregar quando tiver o produto e a config (ou a query já ter voltado vazia).
    if (!product || !checkoutFetched || !offersFetched) return;
    // Autor = nome do projeto; espera o projeto carregar quando o product já tem projectId.
    if ((product as any)?.projectId && !project) return;

    const selected = previewOffer;
    const priceNum = Number(selected?.price);
    const subPrice = Number(selected?.subscriptionConfig?.recurringPrice || (product as any)?.subscriptionConfig?.price);
    const price = Number.isFinite(priceNum) && (priceNum > 0 || selected) ? priceNum : (subPrice || Number((product as any)?.price) || 0);
    const inst = Number(selected?.installments) || cfg?.checkoutSettings?.installments || 12;

    const offerBilling = selected?.billingType || (product as any)?.billingType || "one_time";
    const isSub = ["subscription", "monthly", "yearly"].includes(offerBilling);
    const subPeriod =
      selected?.subscriptionConfig?.period || (product as any)?.subscriptionConfig?.period || "monthly";

    const author =
      (cfg?.checkoutSettings?.productAuthor || "").trim() ||
      (project as any)?.branding?.name ||
      (project as any)?.name ||
      "";

    setCheckoutSettings((prev) => ({
      ...prev,
      productName: cfg?.checkoutSettings?.productName || selected?.name || (product as any)?.name || "",
      productAuthor: author,
      productDescription: cfg?.checkoutSettings?.productDescription || (product as any)?.description || "",
      productImage: cfg?.checkoutSettings?.productImage || (product as any)?.thumbnail || "",
      price,
      installments: inst,
      installmentPrice: price / inst,
      billingType: isSub ? "subscription" : "one_time",
      period: subPeriod,
      buttonText: cfg?.checkoutSettings?.buttonText || prev.buttonText,
      primaryColor: cfg?.checkoutSettings?.primaryColor || prev.primaryColor,
      scarcityColor: cfg?.checkoutSettings?.scarcityColor || prev.scarcityColor,
      showGuarantee: cfg?.checkoutSettings?.showGuarantee ?? prev.showGuarantee,
      guaranteeDays: cfg?.checkoutSettings?.guaranteeDays ?? prev.guaranteeDays,
      showTestimonials: cfg?.checkoutSettings?.showTestimonials ?? prev.showTestimonials,
      showScarcity: cfg?.checkoutSettings?.showScarcity ?? prev.showScarcity,
      scarcityMinutes: cfg?.checkoutSettings?.scarcityMinutes ?? prev.scarcityMinutes,
      showSecurityBadges: cfg?.checkoutSettings?.showSecurityBadges ?? prev.showSecurityBadges,
      urgencyText: cfg?.checkoutSettings?.urgencyText || prev.urgencyText,
      showCouponField: cfg?.checkoutSettings?.showCouponField ?? prev.showCouponField,
      enableTwoCards: cfg?.checkoutSettings?.enableTwoCards ?? prev.enableTwoCards,
      autoAdjustBannerMobile: cfg?.checkoutSettings?.autoAdjustBannerMobile ?? prev.autoAdjustBannerMobile,
    }));

    if (cfg?.paymentSettings) {
      setPaymentSettings((prev) => {
        const next = { ...prev, ...cfg.paymentSettings } as any;
        if (typeof next.enablePixDiscount === "undefined" && typeof next.pixDiscount === "number" && next.pixDiscount > 0) {
          next.enablePixDiscount = true;
        }
        return next;
      });
    }

    // Carregar configurações do MP se já existirem globalmente
    if (mpConfig?.accessTokenSet) {
      setPaymentSettings(prev => ({
        ...prev,
        mercadoPagoPublicKey: mpConfig.publicKey || prev.mercadoPagoPublicKey,
        // Não expomos o accessToken real se ele já estiver salvo mascarado ou oculto, 
        // mas aqui vamos assumir que o usuário pode querer re-inserir.
        // Se o endpoint retornasse, usaríamos aqui.
      }));
    }
    
    if (cfg?.orderBumps && Array.isArray(cfg.orderBumps)) {
      setOrderBumps(cfg.orderBumps);
    }
    if (cfg?.testimonials && Array.isArray(cfg.testimonials)) {
      setTestimonials(cfg.testimonials);
    }
    if (cfg?.banners && Array.isArray(cfg.banners)) {
      setBanners(cfg.banners);
    }
    if (cfg?.checkoutSettings?.scarcityMinutes) {
      setScarcityTime(cfg.checkoutSettings.scarcityMinutes * 60);
    }

    setDataLoaded(true);
  }, [product, savedConfig, checkoutFetched, offersFetched, offers, previewOffer, project, dataLoaded, mpConfig]);

  // Upload de imagem do produto para checkout (quadrada)
  const handleProductImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validar se é quadrada
    const img = new window.Image();
    img.onload = async () => {
      const ratio = img.width / img.height;
      if (ratio < 0.9 || ratio > 1.1) {
        toast({ title: "Imagem inválida", description: "A imagem precisa ser quadrada (proporção 1:1).", variant: "destructive" });
        URL.revokeObjectURL(img.src);
        return;
      }
      URL.revokeObjectURL(img.src);

      setUploadingProductImage(true);
      try {
        const { downloadUrl } = await uploadsApi.uploadFile(file, "checkout-image", { productId });
        setCheckoutSettings((prev) => ({ ...prev, productImage: downloadUrl }));
        toast({ title: "Imagem carregada!", description: "Imagem do produto salva com sucesso." });
      } catch {
        toast({ title: "Erro no upload", description: "Não foi possível enviar a imagem.", variant: "destructive" });
      } finally {
        setUploadingProductImage(false);
      }
    };
    img.src = URL.createObjectURL(file);
  };

  const handleCopyCheckoutUrl = () => {
    if (!firstOfferId) {
      toast({ title: "Nenhuma oferta", description: "Crie uma oferta primeiro em Ofertas para gerar o link de checkout.", variant: "destructive" });
      return;
    }
    const payDomain = (project as any)?.payDomain;
    const base = payDomain ? `https://${payDomain}` : window.location.origin;
    navigator.clipboard.writeText(`${base}/checkout/${firstOfferId}`);
    setCopied(true);
    toast({ title: "URL copiada!", description: "Link do checkout copiado para a área de transferência" });
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePreview = () => {
    setShowPreview(true);
  };

  const saveCheckoutMutation = useSaveCheckoutConfig(productId || "");

  const handleSave = async () => {
    // Strip sensitive credentials before saving to checkoutConfig (they live in paymentConfig, not checkoutConfig)
    const { mercadoPagoAccessToken, stripeSecretKey, ...safePaymentSettings } = paymentSettings;

    saveCheckoutMutation.mutate({
      checkoutSettings,
      paymentSettings: { ...safePaymentSettings, mercadoPagoPublicKey: "" },
      orderBumps: [],
      testimonials,
      banners,
    });

    try {
      if (paymentSettings.gateway !== "stripe" && mercadoPagoAccessToken) {
        await saveProductPaymentConfig.mutateAsync({
          accessToken: mercadoPagoAccessToken,
          publicKey: paymentSettings.mercadoPagoPublicKey,
        });
        // Clear local state so placeholder shows "already saved"
        setPaymentSettings((prev) => ({ ...prev, mercadoPagoAccessToken: "" }));
      }

    } catch {
      toast({
        title: "Aviso",
        description: "Não foi possível salvar todas as credenciais de pagamento.",
        variant: "destructive",
      });
    }
  };

  // --- NOVO: função de testar conexão com Mercado Pago ---
  const handleTestConnection = async () => {
    const hasNewToken = !!paymentSettings.mercadoPagoAccessToken;
    const alreadySavedProduct = productPaymentConfig?.hasOverride;
    const alreadySavedGlobal = mpConfig?.accessTokenSet;
    const alreadySaved = (alreadySavedProduct || alreadySavedGlobal) && !hasNewToken;

    if (!hasNewToken && !alreadySaved) {
      toast({ title: "Atenção", description: "Preencha o Access Token antes de testar.", variant: "destructive" });
      return;
    }
    setTestingConnection(true);
    try {
      // Se há novo token, salva no nível do produto primeiro (isso já valida internamente)
      if (hasNewToken) {
        await saveProductPaymentConfig.mutateAsync({
          accessToken: paymentSettings.mercadoPagoAccessToken,
          publicKey: paymentSettings.mercadoPagoPublicKey,
        });
        setPaymentSettings((prev) => ({ ...prev, mercadoPagoAccessToken: "" }));
      }

      // Valida de verdade chamando a API do Mercado Pago via backend
      const { data } = await api.post("/payments/config/test", {
        ...(hasNewToken ? { accessToken: paymentSettings.mercadoPagoAccessToken } : {}),
      });

      if (data.valid) {
        const accountInfo = data.account?.name
          ? `Conta: ${data.account.name}${data.account.email ? ` (${data.account.email})` : ""}`
          : "Credenciais validadas com sucesso.";
        toast({ title: "✓ Conectado ao Mercado Pago", description: accountInfo });
      } else {
        toast({
          title: "Token inválido",
          description: data.error || "Verifique o Access Token nas credenciais do Mercado Pago.",
          variant: "destructive",
        });
      }
    } catch (err) {
      toast({
        title: "Erro de conexão",
        description: "Não foi possível conectar ao servidor.",
        variant: "destructive",
      });
    } finally {
      setTestingConnection(false);
    }
  };

  const addOrderBumpFromOffer = (offer: any) => {
    // Evitar duplicatas
    if (orderBumps.some((ob) => ob.offerId === offer.id)) {
      toast({ title: "Já adicionado", description: "Esta oferta já está como order bump.", variant: "destructive" });
      return;
    }
    setOrderBumps([
      ...orderBumps,
      {
        id: Date.now().toString(),
        offerId: offer.id,
        name: offer.name || "Order Bump",
        description: offer.description || "",
        price: offer.price || 0,
        originalPrice: offer.originalPrice || offer.price || 0,
        enabled: true,
      },
    ]);
  };

  const removeOrderBump = (id: string) => {
    setOrderBumps(orderBumps.filter((ob) => ob.id !== id));
  };

  const addTestimonial = () => {
    setTestimonials([
      ...testimonials,
      {
        id: Date.now().toString(),
        name: "Nome do Cliente",
        role: "Cargo/Profissão",
        content: "Depoimento do cliente aqui...",
        rating: 5,
      },
    ]);
  };

  const removeTestimonial = (id: string) => {
    setTestimonials(testimonials.filter((t) => t.id !== id));
  };

  // --- NOVO: upload de avatar dos depoimentos ---
  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>, testimonialId: string) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { downloadUrl } = await uploadsApi.uploadFile(file, "avatar");
      setTestimonials(testimonials.map((t) => (t.id === testimonialId ? { ...t, avatar: downloadUrl } : t)));
      toast({ title: "Foto carregada!", description: "Avatar salvo com sucesso." });
    } catch {
      toast({ title: "Erro no upload", description: "Não foi possível enviar a imagem.", variant: "destructive" });
    }
  };

  const addBanner = (type: "top" | "bottom") => {
    setBanners([
      ...banners,
      {
        id: Date.now().toString(),
        type,
        text: "Texto do banner",
        backgroundColor: PLATFORM_PALETTES.light.primary,
        textColor: "#FFFFFF",
        enabled: true,
      },
    ]);
  };

  // Checkout Preview Component (Hotmart Style) - ALWAYS LIGHT THEME
  const CheckoutPreview = () => (
    <div
      className={`bg-white rounded-lg overflow-hidden shadow-xl transition-all ${
        viewMode === "mobile" ? "max-w-[375px] mx-auto" : "w-full"
      }`}
      style={{ colorScheme: "light" }}
    >
      {/* Banner Image */}
      {(bannerDesktopPreview || bannerMobilePreview) && (
        <div className="w-full">
          <img
            src={
              viewMode === "mobile" && bannerMobilePreview && !checkoutSettings.autoAdjustBannerMobile
                ? bannerMobilePreview
                : bannerDesktopPreview || bannerMobilePreview
            }
            alt="Banner"
            className={`w-full object-cover ${viewMode === "mobile" ? "h-32" : "h-48"}`}
          />
        </div>
      )}

      {/* Top Banner */}
      {banners
        .filter((b) => b.enabled && b.type === "top")
        .map((banner) => (
          <div
            key={banner.id}
            style={{ backgroundColor: banner.backgroundColor, color: banner.textColor }}
            className={`text-center py-2 text-sm font-medium ${viewMode === "mobile" ? "px-3 text-xs" : "px-4"}`}
          >
            {banner.text}
          </div>
        ))}

      {/* Scarcity Timer */}
      {checkoutSettings.showScarcity && (
        <div
          className="text-white text-center py-2 px-4"
          style={{ backgroundColor: checkoutSettings.scarcityColor }}
        >
          <div
            className={`flex items-center justify-center gap-2 font-semibold ${
              viewMode === "mobile" ? "text-xs" : "text-sm"
            }`}
          >
            <Timer className="h-4 w-4" />
            Oferta expira em: {formatTime(scarcityTime)}
          </div>
        </div>
      )}

      <div className={viewMode === "mobile" ? "p-4" : "p-6"}>
        {/* Country Selector */}
        <div className="flex justify-end mb-4">
          <button className="text-gray-600 gap-1 text-xs flex items-center hover:bg-gray-100 px-2 py-1 rounded">
            🇧🇷 Alterar país ▼
          </button>
        </div>

        {/* Product Info */}
        <div className={`flex gap-4 mb-6 ${viewMode === "mobile" ? "flex-col items-center text-center" : ""}`}>
          <img
            src={checkoutSettings.productImage}
            alt={checkoutSettings.productName}
            className={`rounded object-cover ${viewMode === "mobile" ? "w-20 h-20" : "w-16 h-16"}`}
          />
          <div>
            <h2 className={`font-bold text-gray-900 ${viewMode === "mobile" ? "text-base" : "text-lg"}`}>
              {checkoutSettings.productName}
            </h2>
            {(checkoutSettings.productAuthor || (project as any)?.branding?.name || (project as any)?.name) ? (
              <p className="text-sm text-gray-600">
                Autor: {checkoutSettings.productAuthor || (project as any)?.branding?.name || (project as any)?.name}
              </p>
            ) : null}
            {checkoutSettings.billingType === "subscription" ? (
              <p className={`font-bold text-green-600 ${viewMode === "mobile" ? "text-lg" : "text-xl"}`}>
                R$ {checkoutSettings.price.toFixed(2).replace(".", ",")}
                {checkoutSettings.period === "annual" ? "/ano"
                  : checkoutSettings.period === "semiannual" ? "/semestre"
                  : checkoutSettings.period === "quarterly" ? "/trimestre"
                  : "/mês"}
              </p>
            ) : (
              <>
                <p className={`font-bold text-green-600 ${viewMode === "mobile" ? "text-lg" : "text-xl"}`}>
                  {checkoutSettings.installments}x de R$ {checkoutSettings.installmentPrice.toFixed(2).replace(".", ",")} *
                </p>
                <p className="text-sm text-gray-500">Ou R$ {checkoutSettings.price.toFixed(2).replace(".", ",")} à vista</p>
              </>
            )}
          </div>
        </div>

        {checkoutSettings.productDescription && (
          <div className="mb-6 text-sm leading-relaxed text-gray-600">
            {checkoutSettings.productDescription.split("\n").map((line, index) => {
              const text = line.trim();
              if (!text) return <span key={index} className="block h-3" aria-hidden="true" />;

              const isBenefit = /^(📖|✨|🏛️|📚|✍️|💬|🤲|🙏|🔔)/u.test(text);
              return (
                <span
                  key={index}
                  className={`block ${isBenefit ? "font-bold text-gray-800" : ""}`}
                >
                  {text}
                </span>
              );
            })}
          </div>
        )}

        {/* Form Fields */}
        <div className="space-y-4 mb-6">
          <div>
            <label className="text-sm text-gray-700 font-medium block mb-1">
              Nome completo
            </label>
            <input
              placeholder="Digite seu nome completo"
              className="w-full px-3 py-2.5 bg-white text-gray-900 border border-gray-300 rounded-md placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent text-sm"
            />
          </div>
          <div>
            <label className="text-sm text-gray-700 font-medium block mb-1">Email</label>
            <input
              placeholder="Digite seu email para receber a compra"
              className="w-full px-3 py-2.5 bg-white text-gray-900 border border-gray-300 rounded-md placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-sm text-gray-700 font-medium block mb-1">Telefone</label>
              <div className="flex gap-2">
                <div className="flex items-center gap-1 px-3 border border-gray-300 rounded-md bg-gray-50 text-gray-700 shrink-0">
                  <span className="text-sm">+55</span>
                </div>
                <input
                  placeholder="(00) 00000-0000"
                  className="flex-1 px-3 py-2.5 bg-white text-gray-900 border border-gray-300 rounded-md placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent text-sm"
                />
              </div>
            </div>
            <div>
              <label className="text-sm text-gray-700 font-medium block mb-1">
                CPF
              </label>
              <input
                placeholder="000.000.000-00"
                className="w-full px-3 py-2.5 bg-white text-gray-900 border border-gray-300 rounded-md placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent text-sm"
              />
            </div>
          </div>
        </div>

        {/* Coupon Field */}
        {checkoutSettings.showCouponField && (
          <div className="mb-6">
            <button className="flex items-center gap-2 text-gray-700 w-full py-3 px-4 border border-gray-300 rounded-lg hover:bg-gray-50 bg-white">
              <Tag className="h-4 w-4" />
              <span className={viewMode === "mobile" ? "text-sm" : ""}>Tem um cupom de desconto?</span>
              <ChevronDown className="h-4 w-4 ml-auto" />
            </button>
          </div>
        )}

        {paymentSettings.gateway === "stripe" ? (
          <div className="mb-6 rounded-lg border bg-gray-50 p-4 text-sm text-gray-700">
            <p className="font-medium">Cartão via Stripe</p>
            <p>Você preencherá os dados do cartão na próxima etapa.</p>
          </div>
        ) : <>
        {/* Payment Methods */}
        <div className={`grid gap-2 mb-6 ${viewMode === "mobile" ? "grid-cols-2" : "grid-cols-3"}`}>
          {paymentSettings.enablePix && (
            <button
              onClick={() => setSelectedPaymentMethod("pix")}
              className={`p-3 border rounded-lg text-center transition-colors ${
                selectedPaymentMethod === "pix"
                  ? "border-green-500 bg-green-50"
                  : "border-gray-200 hover:border-gray-300 bg-white"
              }`}
            >
              <QrCode
                className={`h-5 w-5 mx-auto mb-1 ${selectedPaymentMethod === "pix" ? "text-green-600" : "text-gray-600"}`}
              />
              <span
                className={`text-xs ${selectedPaymentMethod === "pix" ? "text-green-600 font-medium" : "text-gray-600"}`}
              >
                Pix
              </span>
            </button>
          )}
          {paymentSettings.enableCreditCard && (
            <button
              onClick={() => setSelectedPaymentMethod("credit")}
              className={`p-3 border rounded-lg text-center transition-colors ${
                selectedPaymentMethod === "credit"
                  ? "border-green-500 bg-green-50"
                  : "border-gray-200 hover:border-gray-300 bg-white"
              }`}
            >
              <CreditCard
                className={`h-5 w-5 mx-auto mb-1 ${selectedPaymentMethod === "credit" ? "text-green-600" : "text-gray-600"}`}
              />
              <span
                className={`text-xs ${selectedPaymentMethod === "credit" ? "text-green-600 font-medium" : "text-gray-600"}`}
              >
                Cartão de crédito
              </span>
            </button>
          )}
          {paymentSettings.enableBoleto && (
            <button
              onClick={() => setSelectedPaymentMethod("boleto")}
              className={`p-3 border rounded-lg text-center transition-colors ${
                selectedPaymentMethod === "boleto"
                  ? "border-green-500 bg-green-50"
                  : "border-gray-200 hover:border-gray-300 bg-white"
              }`}
            >
              <Receipt
                className={`h-5 w-5 mx-auto mb-1 ${selectedPaymentMethod === "boleto" ? "text-green-600" : "text-gray-600"}`}
              />
              <span
                className={`text-xs ${selectedPaymentMethod === "boleto" ? "text-green-600 font-medium" : "text-gray-600"}`}
              >
                Boleto
              </span>
            </button>
          )}
        </div>

        {/* Credit Card Form */}
        {selectedPaymentMethod === "credit" && (
          <div className="space-y-4 mb-6 p-4 bg-gray-50 rounded-lg">
            {checkoutSettings.enableTwoCards && (
              <div className="flex items-center gap-2 mb-4">
                <Switch id="two-cards" />
                <label htmlFor="two-cards" className="text-sm text-gray-700">
                  Usar dois cartões
                </label>
              </div>
            )}
            <div>
              <label className="text-sm text-gray-700 font-medium block mb-1">Número do cartão</label>
              <input
                placeholder="0000 0000 0000 0000"
                className="w-full px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-md placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent"
              />
            </div>
            <div className={`grid gap-4 ${viewMode === "mobile" ? "grid-cols-1" : "grid-cols-2"}`}>
              <div>
                <label className="text-sm text-gray-700 font-medium block mb-1">Validade</label>
                <input
                  placeholder="MM/AA"
                  className="w-full px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-md placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="text-sm text-gray-700 flex items-center gap-1 font-medium mb-1">
                  CVV <HelpCircle className="h-3 w-3" />
                </label>
                <input
                  placeholder="3 ou 4 dígitos"
                  className="w-full px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-md placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent"
                />
              </div>
            </div>
            <div>
              <label className="text-sm text-gray-700 font-medium block mb-1">Nome do titular</label>
              <input
                placeholder="Digite o nome impresso no cartão"
                className="w-full px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-md placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent"
              />
            </div>
            <div>
              <label className="text-sm text-gray-700 font-medium block mb-1">Selecione o número de parcelas</label>
              <select
                value={previewInstallments.toString()}
                onChange={(e) => setPreviewInstallments(parseInt(e.target.value))}
                className="w-full px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent"
              >
                {Array.from({ length: paymentSettings.installments }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n.toString()}>
                    {n}x de R$ {(checkoutSettings.price / n).toFixed(2).replace(".", ",")} *
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* PIX Info */}
        {selectedPaymentMethod === "pix" && (
          <div className="space-y-4 mb-6 p-4 rounded-lg border border-green-200 bg-green-50">
            {paymentSettings.enablePixDiscount && paymentSettings.pixDiscount > 0 ? (
              <>
                <div className="flex items-center gap-2 text-green-700">
                  <Percent className="h-5 w-5" />
                  <span className="font-medium">
                    {paymentSettings.pixDiscount}% de desconto no PIX!
                  </span>
                </div>
                <p className="text-sm text-green-600">
                  Pague R${" "}
                  {(checkoutSettings.price * (1 - paymentSettings.pixDiscount / 100))
                    .toFixed(2)
                    .replace(".", ",")}{" "}
                  à vista via PIX
                </p>
              </>
            ) : (
              <p className="text-sm text-green-700">
                Pague à vista via PIX com confirmação rápida do pagamento.
              </p>
            )}
          </div>
        )}

        {/* Boleto Info */}
        {selectedPaymentMethod === "boleto" && (
          <div className="space-y-4 mb-6 p-4 bg-gray-50 rounded-lg border border-gray-200">
            <div className="flex items-center gap-2 text-gray-700">
              <Receipt className="h-5 w-5" />
              <span className="font-medium">Pagamento via Boleto Bancário</span>
            </div>
            <p className="text-sm text-gray-600">
              O boleto será gerado após a confirmação. Vencimento em 3 dias úteis.
            </p>
            <p className="text-sm text-gray-500">
              Valor: R$ {checkoutSettings.price.toFixed(2).replace(".", ",")} à vista
            </p>
          </div>
        )}

        </>}

        {/* Order Bumps — no preview aparecem sempre (no checkout real, só após
            selecionar a forma de pagamento) para o admin ver o que configura */}
        {orderBumps
            .filter((ob) => ob.enabled)
            .map((bump) => {
              const bumpInstallmentValue =
                selectedPaymentMethod === "credit" && previewInstallments > 1
                  ? bump.price / previewInstallments
                  : bump.price;

              return (
                <div
                  key={bump.id}
                  className={`mb-4 border-2 border-dashed border-orange-400 rounded-lg bg-orange-50 ${viewMode === "mobile" ? "p-3" : "p-4"}`}
                >
                  <div className="flex items-start gap-3">
                    <Checkbox
                      id={`bump-${bump.id}`}
                      className="mt-1"
                      checked={selectedBumps.includes(bump.id)}
                      onCheckedChange={(checked) => {
                        setSelectedBumps((prev) => (checked ? [...prev, bump.id] : prev.filter((id) => id !== bump.id)));
                      }}
                    />
                    {(bump.image || bumpProductThumbs.get((bump as any).productId)) && (
                      <img
                        src={bump.image || bumpProductThumbs.get((bump as any).productId)}
                        alt={bump.name}
                        className={`shrink-0 rounded-md object-cover border border-gray-200 ${viewMode === "mobile" ? "h-12 w-12" : "h-16 w-16"}`}
                      />
                    )}
                    <div className="flex-1">
                      <label
                        htmlFor={`bump-${bump.id}`}
                        className={`font-medium text-gray-900 cursor-pointer ${viewMode === "mobile" ? "text-sm" : ""}`}
                      >
                        {bump.name}
                      </label>
                      <p className={`text-gray-600 mt-1 ${viewMode === "mobile" ? "text-xs" : "text-sm"}`}>
                        {bump.description}
                      </p>
                      <div className="flex items-center gap-2 mt-2">
                        <span className={`font-bold text-green-600 ${viewMode === "mobile" ? "text-base" : "text-lg"}`}>
                          R$ {bump.price.toFixed(2).replace(".", ",")}
                        </span>
                        <span className={`text-gray-400 line-through ${viewMode === "mobile" ? "text-xs" : "text-sm"}`}>
                          R$ {bump.originalPrice.toFixed(2).replace(".", ",")}
                        </span>
                      </div>
                      {selectedBumps.includes(bump.id) && (
                        <p className="text-green-700 font-semibold text-sm mt-2">
                          {selectedPaymentMethod === "credit" && previewInstallments > 1
                            ? `✅ Leve junto por apenas mais R$ ${bumpInstallmentValue.toFixed(2).replace(".", ",")} na parcela`
                            : `✅ Sim, desejo adicionar por apenas mais R$ ${bump.price.toFixed(2).replace(".", ",")}`}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

        {/* Purchase Details */}
        <div className="border-t border-gray-200 pt-4 mb-6">
          <h3 className="font-medium text-gray-900 mb-2">Detalhes da compra</h3>
          <div
            className={`flex justify-between items-center ${viewMode === "mobile" ? "flex-col gap-1 text-center" : ""}`}
          >
            <span className={`text-gray-700 ${viewMode === "mobile" ? "text-sm" : ""}`}>
              {checkoutSettings.productName}
            </span>
            <span className="font-medium text-gray-900">
              {checkoutSettings.installments}x de R$ {checkoutSettings.installmentPrice.toFixed(2).replace(".", ",")} *
            </span>
          </div>
        </div>

        {/* Buy Button */}
        <button
          className={`w-full font-bold text-white rounded-lg transition-opacity hover:opacity-90 ${viewMode === "mobile" ? "py-4 text-base" : "py-6 text-lg"}`}
          style={{ backgroundColor: checkoutSettings.primaryColor }}
        >
          {checkoutSettings.buttonText}
        </button>

        {/* Security Footer */}
        {checkoutSettings.showSecurityBadges && (
          <div
            className={`text-center mt-4 text-gray-500 flex items-center justify-center gap-2 ${viewMode === "mobile" ? "text-xs" : "text-sm"}`}
          >
            <Shield className="h-4 w-4" />
            Protegido por <span className="font-semibold">estruturadigital</span>
          </div>
        )}

        {/* Guarantee */}
        {checkoutSettings.showGuarantee && (
          <div
            className={`mt-6 bg-green-50 rounded-lg border border-green-200 ${viewMode === "mobile" ? "p-3" : "p-4"}`}
          >
            <div className={`flex items-center gap-3 ${viewMode === "mobile" ? "flex-col text-center" : ""}`}>
              <div
                className={`rounded-full bg-green-100 flex items-center justify-center ${viewMode === "mobile" ? "h-10 w-10" : "h-12 w-12"}`}
              >
                <Shield className={`text-green-600 ${viewMode === "mobile" ? "h-5 w-5" : "h-6 w-6"}`} />
              </div>
              <div>
                <p className={`font-medium text-green-800 ${viewMode === "mobile" ? "text-sm" : ""}`}>
                  Garantia de {checkoutSettings.guaranteeDays} dias
                </p>
                <p className={`text-green-600 ${viewMode === "mobile" ? "text-xs" : "text-sm"}`}>
                  Satisfação garantida ou seu dinheiro de volta
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Testimonials - NOVO: com avatar */}
        {checkoutSettings.showTestimonials && testimonials.length > 0 && (
          <div className="mt-6 space-y-4">
            <h3 className="font-medium text-gray-900">O que nossos alunos dizem</h3>
            {testimonials.map((t) => (
              <div key={t.id} className={`bg-gray-50 rounded-lg ${viewMode === "mobile" ? "p-3" : "p-4"}`}>
                <div className="flex items-center gap-3 mb-2">
                  {/* Avatar */}
                  {t.avatar ? (
                    <img src={t.avatar} alt={t.name} className="w-10 h-10 rounded-full object-cover flex-shrink-0" />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center flex-shrink-0">
                      <UserCircle className="h-6 w-6 text-gray-400" />
                    </div>
                  )}
                  <div>
                    <p className={`font-medium text-gray-900 ${viewMode === "mobile" ? "text-xs" : "text-sm"}`}>
                      {t.name}
                    </p>
                    <p className="text-xs text-gray-500">{t.role}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1 mb-2">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`h-4 w-4 ${i < t.rating ? "fill-yellow-400 text-yellow-400" : "text-gray-300"}`}
                    />
                  ))}
                </div>
                <p className={`text-gray-700 italic ${viewMode === "mobile" ? "text-xs" : "text-sm"}`}>"{t.content}"</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between"
      >
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/admin/products")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="font-display text-2xl font-bold">Checkout Builder</h1>
            <p className="text-muted-foreground">{checkoutSettings.productName}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 bg-muted rounded-lg p-1">
            <Button
              variant={viewMode === "desktop" ? "default" : "ghost"}
              size="sm"
              onClick={() => setViewMode("desktop")}
            >
              <Monitor className="h-4 w-4" />
            </Button>
            <Button
              variant={viewMode === "mobile" ? "default" : "ghost"}
              size="sm"
              onClick={() => setViewMode("mobile")}
            >
              <Smartphone className="h-4 w-4" />
            </Button>
          </div>
          <Button variant="outline" className="gap-2" onClick={handleCopyCheckoutUrl}>
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? "Copiado!" : "Copiar URL"}
          </Button>
          <Button variant="outline" className="gap-2" onClick={handlePreview}>
            <Eye className="h-4 w-4" />
            Prévia
          </Button>
          <Button className="gap-2" onClick={handleSave}>
            <Save className="h-4 w-4" />
            Salvar
          </Button>
        </div>
      </motion.div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Settings Panel */}
        <div className="space-y-6">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
            <TabsList className="grid grid-cols-3 w-full">
              <TabsTrigger value="design" className="gap-2">
                <Palette className="h-4 w-4" />
                Design
              </TabsTrigger>
              <TabsTrigger value="elements" className="gap-2">
                <Layers className="h-4 w-4" />
                Elementos
              </TabsTrigger>
              <TabsTrigger value="payment" className="gap-2">
                <CreditCard className="h-4 w-4" />
                Pagamento
              </TabsTrigger>
            </TabsList>

            {/* Design Tab */}
            <TabsContent value="design" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Produto</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-2">
                    <Label>Nome do Produto</Label>
                    <Input
                      value={checkoutSettings.productName}
                      onChange={(e) => setCheckoutSettings({ ...checkoutSettings, productName: e.target.value })}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label>Autor</Label>
                    <Input
                      value={checkoutSettings.productAuthor}
                      onChange={(e) => setCheckoutSettings({ ...checkoutSettings, productAuthor: e.target.value })}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label>Descrição do Produto</Label>
                    <Textarea
                      value={checkoutSettings.productDescription}
                      onChange={(e) => setCheckoutSettings({ ...checkoutSettings, productDescription: e.target.value })}
                      rows={10}
                      placeholder="Explique o que o produto oferece e quais benefícios o comprador receberá."
                    />
                    <p className="text-xs text-muted-foreground">
                      Esta copy aparece no checkout logo abaixo das informações do produto.
                    </p>
                  </div>
                  <div className="grid gap-2">
                    <Label>Imagem do Produto (quadrada)</Label>
                    <input
                      type="file"
                      ref={productImageRef}
                      className="hidden"
                      accept="image/*"
                      onChange={handleProductImageUpload}
                    />
                    <div
                      className="h-24 w-24 rounded-lg border border-dashed border-border bg-muted flex items-center justify-center cursor-pointer hover:border-primary transition-colors overflow-hidden relative"
                      onClick={() => productImageRef.current?.click()}
                    >
                      {uploadingProductImage ? (
                        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                      ) : checkoutSettings.productImage ? (
                        <>
                          <img src={checkoutSettings.productImage} alt="Produto" className="h-full w-full object-cover" />
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setCheckoutSettings((prev) => ({ ...prev, productImage: "" }));
                            }}
                            className="absolute top-1 right-1 h-5 w-5 rounded-full bg-destructive text-white flex items-center justify-center"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </>
                      ) : (
                        <div className="text-center">
                          <Upload className="h-6 w-6 mx-auto text-muted-foreground mb-1" />
                          <p className="text-xs text-muted-foreground">1:1</p>
                        </div>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">A imagem deve ser quadrada (proporção 1:1). Ex: 500x500px</p>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2">
                      <Label>
                        {checkoutSettings.billingType === "subscription" ? "Valor da assinatura (R$)" : "Preço (R$)"}
                      </Label>
                      <Input
                        type="number"
                        value={checkoutSettings.price}
                        onChange={(e) =>
                          setCheckoutSettings({ ...checkoutSettings, price: parseFloat(e.target.value) })
                        }
                      />
                      <p className="text-[11px] text-muted-foreground">
                        {checkoutSettings.billingType === "subscription"
                          ? `Cobrança recorrente (${
                              checkoutSettings.period === "annual" ? "anual"
                              : checkoutSettings.period === "semiannual" ? "semestral"
                              : checkoutSettings.period === "quarterly" ? "trimestral"
                              : "mensal"
                            }). O valor que vale no checkout é o da oferta principal.`
                          : "O valor que vale no checkout é o preço da oferta principal."}
                      </p>
                    </div>
                    <div className="grid gap-2">
                      <Label>Parcelas</Label>
                      <Select
                        value={checkoutSettings.installments.toString()}
                        onValueChange={(value) =>
                          setCheckoutSettings({
                            ...checkoutSettings,
                            installments: parseInt(value),
                            installmentPrice: checkoutSettings.price / parseInt(value),
                          })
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
                  </div>
                  <div className="grid gap-2">
                    <Label>Cor Principal</Label>
                    <div className="flex gap-2">
                      <input
                        type="color"
                        value={checkoutSettings.primaryColor}
                        onChange={(e) => setCheckoutSettings({ ...checkoutSettings, primaryColor: e.target.value })}
                        className="h-10 w-10 rounded-lg border cursor-pointer"
                      />
                      <Input
                        value={checkoutSettings.primaryColor}
                        onChange={(e) => setCheckoutSettings({ ...checkoutSettings, primaryColor: e.target.value })}
                        className="font-mono"
                      />
                    </div>
                  </div>
                  <div className="grid gap-2">
                    <Label>Texto do Botão</Label>
                    <Input
                      value={checkoutSettings.buttonText}
                      onChange={(e) => setCheckoutSettings({ ...checkoutSettings, buttonText: e.target.value })}
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Banner Images */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Banner de Imagem</CardTitle>
                  <CardDescription>Imagem de topo do checkout</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-2">
                    <Label>Banner Desktop</Label>
                    <input
                      type="file"
                      ref={bannerDesktopRef}
                      className="hidden"
                      accept="image/*"
                      onChange={(e) => handleBannerUpload(e, setBannerDesktopPreview)}
                    />
                    <div
                      className="h-24 rounded-lg border border-dashed border-border bg-muted flex items-center justify-center cursor-pointer hover:border-primary transition-colors overflow-hidden relative"
                      onClick={() => bannerDesktopRef.current?.click()}
                    >
                      {bannerDesktopPreview ? (
                        <>
                          <img src={bannerDesktopPreview} alt="Banner Desktop" className="h-full w-full object-cover" />
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setBannerDesktopPreview(null);
                            }}
                            className="absolute top-1 right-1 h-5 w-5 rounded-full bg-destructive text-white flex items-center justify-center"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </>
                      ) : (
                        <div className="text-center">
                          <Upload className="h-6 w-6 mx-auto text-muted-foreground mb-1" />
                          <p className="text-xs text-muted-foreground">1200x300px recomendado</p>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                    <div>
                      <Label>Ajustar automaticamente para mobile</Label>
                      <p className="text-xs text-muted-foreground">Redimensiona o banner desktop para mobile</p>
                    </div>
                    <Switch
                      checked={checkoutSettings.autoAdjustBannerMobile}
                      onCheckedChange={(checked) =>
                        setCheckoutSettings({ ...checkoutSettings, autoAdjustBannerMobile: checked })
                      }
                    />
                  </div>

                  {!checkoutSettings.autoAdjustBannerMobile && (
                    <div className="grid gap-2">
                      <Label>Banner Mobile</Label>
                      <input
                        type="file"
                        ref={bannerMobileRef}
                        className="hidden"
                        accept="image/*"
                        onChange={(e) => handleBannerUpload(e, setBannerMobilePreview)}
                      />
                      <div
                        className="h-32 max-w-[200px] rounded-lg border border-dashed border-border bg-muted flex items-center justify-center cursor-pointer hover:border-primary transition-colors overflow-hidden relative"
                        onClick={() => bannerMobileRef.current?.click()}
                      >
                        {bannerMobilePreview ? (
                          <>
                            <img src={bannerMobilePreview} alt="Banner Mobile" className="h-full w-full object-cover" />
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setBannerMobilePreview(null);
                              }}
                              className="absolute top-1 right-1 h-5 w-5 rounded-full bg-destructive text-white flex items-center justify-center"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </>
                        ) : (
                          <div className="text-center">
                            <Image className="h-6 w-6 mx-auto text-muted-foreground mb-1" />
                            <p className="text-xs text-muted-foreground">600x400px</p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Banners de Texto */}
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="text-lg">Banners de Texto</CardTitle>
                  <Button size="sm" variant="outline" onClick={() => addBanner("top")}>
                    <Plus className="h-4 w-4 mr-1" />
                    Adicionar
                  </Button>
                </CardHeader>
                <CardContent className="space-y-3">
                  {banners.map((banner) => (
                    <div key={banner.id} className="flex items-center gap-3 p-3 bg-muted rounded-lg">
                      <input
                        type="color"
                        value={banner.backgroundColor}
                        onChange={(e) =>
                          setBanners(
                            banners.map((b) => (b.id === banner.id ? { ...b, backgroundColor: e.target.value } : b)),
                          )
                        }
                        className="h-8 w-8 rounded cursor-pointer"
                      />
                      <Input
                        value={banner.text}
                        onChange={(e) =>
                          setBanners(banners.map((b) => (b.id === banner.id ? { ...b, text: e.target.value } : b)))
                        }
                        className="flex-1"
                      />
                      <Switch
                        checked={banner.enabled}
                        onCheckedChange={(checked) =>
                          setBanners(banners.map((b) => (b.id === banner.id ? { ...b, enabled: checked } : b)))
                        }
                      />
                      <Button
                        size="icon"
                        variant="ghost"
                        className="text-destructive"
                        onClick={() => setBanners(banners.filter((b) => b.id !== banner.id))}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Elements Tab */}
            <TabsContent value="elements" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Elementos de Conversão</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                    <div className="flex items-center gap-3">
                      <Timer className="h-5 w-5 text-primary" />
                      <div>
                        <Label>Contador de Escassez</Label>
                        <p className="text-sm text-muted-foreground">Cronômetro regressivo</p>
                      </div>
                    </div>
                    <Switch
                      checked={checkoutSettings.showScarcity}
                      onCheckedChange={(checked) => setCheckoutSettings({ ...checkoutSettings, showScarcity: checked })}
                    />
                  </div>
                  {checkoutSettings.showScarcity && (
                    <div className="grid gap-4 pl-4 border-l-2 border-primary">
                      <div className="grid gap-2">
                        <Label>Minutos</Label>
                        <Input
                          type="number"
                          value={checkoutSettings.scarcityMinutes}
                          onChange={(e) => {
                            const minutes = parseInt(e.target.value);
                            setCheckoutSettings({
                              ...checkoutSettings,
                              scarcityMinutes: minutes,
                            });
                            setScarcityTime(minutes * 60);
                          }}
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label>Cor do contador</Label>
                        <div className="flex gap-2">
                          <input
                            type="color"
                            value={checkoutSettings.scarcityColor}
                            onChange={(e) =>
                              setCheckoutSettings({
                                ...checkoutSettings,
                                scarcityColor: e.target.value,
                              })
                            }
                            className="h-10 w-10 rounded-lg border cursor-pointer"
                          />
                          <Input
                            value={checkoutSettings.scarcityColor}
                            onChange={(e) =>
                              setCheckoutSettings({
                                ...checkoutSettings,
                                scarcityColor: e.target.value,
                              })
                            }
                            className="font-mono"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                    <div className="flex items-center gap-3">
                      <Shield className="h-5 w-5 text-primary" />
                      <div>
                        <Label>Garantia</Label>
                        <p className="text-sm text-muted-foreground">Selo de garantia</p>
                      </div>
                    </div>
                    <Switch
                      checked={checkoutSettings.showGuarantee}
                      onCheckedChange={(checked) =>
                        setCheckoutSettings({ ...checkoutSettings, showGuarantee: checked })
                      }
                    />
                  </div>
                  {checkoutSettings.showGuarantee && (
                    <div className="grid gap-2 pl-4 border-l-2 border-primary">
                      <Label>Dias de Garantia</Label>
                      <Select
                        value={checkoutSettings.guaranteeDays.toString()}
                        onValueChange={(value) =>
                          setCheckoutSettings({
                            ...checkoutSettings,
                            guaranteeDays: parseInt(value),
                          })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="7">7 dias</SelectItem>
                          <SelectItem value="15">15 dias</SelectItem>
                          <SelectItem value="30">30 dias</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                    <div className="flex items-center gap-3">
                      <BadgeCheck className="h-5 w-5 text-primary" />
                      <div>
                        <Label>Selos de Segurança</Label>
                        <p className="text-sm text-muted-foreground">SSL, Compra Segura, etc</p>
                      </div>
                    </div>
                    <Switch
                      checked={checkoutSettings.showSecurityBadges}
                      onCheckedChange={(checked) =>
                        setCheckoutSettings({ ...checkoutSettings, showSecurityBadges: checked })
                      }
                    />
                  </div>

                  <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                    <div className="flex items-center gap-3">
                      <Tag className="h-5 w-5 text-primary" />
                      <div>
                        <Label>Campo de Cupom</Label>
                        <p className="text-sm text-muted-foreground">Permitir cupons de desconto</p>
                      </div>
                    </div>
                    <Switch
                      checked={checkoutSettings.showCouponField}
                      onCheckedChange={(checked) =>
                        setCheckoutSettings({ ...checkoutSettings, showCouponField: checked })
                      }
                    />
                  </div>

                  <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                    <div className="flex items-center gap-3">
                      <MessageSquare className="h-5 w-5 text-primary" />
                      <div>
                        <Label>Depoimentos</Label>
                        <p className="text-sm text-muted-foreground">Provas sociais</p>
                      </div>
                    </div>
                    <Switch
                      checked={checkoutSettings.showTestimonials}
                      onCheckedChange={(checked) =>
                        setCheckoutSettings({ ...checkoutSettings, showTestimonials: checked })
                      }
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Testimonials */}
              {checkoutSettings.showTestimonials && (
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                      <CardTitle className="text-lg">Depoimentos</CardTitle>
                      <CardDescription>Adicione provas sociais</CardDescription>
                    </div>
                    <Button size="sm" variant="outline" onClick={addTestimonial}>
                      <Plus className="h-4 w-4" />
                    </Button>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {testimonials.map((testimonial) => (
                      <Collapsible key={testimonial.id}>
                        <div className="flex items-center gap-3 p-3 bg-muted rounded-lg">
                          <GripVertical className="h-4 w-4 text-muted-foreground cursor-grab" />
                          {/* NOVO: miniatura do avatar na listagem */}
                          {testimonial.avatar ? (
                            <img
                              src={testimonial.avatar}
                              alt={testimonial.name}
                              className="w-7 h-7 rounded-full object-cover flex-shrink-0"
                            />
                          ) : (
                            <UserCircle className="h-7 w-7 text-muted-foreground flex-shrink-0" />
                          )}
                          <div className="flex-1">
                            <p className="font-medium text-sm">{testimonial.name}</p>
                            <p className="text-xs text-muted-foreground">{testimonial.role}</p>
                          </div>
                          <div className="flex gap-0.5">
                            {Array.from({ length: 5 }).map((_, i) => (
                              <Star
                                key={i}
                                className={`h-3 w-3 ${
                                  i < testimonial.rating ? "fill-warning text-warning" : "text-muted-foreground"
                                }`}
                              />
                            ))}
                          </div>
                          <CollapsibleTrigger asChild>
                            <Button size="icon" variant="ghost">
                              <ChevronDown className="h-4 w-4" />
                            </Button>
                          </CollapsibleTrigger>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="text-destructive"
                            onClick={() => removeTestimonial(testimonial.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                        <CollapsibleContent>
                          <div className="p-3 space-y-3 border-x border-b rounded-b-lg">
                            {/* NOVO: upload de avatar */}
                            <div>
                              <Label className="text-xs">Foto do Cliente</Label>
                              <div className="flex items-center gap-3 mt-1">
                                <div
                                  className="w-12 h-12 rounded-full border-2 border-dashed border-border bg-muted flex items-center justify-center cursor-pointer hover:border-primary transition-colors overflow-hidden relative flex-shrink-0"
                                  onClick={() => document.getElementById(`avatar-input-${testimonial.id}`)?.click()}
                                >
                                  {testimonial.avatar ? (
                                    <img src={testimonial.avatar} alt="Avatar" className="w-full h-full object-cover" />
                                  ) : (
                                    <UserCircle className="h-6 w-6 text-muted-foreground" />
                                  )}
                                </div>
                                <input
                                  id={`avatar-input-${testimonial.id}`}
                                  type="file"
                                  accept="image/*"
                                  className="hidden"
                                  onChange={(e) => handleAvatarUpload(e, testimonial.id)}
                                />
                                <div>
                                  <p className="text-xs text-muted-foreground">Clique no círculo para fazer upload</p>
                                  {testimonial.avatar && (
                                    <button
                                      className="text-xs text-destructive mt-1 hover:underline"
                                      onClick={() =>
                                        setTestimonials(
                                          testimonials.map((t) =>
                                            t.id === testimonial.id ? { ...t, avatar: undefined } : t,
                                          ),
                                        )
                                      }
                                    >
                                      Remover foto
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                              <div>
                                <Label className="text-xs">Nome</Label>
                                <Input
                                  value={testimonial.name}
                                  onChange={(e) =>
                                    setTestimonials(
                                      testimonials.map((t) =>
                                        t.id === testimonial.id ? { ...t, name: e.target.value } : t,
                                      ),
                                    )
                                  }
                                />
                              </div>
                              <div>
                                <Label className="text-xs">Cargo</Label>
                                <Input
                                  value={testimonial.role}
                                  onChange={(e) =>
                                    setTestimonials(
                                      testimonials.map((t) =>
                                        t.id === testimonial.id ? { ...t, role: e.target.value } : t,
                                      ),
                                    )
                                  }
                                />
                              </div>
                            </div>
                            <div>
                              <Label className="text-xs">Depoimento</Label>
                              <Textarea
                                value={testimonial.content}
                                onChange={(e) =>
                                  setTestimonials(
                                    testimonials.map((t) =>
                                      t.id === testimonial.id ? { ...t, content: e.target.value } : t,
                                    ),
                                  )
                                }
                                rows={3}
                              />
                            </div>
                          </div>
                        </CollapsibleContent>
                      </Collapsible>
                    ))}
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            {/* Payment Tab */}
            <TabsContent value="payment" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Gateway de Pagamento</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-2">
                    <Label>Gateway Principal</Label>
                    <Select
                      value={paymentSettings.gateway}
                      onValueChange={(value) => setPaymentSettings({ ...paymentSettings, gateway: value })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="mercadopago">Mercado Pago</SelectItem>
                        <SelectItem value="stripe">Stripe</SelectItem>
                        <SelectItem disabled value="pagarme">Pagar.me</SelectItem>
                        <SelectItem disabled value="efi">Efi Pay</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </CardContent>
              </Card>

              {paymentSettings.gateway === "stripe" ? (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Cartão via Stripe</CardTitle>
                    <CardDescription>Pagamento à vista ou assinatura, conforme a oferta. O formulário da Stripe abre dentro do checkout.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <p className="text-sm">{stripeConfig?.configured
                      ? "Chaves salvas em modo de " + (stripeConfig.sandbox ? "teste." : "produção.")
                      : "Configure as chaves da Stripe para habilitar a cobrança."}</p>
                    <Button variant="outline" asChild><Link to="/admin/integrations">Abrir integrações</Link></Button>
                  </CardContent>
                </Card>
              ) : <>
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-lg">Credenciais Mercado Pago</CardTitle>
                      <CardDescription>
                        {productPaymentConfig?.hasOverride
                          ? "Este produto usa credenciais próprias"
                          : "Usando configuração global (Integrações)"}
                      </CardDescription>
                    </div>
                    {productPaymentConfig?.hasOverride ? (
                      <div className="flex flex-col items-end gap-0.5">
                        <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 gap-1">
                          <Check className="h-3 w-3" />
                          {productPaymentConfig.accountName ? `Próprio: ${productPaymentConfig.accountName}` : "Configuração própria"}
                        </Badge>
                        {productPaymentConfig.lastValidatedAt && (
                          <span className="text-xs text-muted-foreground">
                            Validado em {new Date(productPaymentConfig.lastValidatedAt).toLocaleDateString("pt-BR")}
                          </span>
                        )}
                      </div>
                    ) : mpConfig?.accessTokenSet ? (
                      <div className="flex flex-col items-end gap-0.5">
                        <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200 gap-1">
                          <Check className="h-3 w-3" />
                          {mpConfig.accountName ? `Global: ${mpConfig.accountName}` : "Config. global ativa"}
                        </Badge>
                        {mpConfig.lastValidatedAt && (
                          <span className="text-xs text-muted-foreground">
                            Validado em {new Date(mpConfig.lastValidatedAt).toLocaleDateString("pt-BR")}
                          </span>
                        )}
                      </div>
                    ) : (
                      <Badge variant="outline" className="bg-yellow-50 text-yellow-700 border-yellow-200 gap-1">
                        <AlertCircle className="h-3 w-3" />
                        Não conectado
                      </Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-2">
                    <Label>Public Key</Label>
                    <Input
                      value={paymentSettings.mercadoPagoPublicKey}
                      onChange={(e) => setPaymentSettings({ ...paymentSettings, mercadoPagoPublicKey: e.target.value })}
                      placeholder={mpConfig?.publicKey || "Informe a chave pública do Mercado Pago"}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label>Access Token</Label>
                    <Input
                      type="password"
                      value={paymentSettings.mercadoPagoAccessToken}
                      onChange={(e) =>
                        setPaymentSettings({ ...paymentSettings, mercadoPagoAccessToken: e.target.value })
                      }
                      placeholder="••••••••••••••••"
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      className="flex-1 gap-2"
                      onClick={handleTestConnection}
                      disabled={testingConnection}
                    >
                      {testingConnection ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Testando...
                        </>
                      ) : (
                        "Testar Conexão"
                      )}
                    </Button>
                    {productPaymentConfig?.hasOverride && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-muted-foreground hover:text-destructive"
                        onClick={() => saveProductPaymentConfig.mutate({ clear: true })}
                        title="Remover configuração própria e voltar a usar a global"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Métodos de Pagamento</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                    <div className="flex items-center gap-3">
                      <QrCode className="h-5 w-5 text-green-600" />
                      <div>
                        <Label>PIX</Label>
                        <p className="text-sm text-muted-foreground">Pagamento instantâneo</p>
                      </div>
                    </div>
                    <Switch
                      checked={paymentSettings.enablePix}
                      onCheckedChange={(checked) => setPaymentSettings({ ...paymentSettings, enablePix: checked })}
                    />
                  </div>
                  {paymentSettings.enablePix && (
                    <div className="pl-4 border-l-2 border-primary space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <Label className="text-xs">Desconto no PIX</Label>
                          <p className="text-xs text-muted-foreground">
                            Ative para aplicar desconto exclusivo para pagamentos via PIX.
                          </p>
                        </div>
                        <Switch
                          checked={Boolean(paymentSettings.enablePixDiscount)}
                          onCheckedChange={(checked) =>
                            setPaymentSettings({
                              ...paymentSettings,
                              enablePixDiscount: checked,
                            } as any)
                          }
                        />
                      </div>
                      {paymentSettings.enablePixDiscount && (
                        <div className="grid gap-1">
                          <Label className="text-xs">Desconto PIX (%)</Label>
                          <Input
                            type="number"
                            value={paymentSettings.pixDiscount}
                            onChange={(e) =>
                              setPaymentSettings({
                                ...paymentSettings,
                                pixDiscount: parseInt(e.target.value),
                              })
                            }
                            className="w-24"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                    <div className="flex items-center gap-3">
                      <CreditCard className="h-5 w-5 text-primary" />
                      <div>
                        <Label>Cartão de Crédito</Label>
                        <p className="text-sm text-muted-foreground">Parcelamento disponível</p>
                      </div>
                    </div>
                    <Switch
                      checked={paymentSettings.enableCreditCard}
                      onCheckedChange={(checked) =>
                        setPaymentSettings({ ...paymentSettings, enableCreditCard: checked })
                      }
                    />
                  </div>
                  {paymentSettings.enableCreditCard && (
                    <div className="pl-4 border-l-2 border-primary">
                      <Label className="text-xs">Máximo de Parcelas</Label>
                      <Select
                        value={paymentSettings.installments.toString()}
                        onValueChange={(value) =>
                          setPaymentSettings({
                            ...paymentSettings,
                            installments: parseInt(value),
                          })
                        }
                      >
                        <SelectTrigger className="w-32">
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
                  )}

                  <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                    <div className="flex items-center gap-3">
                      <Receipt className="h-5 w-5 text-muted-foreground" />
                      <div>
                        <Label>Boleto</Label>
                        <p className="text-sm text-muted-foreground">Vencimento em 3 dias</p>
                      </div>
                    </div>
                    <Switch
                      checked={paymentSettings.enableBoleto}
                      onCheckedChange={(checked) => setPaymentSettings({ ...paymentSettings, enableBoleto: checked })}
                    />
                  </div>

                </CardContent>
              </Card>
              </>}
            </TabsContent>
          </Tabs>
        </div>

        {/* Preview Panel */}
        <div className="lg:sticky lg:top-6">
          <Card className="overflow-hidden">
            <CardHeader className="bg-muted/50">
              <CardTitle className="text-lg flex items-center gap-2">
                <Eye className="h-5 w-5" />
                Preview do Checkout
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 bg-gray-100 min-h-[600px] overflow-auto">
              <CheckoutPreview />
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Full Screen Preview Modal */}
      <Dialog open={showPreview} onOpenChange={setShowPreview}>
        <DialogContent className="max-w-4xl h-[90vh] overflow-auto">
          <DialogHeader>
            <DialogTitle>Preview do Checkout - {viewMode === "mobile" ? "Mobile" : "Desktop"}</DialogTitle>
            <DialogDescription>Visualize como seu checkout aparecerá para os clientes</DialogDescription>
          </DialogHeader>
          <div className="flex justify-center p-4">
            <CheckoutPreview />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
