import { createCheckoutLead } from '@/lib/checkout-lead';
import { allowsCheckoutMetaMatch, checkoutMetaMatch, createBrowserReceiptProof, observePurchasePixel,
  sendCheckoutPixelObservation, type CheckoutMetaMatch, type CheckoutPixelObservation } from '@/lib/checkout-meta-match';
import { generateEventId, getMetaFbc, getMetaFbp } from '@/lib/utils/meta-tracking';
import { contrastForegroundHSL } from "@/lib/tenant-theme";
import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useParams, useNavigate, useSearchParams, useLocation } from "react-router-dom";
import { useCheckoutData, useProcessPayment, useClaimFree, useOrderStatus } from "@/hooks/usePayments";
import { StripePayment } from "./StripePayment";
import { paymentsApi, type StripeSession } from "@/lib/api/payments";
import { useAuth } from "@/contexts/AuthContext";
import trackingApi from "@/lib/api/tracking";
import {
  CreditCard,
  QrCode,
  Shield,
  Lock,
  Star,
  Timer,
  ChevronDown,
  Copy,
  Check,
  Loader2,
  AlertCircle,
  MessageCircle,
  Mail,
  Bot,
  Send,
  X,
  MessageSquare,
  Gift,
  ArrowLeft,
} from "lucide-react";
import { leadsApi } from "@/lib/api/leads";

// ============================================================
// Types
// ============================================================

interface OrderBump {
  id: string;
  name: string;
  description: string;
  price: number;
  originalPrice: number;
  enabled: boolean;
  image?: string;
  // Oferta recorrente como bump = acesso pré-pago por N meses (sem cobrança automática)
  accessMonths?: number;
}

function accessPeriodLabel(months: number): string {
  switch (months) {
    case 1: return "Acesso mensal (1 mês)";
    case 3: return "Acesso trimestral (3 meses)";
    case 6: return "Acesso semestral (6 meses)";
    case 12: return "Acesso anual (12 meses)";
    default: return `Acesso por ${months} meses`;
  }
}

interface Testimonial {
  id: string;
  name: string;
  role: string;
  content: string;
  avatar?: string;
  rating: number;
}

interface CheckoutConfig {
  productName?: string;
  productAuthor?: string;
  productDescription?: string;
  productImage?: string;
  price?: number;
  installments?: number;
  installmentPrice?: number;
  buttonText?: string;
  primaryColor?: string;
  showGuarantee?: boolean;
  guaranteeDays?: number;
  showTestimonials?: boolean;
  showScarcity?: boolean;
  scarcityMinutes?: number;
  showSecurityBadges?: boolean;
  urgencyText?: string;
  showCouponField?: boolean;
  enableTwoCards?: boolean;
  paymentSettings?: {
    enablePix?: boolean;
    enablePixDiscount?: boolean;
    enableCreditCard?: boolean;
    enableBoleto?: boolean;
    pixDiscount?: number;
    installments?: number;
  };
  orderBumps?: OrderBump[];
  testimonials?: Testimonial[];
  banners?: Array<{
    id: string;
    type: "top" | "bottom";
    text: string;
    backgroundColor: string;
    textColor: string;
    enabled: boolean;
  }>;
}

// ============================================================
// Helpers
// ============================================================

function formatCurrency(value: number): string {
  return value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function maskCPF(value: string): string {
  return value
    .replace(/\D/g, "")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d{1,2})/, "$1-$2")
    .replace(/(-\d{2})\d+?$/, "$1");
}

function maskPhone(value: string): string {
  return value
    .replace(/\D/g, "")
    .replace(/(\d{2})(\d)/, "($1) $2")
    .replace(/(\d{5})(\d)/, "$1-$2")
    .replace(/(-\d{4})\d+?$/, "$1");
}

const registeredCheckoutPixels = new Set<string>();
let matchedCheckoutDocument = false;

function fireBrowserEvents(eventName: string, data: Record<string, unknown>, eventId: string, pixelId?: string) {
  try {
    if (window.fbq && pixelId) {
      window.fbq("trackSingle", pixelId, eventName, data, { eventID: eventId });
    }
    // Google Ads
    if (window.gtag) {
      const googleEventMap: Record<string, string> = {
        ViewContent: "view_item",
        InitiateCheckout: "begin_checkout",
        AddPaymentInfo: "add_payment_info",
        Purchase: "purchase",
      };
      window.gtag("event", googleEventMap[eventName] || eventName, { ...data, event_id: eventId });
    }
    // TikTok
    if ((window as any).ttq) {
      const tiktokEventMap: Record<string, string> = {
        ViewContent: "ViewContent",
        InitiateCheckout: "InitiateCheckout",
        Purchase: "CompletePayment",
      };
      const ttEvent = tiktokEventMap[eventName] || eventName;
      (window as any).ttq.track(ttEvent, { ...data, event_id: eventId });
    }
    // Kwai
    if ((window as any).kwaiq) {
      (window as any).kwaiq.track(eventName, { ...data, event_id: eventId });
    }
  } catch (e) {
    console.warn("Pixel event error:", e);
  }
}

function loadPixelScripts(settings: { fbPixelId?: string; enableLdu?: boolean; gaId?: string; tiktokPixelId?: string; kwaiPixelId?: string }) {
  if (!settings) return;

  // Facebook Pixel
  const pixelId = settings.fbPixelId;
  if (pixelId && !window.fbq) {
    const script = document.createElement("script");
    script.textContent = `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');`;
    document.head.appendChild(script);
  }
  if (pixelId && window.fbq && !registeredCheckoutPixels.has(pixelId)) {
    if (settings.enableLdu) window.fbq("dataProcessingOptions", ["LDU"], 0, 0);
    window.fbq("init", pixelId);
    registeredCheckoutPixels.add(pixelId);
  }

  // Google Analytics/Ads
  if (settings.gaId && !window.gtag) {
    const gtagScript = document.createElement("script");
    gtagScript.async = true;
    gtagScript.src = `https://www.googletagmanager.com/gtag/js?id=${settings.gaId}`;
    document.head.appendChild(gtagScript);

    const inlineScript = document.createElement("script");
    inlineScript.textContent = `window.dataLayer=window.dataLayer||[];window.gtag=function(){window.dataLayer.push(arguments);};window.gtag('js',new Date());window.gtag('config','${settings.gaId}');`;
    document.head.appendChild(inlineScript);
  }

  // TikTok Pixel
  if (settings.tiktokPixelId && !window.ttq) {
    const script = document.createElement("script");
    script.innerHTML = `!function(w,d,t){w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie"];ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e};ttq.load=function(e,n){var i="https://analytics.tiktok.com/i18n/pixel/events.js";ttq._i=ttq._i||{};ttq._i[e]=[];ttq._i[e]._u=i;ttq._t=ttq._t||{};ttq._t[e]=+new Date;ttq._o=ttq._o||{};ttq._o[e]=n||{};var o=document.createElement("script");o.type="text/javascript";o.async=!0;o.src=i+"?sdkid="+e+"&lib="+t;var a=document.getElementsByTagName("script")[0];a.parentNode.insertBefore(o,a)};ttq.load('${settings.tiktokPixelId}');ttq.page();}(window,document,'ttq');`;
    document.head.appendChild(script);
  }

  // Kwai Pixel
  if (settings.kwaiPixelId && !window.kwaiq) {
    const script = document.createElement("script");
    script.innerHTML = `!function(e,t){var n=e.kwaiq=e.kwaiq||[];n.methods=["page","track","identify","pixel"],n.factory=function(e){return function(){var t=Array.prototype.slice.call(arguments);return t.unshift(e),n.push(t),n}};for(var i=0;i<n.methods.length;i++){var o=n.methods[i];n[o]=n.factory(o)}n.load=function(e,n){var i="https://s1.kwai.net/kwaiq.js";var o=t.createElement("script");o.async=!0,o.src=i,o.setAttribute("data-kwaiq-id",e);var a=t.getElementsByTagName("script")[0];a.parentNode.insertBefore(o,a)}}(window,document);kwaiq.load('${settings.kwaiPixelId}');kwaiq.page();`;
    document.head.appendChild(script);
  }
}

// ============================================================
// Component
// ============================================================

export default function Checkout() {
  const { offerId } = useParams<{ offerId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const [renewalToken] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('renewal') || undefined);
  const [prefilled, setPrefilled] = useState(false);
  const editedCustomerFields = useRef(new Set<string>());

  useEffect(() => {
    if (renewalToken) {
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
    }
  }, [renewalToken]);

  // Só mostra "voltar" quando o checkout foi aberto de dentro do app (há histórico
  // SPA). No PWA standalone não existe a seta do navegador, então sem isso o aluno
  // fica preso. Em acesso direto (anúncio/link externo) location.key === "default".
  const canGoBack = location.key !== "default";

  const storedTouch = useMemo(() => {
    try {
      const keys = Object.keys(localStorage).filter((k) => k.startsWith("estruturadigital_tracking_"));
      for (const k of keys) {
        const s = JSON.parse(localStorage.getItem(k) || "null");
        if (s?.last_touch || s?.first_touch) return s;
      }
    } catch { /* ignore */ }
    return null;
  }, []);

  const utm = useMemo(() => {
    const lt = storedTouch?.last_touch || {};
    return {
      source: searchParams.get("utm_source") || lt.utm_source || undefined,
      medium: searchParams.get("utm_medium") || lt.utm_medium || undefined,
      campaign: searchParams.get("utm_campaign") || lt.utm_campaign || undefined,
      term: searchParams.get("utm_term") || lt.utm_term || undefined,
      content: searchParams.get("utm_content") || lt.utm_content || undefined,
    };
  }, [searchParams, storedTouch]);

  // Estrutura Digital Ads tracking params
  const skyAdsTracking = useMemo(() => {
    const skyClickId = searchParams.get("sky_click_id") || undefined;
    const fbclid = searchParams.get("fbclid") || undefined;
    const trackingCompany = searchParams.get("estruturadigital_free_company") || undefined;
    const trackingProject = searchParams.get("estruturadigital_free_project") || undefined;
    const trackingProduct = searchParams.get("estruturadigital_free_product") || undefined;
    const trackingOffer = searchParams.get("estruturadigital_free_offer") || undefined;
    const trackingFunnel = searchParams.get("estruturadigital_free_funnel") || undefined;

    // First touch from URL params (ft_* prefix set by Estrutura Digital Ads.redirectToCheckout)
    const ftCampaign = searchParams.get("ft_campaign") || undefined;
    const ftSource = searchParams.get("ft_source") || undefined;
    const ftTerm = searchParams.get("ft_term") || undefined;
    const ftContent = searchParams.get("ft_content") || undefined;

    const now = new Date().toISOString();

    const lastTouch = (utm.source || utm.campaign) ? {
      utm_source: utm.source || "",
      utm_medium: utm.medium || "",
      utm_campaign: utm.campaign || "",
      utm_term: utm.term || "",
      utm_content: utm.content || "",
      fbclid: fbclid || "",
      timestamp: now,
    } : null;

    const firstTouch = ftCampaign ? {
      utm_source: ftSource || utm.source || "",
      utm_medium: utm.medium || "",
      utm_campaign: ftCampaign,
      utm_term: ftTerm || "",
      utm_content: ftContent || "",
      fbclid: fbclid || "",
      timestamp: now,
    } : lastTouch;

    return {
      sky_click_id: skyClickId,
      fbclid,
      estruturadigital_free_company: trackingCompany,
      estruturadigital_free_project: trackingProject,
      estruturadigital_free_product: trackingProduct,
      estruturadigital_free_offer: trackingOffer,
      estruturadigital_free_funnel: trackingFunnel,
      first_touch: firstTouch,
      last_touch: lastTouch,
    };
  }, [searchParams, utm]);

  // Form state
  const [personType, setPersonType] = useState<"pf" | "pj">("pf");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [cpf, setCpf] = useState("");
  const [phone, setPhone] = useState("");

  // Payment state
  const [selectedMethod, setPaymentMethod] = useState<"credit_card" | "pix" | "boleto" | null>(null);
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvv, setCardCvv] = useState("");
  const [cardHolder, setCardHolder] = useState("");
  const [installments, setInstallments] = useState(1);

  // Order bumps
  const [selectedBumps, setSelectedBumps] = useState<string[]>([]);

  // UI state
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pixData, setPixData] = useState<{ qrCode: string; qrCodeBase64: string; expirationDate: string; ticketUrl?: string } | null>(null);
  const [boletoData, setBoletoData] = useState<{ url: string; barcode: string } | null>(null);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [copiedPix, setCopiedPix] = useState(false);
  const [scarcityTime, setScarcityTime] = useState(0);
  const [showCoupon, setShowCoupon] = useState(false);
  const mpRef = useRef<any>(null);
  const initiateCheckoutFired = useRef(false);
  const viewedOffer = useRef<string>();
  const measuredPaymentMethods = useRef(new Set<string>());
  const metaBuyer = useRef<{ orderId: string; pixelId?: string; fields?: CheckoutMetaMatch; proof?: string }>();
  const observedPurchase = useRef<string>();
  const checkoutLead = useRef<ReturnType<typeof createCheckoutLead>>();

  // API
  const { data: checkoutData, isLoading, error: loadError } = useCheckoutData(offerId || "");
  const stripe = checkoutData?.payment?.gateway === "stripe";
  const paymentMethod = stripe ? "credit_card" : selectedMethod;
  const eligibleCheckoutOrigin = checkoutData?.project.checkoutOrigins?.includes(window.location.origin) === true;
  const processPayment = useProcessPayment();
  const claimFree = useClaimFree();

  useEffect(() => {
    if (!checkoutData || !offerId) return;
    const sameStudent = user?.role === 'student' && user.companyId === checkoutData.company.id
      && user.projectId === checkoutData.project.id;
    if (!renewalToken && !sameStudent) return;
    let cancelled = false;
    paymentsApi.getCheckoutPrefill(offerId, renewalToken).then((customer) => {
      if (cancelled) return;
      // A slow response must never overwrite what the buyer has already typed or cleared.
      if (!editedCustomerFields.current.has('name')) setName(customer.name);
      if (!editedCustomerFields.current.has('email')) setEmail(customer.email);
      const localPhone = customer.phone.replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '');
      if (!editedCustomerFields.current.has('phone')) setPhone(maskPhone(localPhone));
      if (!editedCustomerFields.current.has('cpf')) setCpf(maskCPF(customer.cpf));
      setPrefilled(true);
    }).catch(() => { /* Checkout remains usable manually if the link expired. */ });
    return () => { cancelled = true; };
  }, [checkoutData, offerId, renewalToken, user?.id, user?.companyId, user?.projectId, user?.role]);

  // Auto-save Lead
  const saveLead = useCallback(async (step: string) => {
    if (!checkoutData?.product?.id || !offerId || checkoutData.offer.id !== offerId) return;
    const usableEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
    const usablePhone = /^\d{10,11}$/.test(phone.replace(/\D/g, ''));
    if (!usableEmail && !usablePhone) return;

    const { company, project, product } = checkoutData;
    const scope = [company.id, project.id, offerId].join('/');
    if (checkoutLead.current?.scope !== scope) {
      checkoutLead.current = createCheckoutLead(scope, () => generateEventId('Lead'));
    }

    const settings = project.settings;
    const pixelId = typeof settings?.fbPixelId === 'string' ? settings.fbPixelId : undefined;
    const enabled = (settings?.trackingEvents as Record<string, boolean> | undefined)?.Lead !== false;
    const optedIn = (settings?.checkout as { browserMetaMatching?: boolean } | undefined)?.browserMetaMatching === true;
    const privacyAllows = allowsCheckoutMetaMatch(settings?.enableLdu === true);
    const metaDispatch = eligibleCheckoutOrigin && Boolean(pixelId) && enabled;
    void checkoutLead.current.report(async eventId => {
      const checkoutMatch = metaDispatch && optedIn && privacyAllows
        ? await checkoutMetaMatch({ email, name, phone }, { allowWithoutEmail: true }) : undefined;
      return trackingApi.trackStep("lead", {
        checkoutMatch,
        productId: product.id, projectId: project.id, offerId, utm,
        data: { step, eventId, sky_click_id: skyAdsTracking.sky_click_id, fbclid: skyAdsTracking.fbclid,
          metaDispatch, suppressMetaMatching: !privacyAllows },
      });
    }, metaDispatch && pixelId ? eventId => {
      if (!window.fbq) return false;
      window.fbq('trackSingle', pixelId, 'Lead', {}, { eventID: eventId });
      return true;
    } : undefined).catch(() => {});

    if (!usableEmail) return;
    try {
      const attr = skyAdsTracking.last_touch || storedTouch?.last_touch;
      const productId = checkoutData.product.id;
      const prevKey = `leadPrevEmail:${productId}`;
      let previousEmail: string | undefined;
      try {
        previousEmail = sessionStorage.getItem(prevKey) || undefined;
      } catch { /* ignore */ }
      if (previousEmail === email) previousEmail = undefined;
      await leadsApi.save({
        email,
        previousEmail,
        name,
        phone,
        cpf,
        productId,
        offerId: offerId,
        companyId: checkoutData.company.id,
        projectId: checkoutData.project.id,
        step,
        utm,
        attribution: attr
          ? {
              channel: attr.channel || (utm.source ? "paid" : "direct"),
              source: attr.source || utm.source || "direct",
              medium: attr.medium || utm.medium || "none",
              campaign: attr.utm_campaign || utm.campaign || "",
              fbclid: attr.fbclid || skyAdsTracking.fbclid,
            }
          : { channel: utm.source ? "organic" : "direct", source: utm.source || "direct", medium: utm.medium || "none", campaign: utm.campaign || "" },
      });
      try {
        sessionStorage.setItem(prevKey, email);
      } catch { /* ignore */ }
    } catch (e) {
      console.warn("Failed to auto-save lead:", e);
    }
  }, [email, name, phone, cpf, checkoutData, offerId, utm, skyAdsTracking, storedTouch, eligibleCheckoutOrigin]);

  // Debounced auto-save on field blur/change
  useEffect(() => {
    const timer = setTimeout(() => {
      if (email && (name || phone || cpf)) {
        saveLead(paymentMethod ? 'payment' : 'personal_info');
      } else if (email) {
        saveLead('email');
      } else if (phone) {
        saveLead('personal_info');
      }
    }, 2000); // Save after 2s of inactivity

    return () => clearTimeout(timer);
  }, [email, name, phone, cpf, paymentMethod, saveLead]);

  const [stripeSession, setStripeSession] = useState<StripeSession>();
  const [confirming, setConfirming] = useState(false);
  const stripeAttempt = useRef<{ buyer: string; id: string }>();
  const onStripeComplete = useCallback(() => setConfirming(true), []);
  useEffect(() => {
    if (!confirming || !orderId) return;
    const timer = window.setTimeout(() => navigateAfterPurchase("/checkout/pending?orderId=" + orderId), 60000);
    return () => window.clearTimeout(timer);
  }, [confirming, orderId]);

  const { data: orderStatus } = useOrderStatus(orderId || "", {
    enabled: !!orderId && (!!pixData || confirming),
    refetchInterval: 5000,
  });

  // Extract config
  const rawConfig = (checkoutData?.product?.checkoutConfig || {}) as any;
  const nestedSettings = (rawConfig.checkoutSettings || {}) as Partial<CheckoutConfig>;
  const config: CheckoutConfig = {
    ...rawConfig,
    ...nestedSettings,
    paymentSettings: rawConfig.paymentSettings || {},
  };
  const offer = checkoutData?.offer;
  const product = checkoutData?.product;
  const company = checkoutData?.company;
  const project = checkoutData?.project;
  const projectTheme = (project?.theme || {}) as Record<string, unknown>;
  const projectSettings = (project?.settings || {}) as Record<string, any>;
  const projectBranding = (project?.branding || {}) as { name?: string; description?: string };
  const checkoutSettings = (projectSettings.checkout || {}) as {
    legalName?: string;
    termsUrl?: string;
    privacyUrl?: string;
    whatsapp?: string;
    whatsappMessage?: string;
    email?: string;
    termsContent?: string;
    privacyContent?: string;
    floatingWhatsappEnabled?: boolean;
    browserMetaMatching?: boolean;
  };
  const supportSettings = (projectSettings.support || {}) as {
    whatsapp?: string;
    email?: string;
  };

  // Pixel events config (admin-configurable)
  const pixelEventsConfig = (checkoutSettings as any).pixelEvents || {};
  const projectEventFlags = ((projectSettings as any).trackingEvents || {}) as Record<string, boolean>;
  const peViewContent: boolean = (projectEventFlags.ViewContent !== false) && (pixelEventsConfig.viewContent ?? true);
  const peInitiateCheckout: boolean = (projectEventFlags.InitiateCheckout !== false) && (pixelEventsConfig.initiateCheckout ?? true);
  const peInitiateCheckoutTiming: 'on_load' | 'on_interaction' = pixelEventsConfig.initiateCheckoutTiming ?? 'on_interaction';
  const peAddPaymentInfo: boolean = (projectEventFlags.AddPaymentInfo !== false) && (pixelEventsConfig.addPaymentInfo ?? true);
  const pePurchase: boolean = (projectEventFlags.Purchase !== false) && (pixelEventsConfig.purchase ?? true);
  const pePlaceAnOrder: boolean = (projectEventFlags.Purchase !== false) && (pixelEventsConfig.placeAnOrder ?? true);

  const primaryColor = config.primaryColor;
  const primaryForeground = primaryColor ? `hsl(${contrastForegroundHSL(primaryColor)})` : undefined;
  const maxInstallments = config.paymentSettings?.installments || offer?.installments || 12;
  const rawConfigPixDiscount = config.paymentSettings?.pixDiscount;
  const rawOfferPixDiscount = offer?.pixDiscount;
  // Toggle do checkout é autoritativo: se desligado explicitamente, não há desconto PIX
  // (mesmo que a oferta tenha um pixDiscount). Caso contrário, usa o valor do checkout ou da oferta.
  const pixDiscount =
    config.paymentSettings?.enablePixDiscount === false
      ? 0
      : Number(rawConfigPixDiscount) || Number(rawOfferPixDiscount) || 0;
  // Assinatura (recorrência): só cartão de crédito; PIX/boleto não recorrem no MP.
  const isSubscription = ["subscription", "monthly", "yearly"].includes(
    (offer?.billingType as string) || ""
  );
  const isManualRenewal = isSubscription && offer?.manualRenewal === true;
  const isAutoRenewSubscription = isSubscription && !isManualRenewal;
  const subPeriod = (offer as any)?.period as string | undefined;
  const periodLabel =
    subPeriod === "annual" ? "ano"
    : subPeriod === "semiannual" ? "semestre"
    : subPeriod === "quarterly" ? "trimestre"
    : "mês";
  const recurringSuffix = isSubscription ? `/${periodLabel}` : "";

  // Assinatura/plano: cartão renova automaticamente (preapproval); PIX/boleto pagam
  // o período à vista e o acesso expira ao fim (renovação manual). Ambos permitidos.
  const enablePix = config.paymentSettings?.enablePix !== false;
  const enableCard = config.paymentSettings?.enableCreditCard !== false;
  const enableBoleto = config.paymentSettings?.enableBoleto === true;
  const orderBumps = (config.orderBumps || []).filter((b) => b.enabled);
  const testimonials = config.testimonials || [];
  const banners = (config.banners || []).filter((b) => b.enabled);

  // Calculate total
  const basePrice = offer?.price || 0;
  const bumpsTotal = useMemo(() => {
    return orderBumps
      .filter((b) => selectedBumps.includes(b.id))
      .reduce((sum, b) => sum + b.price, 0);
  }, [selectedBumps, orderBumps]);

  const totalBeforeDiscount = basePrice + bumpsTotal;
  const total = useMemo(() => {
    if (paymentMethod === "pix" && pixDiscount > 0) {
      return totalBeforeDiscount * (1 - pixDiscount / 100);
    }
    return totalBeforeDiscount;
  }, [totalBeforeDiscount, paymentMethod, pixDiscount]);

  const installmentValue = useMemo(() => {
    return total / installments;
  }, [total, installments]);

  // Produto grátis: acesso liberado sem pagamento. Vale tanto pela flag do produto
  // quanto por uma oferta com preço 0 (e sem order bumps pagos selecionados).
  const isFree = (product?.isFree === true || basePrice === 0) && bumpsTotal === 0;

  const projectLogo = (projectTheme as any)?.logo as string | undefined;
  const projectFavicon = (projectTheme as any)?.favicon as string | undefined;
  const legalName =
    checkoutSettings.legalName ||
    projectBranding.name ||
    project?.name ||
    company?.name;
  const defaultTermsUrl = "/terms-of-use";
  const defaultPrivacyUrl = "/privacy-policy";
  const termsUrl = (checkoutSettings.termsUrl && checkoutSettings.termsUrl.trim()) || defaultTermsUrl;
  const privacyUrl = (checkoutSettings.privacyUrl && checkoutSettings.privacyUrl.trim()) || defaultPrivacyUrl;
  const supportEmail = (checkoutSettings.email || supportSettings.email) as string | undefined;
  const supportWhatsapp = (checkoutSettings.whatsapp || supportSettings.whatsapp) as string | undefined;
  const supportWhatsappMessage = checkoutSettings.whatsappMessage;
  const supportWhatsappLink = supportWhatsapp
    ? `https://wa.me/${supportWhatsapp}${
        supportWhatsappMessage ? `?text=${encodeURIComponent(supportWhatsappMessage)}` : ""
      }`
    : undefined;

  useEffect(() => {
    if (!projectFavicon) return;
    let link = document.querySelector("link[rel~='icon']") as HTMLLinkElement | null;
    if (!link) {
      link = document.createElement("link");
      link.rel = "icon";
      document.head.appendChild(link);
    }
    const previousHref = link.href;
    link.href = projectFavicon;
    return () => {
      if (link) {
        link.href = previousHref || "/estrutura-icon.svg";
      }
    };
  }, [projectFavicon]);

  // Scarcity timer
  useEffect(() => {
    if (config.showScarcity && config.scarcityMinutes) {
      setScarcityTime(config.scarcityMinutes * 60);
    }
  }, [config.showScarcity, config.scarcityMinutes]);

  useEffect(() => {
    if (scarcityTime <= 0) return;
    const timer = setInterval(() => setScarcityTime((t) => Math.max(0, t - 1)), 1000);
    return () => clearInterval(timer);
  }, [scarcityTime]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  // State for form validation errors
  const [fieldErrors, setFieldErrors] = useState<{ [key: string]: boolean }>({});

  // Validação visual dos campos (o auto-save do lead fica só no saveLead acima,
  // para não disparar dois POST /leads concorrentes e duplicar cards no kanban)
  useEffect(() => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const isEmailValid = email && emailRegex.test(email);
    const isPhoneValid = phone && phone.replace(/\D/g, "").length >= 10;
    const isCpfValid = cpf && cpf.replace(/\D/g, "").length === 11;

    setFieldErrors(prev => ({
      ...prev,
      email: email.length > 0 && !isEmailValid,
      phone: phone.length > 0 && !isPhoneValid,
      cpf: cpf.length > 0 && !isCpfValid
    }));
  }, [email, name, phone, cpf, checkoutData]);

  // Load MP SDK and pixel scripts
  function firePixelEvents(event: string, data: Record<string, unknown>, eventId = generateEventId(event)) {
    const pixelId = projectSettings.fbPixelId;
    const buyer = metaBuyer.current;
    const allowed = eligibleCheckoutOrigin && offer?.id === offerId && checkoutSettings.browserMetaMatching === true
      && allowsCheckoutMetaMatch(projectSettings.enableLdu);
    if (event === "Purchase" && typeof data.transaction_id === "string") {
      if (observedPurchase.current === data.transaction_id) return;
      observedPurchase.current = data.transaction_id;
      const match = buyer?.orderId === data.transaction_id && buyer.pixelId === pixelId ? buyer.fields : undefined;
      const observation = observePurchasePixel(pixelId, eventId, data, match, allowed);
      if (observation.fields.length) {
        matchedCheckoutDocument = true;
        // A cached document can still contain the Pixel initialized for this buyer.
        window.addEventListener('pageshow', page => {
          if (page.persisted) window.location.reload();
        }, { once: true });
      }
      reportPurchaseObservation(data.transaction_id, observation);
      fireBrowserEvents(event, data, eventId);
    } else {
      fireBrowserEvents(event, data, eventId, pixelId);
    }

    const types = { ViewContent: "view_content", InitiateCheckout: "checkout_interaction", AddPaymentInfo: "add_payment_info" } as const;
    const type = types[event as keyof typeof types];
    if (type && project?.id && product?.id) {
      const step = {
        projectId: project.id, productId: product.id, offerId, utm,
        data: {
          eventId, amount: data.value, payment_method: data.payment_method, step: type,
          fbclid: skyAdsTracking.fbclid,
          suppressMetaMatching: !allowsCheckoutMetaMatch(projectSettings.enableLdu),
        },
      };
      if (type === 'checkout_interaction' && pixelId && allowed) {
        void checkoutMetaMatch({ email, name, phone }, { allowWithoutEmail: true })
          .then(checkoutMatch => trackingApi.trackStep(type, { ...step, checkoutMatch })).catch(() => {});
      } else {
        void trackingApi.trackStep(type, step).catch(() => {});
      }
    }
  }

  function reportPurchaseObservation(order: string, observation: CheckoutPixelObservation) {
    const buyer = metaBuyer.current;
    if (buyer?.orderId === order && buyer.proof) {
      void sendCheckoutPixelObservation(order, buyer.proof, observation);
    }
  }

  function measurePaymentMethod(method: string) {
    if (measuredPaymentMethods.current.has(method)) return;
    measuredPaymentMethods.current.add(method);
    if (peAddPaymentInfo) {
      firePixelEvents("AddPaymentInfo", { value: total, currency: "BRL", payment_method: method });
    } else if (project?.id && product?.id) {
      void trackingApi.trackStep("add_payment_info", {
        productId: product.id, projectId: project.id, offerId, utm,
        data: { step: "add_payment_info", payment_method: method, metaDispatch: false },
      }).catch(() => {});
    }
  }

  function navigateAfterPurchase(path: string) {
    if (matchedCheckoutDocument) window.location.assign(path);
    else navigate(path);
  }

  useEffect(() => {
    if (!checkoutData) return;

    if (matchedCheckoutDocument && viewedOffer.current !== offerId) {
      window.location.reload();
      return;
    }

    // Load pixel scripts
    const settings = checkoutData.project?.settings as any;
    if (settings) {
      loadPixelScripts(settings);
    }

    // Load Microsoft Clarity
    const clarityId = settings?.clarityId;
    if (clarityId && !window.clarity) {
      (function(c,l,a,r,i,t,y){
        c[a]=c[a]||function(...args){(c[a].q=c[a].q||[]).push(args)};
        t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
        y=l.getElementsByTagName(r)[0];
        y.parentNode.insertBefore(t,y);
      })(window, document, "clarity", "script", clarityId);
    }

    // Track checkout start with Estrutura Digital Ads data
    if (product?.id && viewedOffer.current !== offerId) {
      viewedOffer.current = offerId;
      initiateCheckoutFired.current = false;
      measuredPaymentMethods.current.clear();
      metaBuyer.current = undefined;
      if (projectEventFlags.PageView !== false && settings?.fbPixelId) {
        const eventId = generateEventId("PageView");
        window.fbq?.("trackSingle", settings.fbPixelId, "PageView", {}, { eventID: eventId });
        void trackingApi.trackStep("page_view", { productId: product.id, projectId: project?.id, offerId, utm,
          data: { eventId, step: "checkout_page_view", fbclid: skyAdsTracking.fbclid } }).catch(() => {});
      }
      trackingApi.trackCheckoutStart(product.id, {
        sky_click_id: skyAdsTracking.sky_click_id,
        fbclid: skyAdsTracking.fbclid,
        first_touch: skyAdsTracking.first_touch,
        last_touch: skyAdsTracking.last_touch,
        step: "checkout_view",
        metaDispatch: false,
      }, utm, { projectId: checkoutData.project?.id, offerId }).catch(() => {});

      // Pixel events on page load
      if (peViewContent) {
        firePixelEvents("ViewContent", {
          value: offer?.price,
          currency: "BRL",
          content_ids: [product.id],
          content_name: product.name,
          content_type: "product",
          num_items: 1,
        });
      }
      if (peInitiateCheckout && peInitiateCheckoutTiming === 'on_load') {
        firePixelEvents("InitiateCheckout", {
          value: offer?.price,
          currency: "BRL",
          content_ids: [product.id],
          content_name: product.name,
          num_items: 1,
        });
        initiateCheckoutFired.current = true;
      }
    }

    if (checkoutData.payment?.gateway === "stripe") return;
    // Load MP SDK
    if (checkoutData.payment?.publicKey && !window.MercadoPago) {
      const script = document.createElement("script");
      script.src = "https://sdk.mercadopago.com/js/v2";
      script.onload = () => {
        try {
          mpRef.current = new window.MercadoPago(checkoutData.payment.publicKey, {
            locale: "pt-BR",
          });
        } catch (e) {
          console.error("Failed to initialize MercadoPago SDK:", e);
        }
      };
      document.head.appendChild(script);
    } else if (checkoutData.payment?.publicKey && window.MercadoPago) {
      try {
        mpRef.current = new window.MercadoPago(checkoutData.payment.publicKey, {
          locale: "pt-BR",
        });
      } catch (e) {
        console.error("Failed to initialize MercadoPago SDK:", e);
      }
    }
  }, [checkoutData]);

  const stripeTrial = stripe && isAutoRenewSubscription && Number(offer?.trialDays) > 0;
  // A compra só é confirmada após a verificação pelo servidor.
  useEffect(() => {
    if (confirming && ["failed", "cancelled"].includes(orderStatus?.status || "")) {
      setStripeSession(undefined);
      setConfirming(false);
      setOrderId(null);
      stripeAttempt.current = undefined;
      setError("Pagamento não concluído. Confira seus dados e tente novamente.");
      return;
    }
    if (orderStatus?.status === "paid") {
      if (stripeTrial) return navigateAfterPurchase("/checkout/success?orderId=" + orderId);
      if (orderId && !pePurchase) reportPurchaseObservation(orderId, { status: "skipped", fields: [], reason: "purchase_disabled" });
      // Track purchase
      if (product?.id) {
        if (pePurchase && orderId) {
          const allItems = [
            { id: product.id, quantity: 1, item_price: offer?.price || 0 },
            ...orderBumps.filter((b) => selectedBumps.includes(b.id)).map((b) => ({ id: b.id, quantity: 1, item_price: b.price })),
          ];
          firePixelEvents("Purchase", {
            value: total,
            currency: "BRL",
            content_ids: allItems.map((i) => i.id),
            contents: allItems,
            content_name: product.name,
            num_items: allItems.length,
            transaction_id: orderId,
          }, `purchase_${orderId}`);
        }
      }
      const clarityId = (checkoutData?.project?.settings as any)?.clarityId;
      const slug = checkoutData?.project?.slug;
      navigateAfterPurchase(`/checkout/success?orderId=${orderId}&slug=${slug || ''}&clarityId=${clarityId || ''}`);
    }
  }, [orderStatus?.status]);

  // Toggle order bump
  const toggleBump = useCallback((bumpId: string) => {
    setSelectedBumps((prev) =>
      prev.includes(bumpId) ? prev.filter((id) => id !== bumpId) : [...prev, bumpId]
    );
  }, []);

  // Handle payment submit
  const handleSubmit = async () => {
    setError(null);

    // Validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!name.trim() || name.trim().split(" ").length < 2) return setError("Preencha seu nome completo");
    if (!email.trim() || !emailRegex.test(email)) return setError("Preencha um email válido");
    // Produto grátis não exige CPF nem forma de pagamento (telefone permanece opcional).
    if (!isFree) {
      if (phone.replace(/\D/g, "").length < 10) return setError("Preencha um telefone válido com DDD");
      if (cpf.replace(/\D/g, "").length !== 11) return setError("Preencha um CPF válido");
      if (!paymentMethod) return setError("Selecione uma forma de pagamento");
    }

    handleFirstInteraction();
    setIsProcessing(true);

    // TikTok PlaceAnOrder — when user actually attempts to pay
    if (pePlaceAnOrder && (window as any).ttq && product?.id) {
      (window as any).ttq.track("PlaceAnOrder", {
        value: total,
        currency: "BRL",
        content_ids: [product.id],
      });
    }

    try {
      const pixelId = projectSettings.fbPixelId;
      const suppressMatching = !allowsCheckoutMetaMatch(projectSettings.enableLdu);
      const optedIn = eligibleCheckoutOrigin && checkoutSettings.browserMetaMatching === true && !isFree;
      const [fields, browserProof] = await Promise.all([
        optedIn && pixelId && pePurchase && !suppressMatching ? checkoutMetaMatch({ email, name, phone }) : undefined,
        optedIn ? createBrowserReceiptProof() : undefined,
      ]);
      const rememberMetaBuyer = (paidOrderId?: string) => {
        if (paidOrderId && optedIn) metaBuyer.current = { orderId: paidOrderId, pixelId, fields, proof: browserProof?.proof };
      };
      const commonData = {
        offerId: offerId!,
        customerName: name,
        customerEmail: email,
        customerCpf: cpf.replace(/\D/g, ""),
        customerPhone: phone.replace(/\D/g, ""),
        orderBumpIds: selectedBumps,
        tracking: {
          ...(browserProof && { browserReceiptHash: browserProof.hash }),
          utm,
          ...skyAdsTracking,
          fbp: getMetaFbp(),
          fbc: getMetaFbc(skyAdsTracking.fbclid),
          event_source_url: window.location.origin + window.location.pathname,
          suppress_meta_matching: suppressMatching,
        },
      };

      // Produto grátis: libera acesso direto (sem gateway de pagamento).
      if (isFree) {
        const result = await claimFree.mutateAsync({
          offerId: offerId!,
          customerName: name,
          customerEmail: email,
          customerCpf: cpf.replace(/\D/g, "") || undefined,
          customerPhone: phone.replace(/\D/g, "") || undefined,
        });
        navigate(`/checkout/success?orderId=${result.orderId}`);
        return;
      }

      if (stripe) {
        measurePaymentMethod("credit_card");
        const buyer = JSON.stringify([offerId, name, email, cpf, phone, total]);
        if (stripeAttempt.current?.buyer !== buyer) {
          stripeAttempt.current = { buyer, id: crypto.randomUUID() };
        }
        const session = await paymentsApi.startStripe({ ...commonData, attemptId: stripeAttempt.current.id });
        rememberMetaBuyer(session.orderId);
        setOrderId(session.orderId);
        setStripeSession(session);
        return;
      }

      if (paymentMethod === "credit_card") {
        if (!mpRef.current) {
          setError("Erro ao carregar gateway de pagamento. Recarregue a página.");
          setIsProcessing(false);
          return;
        }

        // Tokenize card
        const [expMonth, expYear] = cardExpiry.split("/").map((s) => s.trim());
        let tokenResult;
        try {
          tokenResult = await mpRef.current.createCardToken({
            cardNumber: cardNumber.replace(/\s/g, ""),
            cardholderName: cardHolder,
            cardExpirationMonth: expMonth,
            cardExpirationYear: expYear?.length === 2 ? `20${expYear}` : expYear,
            securityCode: cardCvv,
            identificationType: "CPF",
            identificationNumber: cpf.replace(/\D/g, ""),
          });
        } catch (err: any) {
          setError("Dados do cartão inválidos. Verifique e tente novamente.");
          setIsProcessing(false);
          return;
        }

        // Process payment
        const result = await processPayment.mutateAsync({
          ...commonData,
          paymentMethod: "credit_card",
          cardToken: (tokenResult as any).id,
          installments,
        });
        rememberMetaBuyer(result.orderId);

        if (result.status === "paid") {
          if (!pePurchase && result.orderId) {
            reportPurchaseObservation(result.orderId, { status: "skipped", fields: [], reason: "purchase_disabled" });
          }
          // Track purchase
          if (product?.id) {
            if (pePurchase && result.orderId) {
              const allItems = [
                { id: product.id, quantity: 1, item_price: offer?.price || 0 },
                ...orderBumps.filter((b) => selectedBumps.includes(b.id)).map((b) => ({ id: b.id, quantity: 1, item_price: b.price })),
              ];
              firePixelEvents("Purchase", {
                value: total,
                currency: "BRL",
                content_ids: allItems.map((i) => i.id),
                contents: allItems,
                content_name: product.name,
                num_items: allItems.length,
                transaction_id: result.orderId,
              }, `purchase_${result.orderId}`);
            }
          }
          navigateAfterPurchase(result.orderId ? `/checkout/success?orderId=${result.orderId}` : "/checkout/success");
        } else if (result.status === "pending") {
          navigate(`/checkout/pending?orderId=${result.orderId}`);
        } else {
          setError("Pagamento recusado. Verifique os dados do cartão ou tente outro método.");
        }
      } else if (paymentMethod === "pix") {
        const result = await processPayment.mutateAsync({
          ...commonData,
          paymentMethod: "pix",
        });
        rememberMetaBuyer(result.orderId);

        setOrderId(result.orderId);
        // Even if qrCode is missing, we might have ticketUrl as fallback
        if (result.pixQrCode || result.ticketUrl) {
          setPixData({
            qrCode: result.pixQrCode || "",
            qrCodeBase64: result.pixQrCodeBase64 || "",
            expirationDate: result.pixExpirationDate || "",
            ticketUrl: result.ticketUrl
          });
        } else {
          setError("Erro ao gerar QR Code do PIX. Tente novamente.");
        }
      } else if (paymentMethod === "boleto") {
        const result = await processPayment.mutateAsync({
          ...commonData,
          paymentMethod: "boleto",
        });
        rememberMetaBuyer(result.orderId);

        setOrderId(result.orderId);
        if (result.boletoUrl) {
          setBoletoData({
            url: result.boletoUrl,
            barcode: result.boletoBarcode || "",
          });
        }
      }
    } catch (err: any) {
      setError(err?.response?.data?.detail || err?.response?.data?.error || "Erro ao processar pagamento. Tente novamente.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCopyPix = () => {
    if (pixData?.qrCode) {
      navigator.clipboard.writeText(pixData.qrCode);
      setCopiedPix(true);
      setTimeout(() => setCopiedPix(false), 2000);
    }
  };

  // Fires InitiateCheckout once on first form field interaction
  const handleFirstInteraction = () => {
    if (!peInitiateCheckout || peInitiateCheckoutTiming !== 'on_interaction') return;
    if (initiateCheckoutFired.current || !product?.id) return;
    const usableContact = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
      || /^\d{10,11}$/.test(phone.replace(/\D/g, ''));
    const awaitingContact = eligibleCheckoutOrigin && checkoutSettings.browserMetaMatching === true
      && projectSettings.fbPixelId && allowsCheckoutMetaMatch(projectSettings.enableLdu) && !usableContact;
    if (awaitingContact) return;
    initiateCheckoutFired.current = true;
    firePixelEvents("InitiateCheckout", {
      value: offer?.price,
      currency: "BRL",
      content_ids: [product.id],
      content_name: product.name,
      num_items: 1,
    });
  };

  // ============================================================
  // Loading / Error states
  // ============================================================

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (loadError || !checkoutData) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="bg-card rounded-lg shadow-sm border p-8 text-center max-w-md">
          <AlertCircle className="h-12 w-12 text-destructive mx-auto mb-4" />
          <h2 className="text-xl font-bold text-foreground mb-2">Checkout não encontrado</h2>
          <p className="text-muted-foreground">Este link de checkout é inválido ou expirou.</p>
        </div>
      </div>
    );
  }

  // ============================================================
  if (stripeSession) {
    if (confirming) return <main className="min-h-screen grid place-items-center p-8">
      <div role="status" className="text-center space-y-4">
        <Loader2 className="mx-auto size-8 animate-spin text-primary" />
        <h1 className="text-xl font-semibold">Confirmando seu pagamento</h1>
        <p className="text-muted-foreground">Aguarde a confirmação da Stripe. Não repita a compra.</p>
      </div>
    </main>;
    return <StripePayment session={stripeSession} onComplete={onStripeComplete} onBack={() => {
      setStripeSession(undefined);
      setOrderId(null);
    }} />;
  }

  // PIX QR Code View
  // ============================================================

  if (pixData) {
    return (
      <div className="min-h-screen bg-background">
        <div className="max-w-xl mx-auto pt-6 pb-12 px-4">
          {/* Security bar */}
          <div className="bg-primary text-primary-foreground text-center py-2 px-4 rounded-t-lg text-sm flex items-center justify-center gap-2">
            <Lock className="h-4 w-4" />
            Ambiente 100% seguro
          </div>

          <div className="bg-card rounded-b-lg shadow-sm border p-6 space-y-6">
            <div className="text-center">
              <h2 className="text-xl font-bold text-foreground mb-2">Pagamento via PIX</h2>
              <p className="text-muted-foreground text-sm">
                Escaneie o QR Code ou copie o código para pagar
              </p>
            </div>

            {/* QR Code */}
            {pixData.qrCodeBase64 && (
              <div className="flex justify-center">
                <img
                  src={`data:image/png;base64,${pixData.qrCodeBase64}`}
                  alt="QR Code PIX"
                  className="w-56 h-56"
                />
              </div>
            )}

            {/* Copy code */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Código PIX (copia e cola)</label>
              <div className="flex gap-2">
                <input
                  value={pixData.qrCode}
                  readOnly
                  className="flex-1 px-3 py-2 bg-background text-foreground border border-input rounded-md text-xs font-mono"
                />
                <button
                  onClick={handleCopyPix}
                  className="px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 flex items-center gap-2 text-sm font-medium shrink-0"
                >
                  {copiedPix ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copiedPix ? "Copiado!" : "Copiar"}
                </button>
              </div>
            </div>

            {/* Fallback Ticket URL */}
            {pixData.ticketUrl && !pixData.qrCodeBase64 && (
              <a
                href={pixData.ticketUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="block w-full text-center py-3 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 transition-colors"
              >
                Abrir Pagamento PIX
              </a>
            )}

            {/* Status */}
            <div className="bg-warning/10 border border-warning/30 rounded-lg p-4 text-center">
              <div className="flex items-center justify-center gap-2 text-warning">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span className="font-medium text-sm">Aguardando pagamento...</span>
              </div>
              <p className="text-warning text-xs mt-1">
                O pagamento será confirmado automaticamente
              </p>
            </div>

            {/* Amount */}
            <div className="text-center border-t pt-4">
              <p className="text-muted-foreground text-sm">Valor a pagar:</p>
              <p className="text-2xl font-bold text-foreground">
                R$ {formatCurrency(total)}
              </p>
              {pixDiscount > 0 && (
                <p className="text-primary text-sm font-medium">
                  {pixDiscount}% de desconto aplicado no PIX
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================
  // Boleto View
  // ============================================================

  if (boletoData) {
    return (
      <div className="min-h-screen bg-background">
        <div className="max-w-xl mx-auto pt-6 pb-12 px-4">
          <div className="bg-primary text-primary-foreground text-center py-2 px-4 rounded-t-lg text-sm flex items-center justify-center gap-2">
            <Lock className="h-4 w-4" />
            Ambiente 100% seguro
          </div>

          <div className="bg-card rounded-b-lg shadow-sm border p-6 space-y-6">
            <div className="text-center">
              <h2 className="text-xl font-bold text-foreground mb-2">Boleto Gerado</h2>
              <p className="text-muted-foreground text-sm">
                Seu boleto foi gerado com sucesso. Realize o pagamento até o vencimento.
              </p>
            </div>

            <div className="bg-warning/10 border border-warning/30 rounded-lg p-4 text-center">
              <p className="text-warning font-medium text-sm">Vencimento em 3 dias úteis</p>
              <p className="text-warning text-xs mt-1">
                Após o pagamento, a confirmação pode levar até 2 dias úteis.
              </p>
            </div>

            {boletoData.barcode && (
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Código de barras</label>
                <div className="flex gap-2">
                  <input
                    value={boletoData.barcode}
                    readOnly
                    className="flex-1 px-3 py-2 bg-background text-foreground border border-input rounded-md text-xs font-mono"
                  />
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(boletoData.barcode);
                    }}
                    className="px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 flex items-center gap-2 text-sm font-medium shrink-0"
                  >
                    <Copy className="h-4 w-4" />
                    Copiar
                  </button>
                </div>
              </div>
            )}

            <a
              href={boletoData.url}
              target="_blank"
              rel="noopener noreferrer"
              className="block w-full text-center py-3 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 transition-colors"
            >
              Visualizar Boleto
            </a>

            <div className="text-center border-t pt-4">
              <p className="text-muted-foreground text-sm">Valor a pagar:</p>
              <p className="text-2xl font-bold text-foreground">
                R$ {formatCurrency(total)}
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================
  // Main Checkout Form
  // ============================================================

  return (
    <div className="min-h-screen bg-background">
      <header
        className="w-full border-b border-border bg-card"
        style={{ paddingTop: "env(safe-area-inset-top)" }}
      >
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            {canGoBack && (
              <button
                type="button"
                onClick={() => navigate(-1)}
                aria-label="Voltar"
                className="flex items-center justify-center h-9 w-9 -ml-1 shrink-0 rounded-full bg-primary text-primary-foreground border border-border shadow-md hover:bg-primary/90 transition-colors"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
            )}
            {projectLogo ? (
              <img src={projectLogo} alt={legalName || "Projeto"} className="h-8 w-auto max-w-[150px] object-contain" />
            ) : (
              <span className="font-semibold text-foreground text-sm sm:text-base truncate">
                {legalName || company?.name || "estruturadigital"}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 text-xs sm:text-sm text-primary shrink-0">
            <Lock className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">Ambiente 100% seguro. Seus dados estão protegidos.</span>
            <span className="sm:hidden">Ambiente seguro</span>
          </div>
        </div>
      </header>

      <div className="max-w-xl mx-auto pt-6 pb-12 px-4">
        {/* Top text banners */}
        {banners
          .filter((b) => b.type === "top")
          .map((banner) => (
            <div
              key={banner.id}
              style={{ backgroundColor: banner.backgroundColor, color: banner.textColor }}
              className="text-center py-2 px-4 text-sm font-medium"
            >
              {banner.text}
            </div>
          ))}

        <div className="bg-card rounded-lg shadow-sm border border-border overflow-hidden">
          {/* Scarcity timer */}
          {config.showScarcity && scarcityTime > 0 && (
            <div
              className="text-center py-2 px-4 flex items-center justify-center gap-2 font-semibold text-sm"
              style={{ backgroundColor: (config as any).scarcityColor || "#FACC15", color: "#111827" }}
            >
              <Timer className="h-4 w-4" />
              Oferta termina em: {formatTime(scarcityTime)}
            </div>
          )}

          <div className="p-5 sm:p-6 space-y-6">
            {/* Product info */}
            <div className="flex gap-4 items-start">
              {(config.productImage || product?.thumbnail) && (
                <img
                  src={config.productImage || product?.thumbnail}
                  alt={product?.name}
                  className="w-16 h-16 rounded object-cover shrink-0"
                />
              )}
              <div>
                <h1 className="font-bold text-foreground text-lg leading-tight">
                  {config.productName || product?.name}
                </h1>
                {(config.productAuthor || projectBranding.name || project?.name) && (
                  <p className="text-sm text-muted-foreground">
                    {config.productAuthor || projectBranding.name || project?.name}
                  </p>
                )}
                <p className="font-bold text-primary text-xl mt-1">
                  {/* recorrência automática não parcela; plano anual de renovação manual pode parcelar */}
                  {isAutoRenewSubscription
                    ? `R$ ${formatCurrency(basePrice)}${recurringSuffix}`
                    : maxInstallments > 1
                      ? `${maxInstallments}x de R$ ${formatCurrency(basePrice / maxInstallments)}`
                      : `R$ ${formatCurrency(basePrice)}`}
                </p>
                {!isAutoRenewSubscription && maxInstallments > 1 && (
                  <p className="text-sm text-muted-foreground">
                    ou R$ {formatCurrency(basePrice)} à vista
                  </p>
                )}
              </div>
            </div>

            {/* Product description */}
            {(config.productDescription || product?.description) && (
              <div className="text-sm leading-relaxed text-muted-foreground">
                {(config.productDescription || product?.description || "").split("\n").map((line, index) => {
                  const text = line.trim();
                  if (!text) return <span key={index} className="block h-3" aria-hidden="true" />;

                  const isBenefit = /^(📖|✨|🏛️|📚|✍️|💬|🤲|🙏|🔔)/u.test(text);
                  return (
                    <span
                      key={index}
                      className={`block ${isBenefit ? "font-bold text-foreground" : ""}`}
                    >
                      {text}
                    </span>
                  );
                })}
              </div>
            )}

            {/* Person type toggle */}
            <div className="flex gap-2">
              <button
                onClick={() => setPersonType("pf")}
                className={`flex-1 py-2 text-sm font-medium rounded-md border transition-colors ${
                  personType === "pf"
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border text-muted-foreground hover:bg-background"
                }`}
              >
                Pessoa Física
              </button>
              <button
                onClick={() => setPersonType("pj")}
                className={`flex-1 py-2 text-sm font-medium rounded-md border transition-colors ${
                  personType === "pj"
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border text-muted-foreground hover:bg-background"
                }`}
              >
                Pessoa Jurídica
              </button>
            </div>

            {/* Form fields */}
            <div className="space-y-4">
              {prefilled && <p className="text-sm text-primary" role="status">Preenchemos seus dados para facilitar. Confira e altere se precisar.</p>}
              <p className="text-xs text-muted-foreground">
                Seus dados serão utilizados para identificar seus pedidos, histórico de compra e notificação de pedidos.
              </p>
              <div>
                <label className="text-sm text-foreground font-medium block mb-1">
                  Nome completo
                </label>
                <input
                  value={name}
                  onChange={(e) => { editedCustomerFields.current.add('name'); setName(e.target.value); }}
                  onFocus={handleFirstInteraction}
                  placeholder="Digite seu nome completo"
                  className="w-full px-3 py-2.5 bg-card text-foreground border border-input rounded-md placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent text-sm"
                />
              </div>
              <div>
                <label className="text-sm text-foreground font-medium block mb-1">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => { editedCustomerFields.current.add('email'); setEmail(e.target.value); }}
                  onFocus={handleFirstInteraction}
                  onBlur={() => {
                    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
                    setFieldErrors(prev => ({ ...prev, email: !emailRegex.test(email) }));
                    handleFirstInteraction();
                  }}
                  placeholder="Digite seu email para receber a compra"
                  className={`w-full px-3 py-2.5 bg-card text-foreground border rounded-md placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent text-sm ${fieldErrors.email ? 'border-destructive focus:ring-destructive' : 'border-input'}`}
                />
                {fieldErrors.email && <p className="text-xs text-destructive mt-1">Digite um email válido (ex: nome@example.invalid)</p>}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm text-foreground font-medium block mb-1">Telefone</label>
                  <div className="flex gap-2">
                    <div className="flex items-center gap-1 px-3 border border-input rounded-md bg-background text-foreground shrink-0">
                      <span className="text-sm">+55</span>
                    </div>
                    <input
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel"
                      value={phone}
                      onChange={(e) => { editedCustomerFields.current.add('phone'); setPhone(maskPhone(e.target.value)); }}
                      onFocus={handleFirstInteraction}
                      placeholder="(00) 00000-0000"
                      maxLength={15}
                      className={`flex-1 px-3 py-2.5 bg-card text-foreground border rounded-md placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent text-sm ${fieldErrors.phone ? 'border-destructive focus:ring-destructive' : 'border-input'}`}
                    />
                  </div>
                </div>
                <div>
                  <label className="text-sm text-foreground font-medium block mb-1">
                    {personType === "pf" ? "CPF" : "CNPJ"}
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    autoComplete="off"
                    value={cpf}
                    onChange={(e) => { editedCustomerFields.current.add('cpf'); setCpf(maskCPF(e.target.value)); }}
                    onFocus={handleFirstInteraction}
                    placeholder={personType === "pf" ? "000.000.000-00" : "00.000.000/0000-00"}
                    maxLength={14}
                    className={`w-full px-3 py-2.5 bg-card text-foreground border rounded-md placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent text-sm ${fieldErrors.cpf ? 'border-destructive focus:ring-destructive' : 'border-input'}`}
                  />
                </div>
              </div>
            </div>

            {/* Coupon field */}
            {config.showCouponField && (
              <div>
                <button
                  onClick={() => setShowCoupon(!showCoupon)}
                  className="flex items-center gap-2 text-muted-foreground w-full py-2.5 px-4 border border-border rounded-lg hover:bg-background bg-card text-sm"
                >
                  <span>Tem um cupom de desconto?</span>
                  <ChevronDown className={`h-4 w-4 ml-auto transition-transform ${showCoupon ? "rotate-180" : ""}`} />
                </button>
                {showCoupon && (
                  <div className="mt-2 flex gap-2">
                    <input
                      placeholder="Digite seu cupom"
                      className="flex-1 px-3 py-2 bg-card text-foreground border border-input rounded-md text-sm"
                    />
                    <button className="px-4 py-2 bg-secondary text-secondary-foreground rounded-md text-sm font-medium hover:bg-secondary/90">
                      Aplicar
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Produto grátis: sem etapa de pagamento. */}
            {isFree && (
              <div className="p-4 bg-primary/10 rounded-lg border border-primary/30 flex items-center gap-2 text-primary">
                <Gift className="h-5 w-5 shrink-0" />
                <div>
                  <p className="font-medium text-sm">Acesso gratuito</p>
                  <p className="text-sm text-primary">
                    Este produto é grátis. Preencha seus dados e libere o acesso na hora.
                  </p>
                </div>
              </div>
            )}

            {/* Payment method selection */}
            {!isFree && stripe && (
              <div className="rounded-lg border bg-card p-4 space-y-2">
                <p className="flex items-center gap-2 font-medium"><CreditCard className="size-5" />Cartão via Stripe</p>
                <p className="text-sm text-muted-foreground">Você preencherá os dados do cartão na próxima etapa.</p>
                {stripeTrial && <p className="text-sm">Teste grátis por {offer.trialDays} dias. Depois, R$ {formatCurrency(total)}{recurringSuffix}.</p>}
              </div>
            )}
            {!isFree && !stripe && (<>
            <div>
              <h3 className="text-sm font-medium text-foreground mb-3">Forma de pagamento</h3>
              <div className={`grid gap-3 ${enableBoleto ? "grid-cols-3" : "grid-cols-2"}`}>
                {enablePix && (
                  <button
                    onClick={() => {
                      setPaymentMethod("pix");
                      measurePaymentMethod("pix");
                    }}
                    className={`p-4 border-2 rounded-lg text-center transition-all ${
                      paymentMethod === "pix"
                        ? "border-primary bg-primary/10 shadow-sm"
                        : "border-border hover:border-input bg-card"
                    }`}
                  >
                    <QrCode
                      className={`h-6 w-6 mx-auto mb-2 ${
                        paymentMethod === "pix" ? "text-primary" : "text-muted-foreground"
                      }`}
                    />
                    <span
                      className={`text-sm font-medium ${
                        paymentMethod === "pix" ? "text-primary" : "text-foreground"
                      }`}
                    >
                      PIX
                    </span>
                    {pixDiscount > 0 && (
                      <p className="text-xs text-primary font-medium mt-1">
                        {pixDiscount}% de desconto
                      </p>
                    )}
                  </button>
                )}
                {enableCard && (
                  <button
                    onClick={() => {
                      setPaymentMethod("credit_card");
                      measurePaymentMethod("credit_card");
                    }}
                    className={`p-4 border-2 rounded-lg text-center transition-all ${
                      paymentMethod === "credit_card"
                        ? "border-primary bg-primary/10 shadow-sm"
                        : "border-border hover:border-input bg-card"
                    }`}
                  >
                    <CreditCard
                      className={`h-6 w-6 mx-auto mb-2 ${
                        paymentMethod === "credit_card" ? "text-primary" : "text-muted-foreground"
                      }`}
                    />
                    <span
                      className={`text-sm font-medium ${
                        paymentMethod === "credit_card" ? "text-primary" : "text-foreground"
                      }`}
                    >
                      Cartão
                    </span>
                    <div className="flex items-center justify-center gap-1 mt-2">
                      <span className="text-[10px] text-muted-foreground">Visa</span>
                      <span className="text-[10px] text-muted-foreground">Master</span>
                      <span className="text-[10px] text-muted-foreground">Elo</span>
                    </div>
                  </button>
                )}
                {enableBoleto && (
                  <button
                    onClick={() => {
                      setPaymentMethod("boleto");
                      measurePaymentMethod("boleto");
                    }}
                    className={`p-4 border-2 rounded-lg text-center transition-all ${
                      paymentMethod === "boleto"
                        ? "border-primary bg-primary/10 shadow-sm"
                        : "border-border hover:border-input bg-card"
                    }`}
                  >
                    <svg className={`h-6 w-6 mx-auto mb-2 ${paymentMethod === "boleto" ? "text-primary" : "text-muted-foreground"}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="2" y="4" width="20" height="16" rx="2" />
                      <path d="M6 8v8M10 8v8M14 8v8M18 8v8" />
                    </svg>
                    <span
                      className={`text-sm font-medium ${
                        paymentMethod === "boleto" ? "text-primary" : "text-foreground"
                      }`}
                    >
                      Boleto
                    </span>
                  </button>
                )}
              </div>
            </div>

            {/* Credit card form */}
            {paymentMethod === "credit_card" && (
              <div className="space-y-4 p-4 bg-background rounded-lg border border-border">
                <div>
                  <label className="text-sm text-foreground font-medium block mb-1">
                    Número do cartão
                  </label>
                  <input
                    value={cardNumber}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, "").substring(0, 16);
                      setCardNumber(val.replace(/(\d{4})(?=\d)/g, "$1 "));
                    }}
                    placeholder="0000 0000 0000 0000"
                    className="w-full px-3 py-2.5 bg-card text-foreground border border-input rounded-md placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm text-foreground font-medium block mb-1">Validade</label>
                    <input
                      value={cardExpiry}
                      onChange={(e) => {
                        let val = e.target.value.replace(/\D/g, "").substring(0, 4);
                        if (val.length >= 3) val = val.substring(0, 2) + "/" + val.substring(2);
                        setCardExpiry(val);
                      }}
                      placeholder="MM/AA"
                      maxLength={5}
                      className="w-full px-3 py-2.5 bg-card text-foreground border border-input rounded-md placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-sm text-foreground font-medium block mb-1">CVV</label>
                    <input
                      value={cardCvv}
                      onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, "").substring(0, 4))}
                      placeholder="000"
                      maxLength={4}
                      className="w-full px-3 py-2.5 bg-card text-foreground border border-input rounded-md placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-sm text-foreground font-medium block mb-1">
                    Nome do titular
                  </label>
                  <input
                    value={cardHolder}
                    onChange={(e) => setCardHolder(e.target.value.toUpperCase())}
                    placeholder="NOME IMPRESSO NO CARTÃO"
                    className="w-full px-3 py-2.5 bg-card text-foreground border border-input rounded-md placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent text-sm"
                  />
                </div>
                {!isAutoRenewSubscription && (
                  <div>
                    <label className="text-sm text-foreground font-medium block mb-1">Parcelas</label>
                    <select
                      value={installments}
                      onChange={(e) => setInstallments(Number(e.target.value))}
                      className="w-full px-3 py-2.5 bg-card text-foreground border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent text-sm"
                    >
                      {Array.from({ length: maxInstallments }, (_, i) => i + 1).map((n) => (
                        <option key={n} value={n}>
                          {n}x de R$ {formatCurrency(totalBeforeDiscount / n)}
                          {n === 1 ? " à vista" : " *"}
                        </option>
                      ))}
                    </select>
                    <p className="text-xs text-muted-foreground mt-1">
                      * Valores parcelados podem possuir acréscimo
                    </p>
                  </div>
                )}
                {isAutoRenewSubscription && (
                  <div className="rounded-md bg-primary/10 border border-primary/30 p-3 text-sm text-primary">
                    Assinatura {periodLabel === "mês" ? "mensal" : `(${periodLabel === "ano" ? "anual" : periodLabel})`} de
                    {" "}R$ {formatCurrency(basePrice)}{recurringSuffix}, renovada automaticamente no cartão.
                  </div>
                )}
                {isManualRenewal && (
                  <div className="rounded-md bg-accent border border-border p-3 text-sm text-accent-foreground">
                    Acesso por {periodLabel === "mês" ? "1 mês" : `1 ${periodLabel}`}.
                    {" "}O pagamento não será renovado automaticamente; avisaremos antes do vencimento.
                  </div>
                )}
              </div>
            )}

            {/* PIX info */}
            {paymentMethod === "pix" && !pixData && (
              <div className="p-4 bg-primary/10 rounded-lg border border-primary/30">
                <div className="flex items-center gap-2 text-primary">
                  <QrCode className="h-5 w-5" />
                  <span className="font-medium text-sm">
                    {pixDiscount > 0
                      ? `${pixDiscount}% de desconto no PIX!`
                      : "Pagamento instantâneo via PIX"}
                  </span>
                </div>
                <p className="text-sm text-primary mt-1">
                  Pague R$ {formatCurrency(total)} à vista via PIX
                </p>
              </div>
            )}

            {/* Boleto info */}
            {paymentMethod === "boleto" && !boletoData && (
              <div className="p-4 bg-background rounded-lg border border-border">
                <div className="flex items-center gap-2 text-foreground">
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="2" y="4" width="20" height="16" rx="2" />
                    <path d="M6 8v8M10 8v8M14 8v8M18 8v8" />
                  </svg>
                  <span className="font-medium text-sm">Pagamento via Boleto Bancário</span>
                </div>
                <p className="text-sm text-muted-foreground mt-1">
                  O boleto será gerado após a confirmação. Vencimento em 3 dias úteis.
                </p>
                <p className="text-sm text-muted-foreground mt-1">
                  Valor: R$ {formatCurrency(total)} à vista
                </p>
              </div>
            )}
            </>)}

            {/* Order Bumps - only show after selecting payment method */}
            {paymentMethod && orderBumps.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-sm font-medium text-foreground">Aproveite e adicione:</h3>
                {orderBumps.map((bump) => {
                  const isSelected = selectedBumps.includes(bump.id);
                  const bumpInstallmentValue =
                    paymentMethod === "credit_card" && installments > 1
                      ? bump.price / installments
                      : bump.price;

                  return (
                    <div
                      key={bump.id}
                      onClick={() => toggleBump(bump.id)}
                      className={`p-4 border-2 rounded-lg cursor-pointer transition-all ${
                        isSelected
                          ? "border-primary bg-primary/10"
                          : "border-dashed border-input bg-orange-50/50 hover:bg-orange-50"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleBump(bump.id);
                          }}
                          className="mt-1 h-4 w-4 rounded border-input text-primary focus:ring-primary"
                        />
                        {bump.image && (
                          <img
                            src={bump.image}
                            alt={bump.name}
                            className="h-16 w-16 shrink-0 rounded-md object-cover border border-border"
                          />
                        )}
                        <div className="flex-1">
                          <p className="font-medium text-foreground text-sm">{bump.name}</p>
                          <p className="text-muted-foreground text-xs mt-0.5">{bump.description}</p>
                          <div className="flex items-center gap-2 mt-2">
                            <span className="font-bold text-primary">
                              R$ {formatCurrency(bump.price)}
                            </span>
                            {bump.originalPrice > bump.price && (
                              <span className="text-muted-foreground line-through text-sm">
                                R$ {formatCurrency(bump.originalPrice)}
                              </span>
                            )}
                          </div>
                          {bump.accessMonths ? (
                            <p className="text-xs text-muted-foreground mt-1">
                              {accessPeriodLabel(bump.accessMonths)} — renove ao final do período
                            </p>
                          ) : null}
                          {isSelected && (
                            <p className="text-primary text-xs font-medium mt-1">
                              {paymentMethod === "credit_card" && installments > 1
                                ? `Sim, desejo adicionar por apenas mais R$ ${formatCurrency(
                                    bumpInstallmentValue
                                  )} na parcela.`
                                : `Sim, desejo adicionar por apenas mais R$ ${formatCurrency(
                                    bump.price
                                  )}.`}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Purchase details */}
            <div className="border-t border-border pt-4 space-y-2">
              <h3 className="font-medium text-foreground text-sm">Detalhes da compra</h3>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">{config.productName || product?.name}</span>
                <span className="text-foreground">{isFree ? "Grátis" : `R$ ${formatCurrency(basePrice)}${recurringSuffix}`}</span>
              </div>
              {selectedBumps.map((bumpId) => {
                const bump = orderBumps.find((b) => b.id === bumpId);
                if (!bump) return null;
                return (
                  <div key={bumpId} className="flex justify-between text-sm">
                    <span className="text-muted-foreground">
                      {bump.name}
                      {bump.accessMonths ? ` (${bump.accessMonths} meses)` : ""}
                    </span>
                    <span className="text-foreground">R$ {formatCurrency(bump.price)}</span>
                  </div>
                );
              })}
              {paymentMethod === "pix" && pixDiscount > 0 && (
                <div className="flex justify-between text-sm text-primary">
                  <span>Desconto PIX ({pixDiscount}%)</span>
                  <span>-R$ {formatCurrency(totalBeforeDiscount - total)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-base border-t pt-2 mt-2">
                <span className="text-foreground">Total</span>
                <span className="text-foreground">
                  {isFree
                    ? "Grátis"
                    : isAutoRenewSubscription
                    ? `R$ ${formatCurrency(total)}${recurringSuffix}`
                    : paymentMethod === "credit_card" && installments > 1
                      ? `${installments}x de R$ ${formatCurrency(installmentValue)}`
                      : `R$ ${formatCurrency(total)}`}
                </span>
              </div>

              {isSubscription && (
                <p className="text-xs text-muted-foreground mt-1">
                  {isAutoRenewSubscription && paymentMethod === "credit_card"
                    ? `Renova automaticamente a cada ${periodLabel} no cartão. Cancele quando quiser.`
                    : `Acesso por ${periodLabel === "mês" ? "1 mês" : `1 ${periodLabel}`}. Ao fim do período, renove para continuar.`}
                </p>
              )}

              {!isAutoRenewSubscription && paymentMethod === "credit_card" && installments > 1 && (
                <p className="text-xs text-muted-foreground mt-1">
                  *Valores parcelados possuem acréscimo ao mês.
                </p>
              )}
            </div>

            {/* Error message */}
            {error && (
              <div className="bg-destructive/10 border border-destructive/30 rounded-lg p-3 flex items-start gap-2">
                <AlertCircle className="h-4 w-4 text-destructive mt-0.5 shrink-0" />
                <p className="text-sm text-destructive">{error}</p>
              </div>
            )}

            {/* Buy button */}
            <button
              onClick={handleSubmit}
              disabled={isProcessing || (!isFree && !paymentMethod)}
              className="w-full bg-primary font-bold text-primary-foreground rounded-lg py-4 text-lg transition-opacity hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed uppercase tracking-wide"
              style={{ backgroundColor: primaryColor, color: primaryForeground }}
            >
              {isProcessing ? (
                <span className="flex items-center justify-center gap-2">
                  <Loader2 className="h-5 w-5 animate-spin" />
                  Processando...
                </span>
              ) : isFree ? (
                <span className="flex items-center justify-center gap-2">
                  <Gift className="h-5 w-5" />
                  Quero meu acesso grátis
                </span>
              ) : stripe ? "Continuar para o cartão" : (
                <>
                  {config.buttonText || "PAGAR"} R$ {formatCurrency(total)}
                </>
              )}
            </button>

            {/* Security badges */}
            {config.showSecurityBadges !== false && (
              <div className="flex items-center justify-center gap-4 text-muted-foreground text-xs">
                <div className="flex items-center gap-1">
                  <Shield className="h-4 w-4" />
                  <span>Compra segura</span>
                </div>
                <div className="flex items-center gap-1">
                  <Lock className="h-4 w-4" />
                  <span>Criptografia 2048 bits</span>
                </div>
              </div>
            )}

            {/* Guarantee */}
            {config.showGuarantee && (
              <div className="bg-primary/10 rounded-lg border border-primary/30 p-4">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-full bg-primary/15 flex items-center justify-center shrink-0">
                    <Shield className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <p className="font-medium text-primary text-sm">
                      Garantia de {config.guaranteeDays || 7} dias
                    </p>
                    <p className="text-primary text-xs">
                      Satisfação garantida ou seu dinheiro de volta
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Testimonials */}
            {config.showTestimonials && testimonials.length > 0 && (
              <div className="space-y-3 pt-4 border-t">
                <h3 className="font-medium text-foreground text-sm">O que nossos clientes dizem</h3>
                {testimonials.map((t) => (
                  <div key={t.id} className="bg-background rounded-lg p-4">
                    <div className="flex items-center gap-1 mb-2">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`h-3.5 w-3.5 ${
                            i < t.rating
                              ? "fill-yellow-400 text-yellow-400"
                              : "text-muted-foreground"
                          }`}
                        />
                      ))}
                    </div>
                    <p className="text-foreground italic text-sm">"{t.content}"</p>
                    <p className="font-medium mt-2 text-foreground text-sm">{t.name}</p>
                    <p className="text-xs text-muted-foreground">{t.role}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Bottom banners */}
            {banners
              .filter((b) => b.type === "bottom")
              .map((banner) => (
                <div
                  key={banner.id}
                  style={{ backgroundColor: banner.backgroundColor, color: banner.textColor }}
                  className="text-center py-2 px-4 rounded-lg text-sm font-medium"
                >
                  {banner.text}
                </div>
              ))}
          </div>

          {/* Footer */}
          <div className="border-t p-4 text-center space-y-1">
            <p className="text-xs text-muted-foreground">
              &copy; {new Date().getFullYear()} {legalName || company?.name || "estruturadigital"}. Todos os direitos reservados.
            </p>
            <p className="text-xs text-muted-foreground flex items-center justify-center gap-1">
              Pagamento 100% Seguro &bull; Powered by <span className="font-semibold">estruturadigital</span>
            </p>
            {(supportEmail || supportWhatsappLink) && (
              <div className="mt-4 space-y-2">
                <p className="text-xs text-muted-foreground font-medium">Precisa de ajuda?</p>
                <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-muted-foreground">
                  <span>Entre em contato:</span>
                  {supportEmail && (
                    <a
                      href={`mailto:${supportEmail}`}
                      className="flex items-center gap-1 hover:text-primary transition-colors"
                    >
                      <Mail className="h-3 w-3" />
                      Email
                    </a>
                  )}
                  {supportEmail && supportWhatsappLink && <span className="text-muted-foreground">|</span>}
                  {supportWhatsappLink && (
                    <a
                      href={supportWhatsappLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 hover:text-primary transition-colors"
                    >
                      <MessageCircle className="h-3 w-3" />
                      WhatsApp {project?.name || legalName || company?.name}
                    </a>
                  )}
                </div>
              </div>
            )}
            <p className="text-[11px] text-muted-foreground mt-4 leading-relaxed">
              Estou ciente de que o pagamento será processado em nome de{" "}
              <span className="font-medium">{legalName || company?.name || "Nome do Projeto"}</span>,{" "}
              concordo com os{" "}
              <a
                href={termsUrl ? (termsUrl.startsWith("http") ? termsUrl : `https://${termsUrl}`) : "#"}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline hover:text-primary/80"
              >
                Termos de Compra
              </a>{" "}
              e confirmo que li e entendi a{" "}
              <a
                href={privacyUrl ? (privacyUrl.startsWith("http") ? privacyUrl : `https://${privacyUrl}`) : "#"}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline hover:text-primary/80"
              >
                Política de Privacidade
              </a>
              .
            </p>
          </div>
        </div>
      </div>

      {/* Floating Buttons */}
      <div className="fixed bottom-0 left-0 right-0 p-4 pointer-events-none z-50 flex items-end justify-between">
        <div className="pointer-events-auto">
          {/* Floating WhatsApp (Left) */}
          {checkoutSettings.floatingWhatsappEnabled && supportWhatsappLink && (
            <a
              href={supportWhatsappLink}
              target="_blank"
              rel="noopener noreferrer"
              className="text-white p-3 rounded-full shadow-lg hover:bg-[#128C7E] transition-all hover:scale-110 flex items-center justify-center"
              style={{ backgroundColor: '#25D366' }}
              title="Falar no WhatsApp"
            >
              <MessageCircle className="h-6 w-6" />
            </a>
          )}
        </div>

        <div className="pointer-events-auto relative">
        </div>
      </div>
    </div>
  );
}
