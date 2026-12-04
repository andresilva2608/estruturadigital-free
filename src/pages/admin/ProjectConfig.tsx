import { PLATFORM_PALETTES } from "@/lib/platform";
import { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Save,
  Eye,
  Palette,
  Globe,
  Plug,
  Layout,
  Settings,
  Upload,
  Sun,
  Moon,
  Check,
  Info,
  Type,
  Image,
  Plus,
  Trash2,
  Webhook,
  Zap,
  Copy,
  ExternalLink,
  Wifi,
  WifiOff,
  Mail,
  MessageCircle,
  Database,
  X,
  ShoppingBag,
  Loader2,
  Headphones,
  HelpCircle,
  CreditCard,
  FileText,
  Send,
  BarChart2,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { useProject, useUpdateProject } from "@/hooks/useProjects";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { uploadsApi } from "@/lib/api/uploads";
import { projectsApi } from "@/lib/api/projects";

const googleFonts = [
  "Inter",
  "Poppins",
  "Roboto",
  "Open Sans",
  "Montserrat",
  "Lato",
  "Playfair Display",
  "Oswald",
  "Raleway",
  "Ubuntu",
  "Space Grotesk",
  "DM Sans",
  "Nunito",
  "Lora",
  "Source Sans Pro",
  "Fira Sans",
  "Alegreya Sans",
  "Source Serif Pro",
  "IBM Plex Sans",
  "PT Serif",
  "PT Sans",
  "Neuton",
  "Rubik",
];

interface Webhook {
  id: number;
  name: string;
  url: string;
  platform: string;
  enabled: boolean;
}

interface N8nFlow {
  id: number;
  name: string;
  webhookUrl: string;
  enabled: boolean;
}

interface InvoiceWebhook {
  url: string;
  token: string;
  enabled: boolean;
  events: {
    invoiceCreated: boolean;
    invoicePaid: boolean;
    invoiceCanceled: boolean;
  };
}

const defaultWebhookTemplates = [
  { name: "Automação de Email", platform: "email", description: "Enviar emails automáticos após eventos", icon: Mail },
  { name: "WhatsApp Bot", platform: "whatsapp", description: "Mensagens automáticas via WhatsApp", icon: MessageCircle },
  { name: "CRM Integration", platform: "crm", description: "Sincronizar leads com seu CRM", icon: Database },
];

export default function ProjectConfig() {
  const { id: projectId } = useParams<{ id: string }>();
  const { data: project, isLoading: projectLoading } = useProject(projectId || "");
  const updateProject = useUpdateProject();

  const [activeTab, setActiveTab] = useState("general");
  const [themeMode, setThemeMode] = useState<"light" | "dark">("light");

  // Controlled form state for general settings
  const [projectName, setProjectName] = useState("");
  const [projectSlug, setProjectSlug] = useState("");
  const [projectDescription, setProjectDescription] = useState("");
  const [projectActive, setProjectActive] = useState(true);
  const [razaoSocial, setRazaoSocial] = useState("");
  const [cnpj, setCnpj] = useState("");

  // Domain state
  const [appDomain, setAppDomain] = useState("");
  const [appDomainStatus, setAppDomainStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [appTestStatus, setAppTestStatus] = useState<"idle" | "testing" | "online" | "offline">("idle");
  const [payDomain, setPayDomain] = useState("");
  const [payDomainStatus, setPayDomainStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [payTestStatus, setPayTestStatus] = useState<"idle" | "testing" | "online" | "offline">("idle");

  // Webhooks state
  const [webhooks, setWebhooks] = useState<Webhook[]>([]);
  const [testingWebhookId, setTestingWebhookId] = useState<number | null>(null);

  // N8n flows state
  const [n8nFlows, setN8nFlows] = useState<N8nFlow[]>([]);

  // Invoice Webhook state
  const [invoiceWebhook, setInvoiceWebhook] = useState<InvoiceWebhook>({
    url: "",
    token: "",
    enabled: false,
    events: {
      invoiceCreated: true,
      invoicePaid: true,
      invoiceCanceled: true
    }
  });

  // Layout settings state
  const [vitrineStyle, setVitrineStyle] = useState("cards");
  const [cardSize, setCardSize] = useState("medium");
  const [lockedProductsDisplay, setLockedProductsDisplay] = useState("lock");
  const [ordering, setOrdering] = useState("manual");
  const [loginLayout, setLoginLayout] = useState("center");
  const [loginWelcomeText, setLoginWelcomeText] = useState("Bem-vindo de volta!");
  // Certificados: controla se o item aparece no menu da área do aluno
  const [enableCertificates, setEnableCertificates] = useState(true);

  // Vitrine section titles
  const [vitrineSectionTitles, setVitrineSectionTitles] = useState({
    continueWatching: "Continue de onde parou",
    myProducts: "Meus Produtos",
    showcase: "Vitrine - Disponíveis para você",
  });

  // Support/FAQ state
  interface FaqItem { question: string; answer: string; }
  const [faqItems, setFaqItems] = useState<FaqItem[]>([]);
  const [supportWhatsapp, setSupportWhatsapp] = useState("");
  const [supportEmail, setSupportEmail] = useState("");

  const [loginWhatsapp, setLoginWhatsapp] = useState("");
  const [loginWhatsappMessage, setLoginWhatsappMessage] = useState("");

  // Checkout legal/settings
  const [checkoutLegalName, setCheckoutLegalName] = useState("");
  const [checkoutTermsUrl, setCheckoutTermsUrl] = useState("");
  const [checkoutPrivacyUrl, setCheckoutPrivacyUrl] = useState("");
  const [checkoutWhatsapp, setCheckoutWhatsapp] = useState("");
  const [checkoutWhatsappMessage, setCheckoutWhatsappMessage] = useState("");
  const [checkoutEmail, setCheckoutEmail] = useState("");
  const [checkoutTermsContent, setCheckoutTermsContent] = useState("");
  const [checkoutPrivacyContent, setCheckoutPrivacyContent] = useState("");

  // Checkout floating buttons
  const [checkoutFloatingWhatsappEnabled, setCheckoutFloatingWhatsappEnabled] = useState(false);

  // Typography state
  const [titleFont, setTitleFont] = useState("Poppins");
  const [bodyFont, setBodyFont] = useState("Inter");

  // Populate form state from loaded project
  useEffect(() => {
    if (project) {
      setProjectName(project.name || "");
      setProjectSlug(project.slug || "");
      setProjectDescription(project.branding?.description || "");
      setProjectActive(project.status === "active");
      if ((project as any).razaoSocial) setRazaoSocial((project as any).razaoSocial);
      if ((project as any).cnpj) setCnpj((project as any).cnpj);
      if ((project as any).appDomain) setAppDomain((project as any).appDomain);
      if ((project as any).payDomain) setPayDomain((project as any).payDomain);
      if (project.theme?.primaryColor) {
        setColors((prev) => ({
          ...prev,
          light: { ...prev.light, primary: project.theme.primaryColor, secondary: project.theme.secondaryColor || prev.light.secondary },
        }));
      }
      if (project.theme?.fontFamily) setTitleFont(project.theme.fontFamily);

      // Load logo/favicon URLs
      if (project.theme?.logo) {
        setLogoLightUrl(project.theme.logo);
        setLogoLightPreview(project.theme.logo);
      }
      if ((project.theme as any)?.logoDark) {
        setLogoDarkUrl((project.theme as any).logoDark);
        setLogoDarkPreview((project.theme as any).logoDark);
      }
      if (project.theme?.favicon) {
        setFaviconUrl(project.theme.favicon);
        setFaviconPreview(project.theme.favicon);
      }
      if ((project.theme as any)?.appIcon) {
        setAppIconUrl((project.theme as any).appIcon);
        setAppIconPreview((project.theme as any).appIcon);
      }

      const banner = (project.theme as any)?.banner;
      if (banner) {
        if (banner.type) setBannerType(banner.type);
        if (banner.singleImage) {
          setBannerSingleUrl(banner.singleImage);
          setBannerSinglePreview(banner.singleImage);
        }
        if (banner.images) setBannerCarouselImages(banner.images);
        if (banner.videoUrl) setBannerVideoUrl(banner.videoUrl);
        if (typeof banner.autoplay === 'boolean') setBannerAutoplay(banner.autoplay);
        if (banner.interval) setBannerInterval(banner.interval);
        if (typeof banner.loop === 'boolean') setBannerLoop(banner.loop);
      }

      // Load Theme Gradients
      const t = (project as any).theme;
      if (t) {
        if (t.primaryGradient) setPrimaryGradient(t.primaryGradient);
        if (t.secondaryGradient) setSecondaryGradient(t.secondaryGradient);
      }

      // Load settings (layout, vitrine, webhooks, n8n, etc.)
      const s = (project as any).settings;
      setBrowserMetaMatching(s?.checkout?.browserMetaMatching === true);
      if (s) {
        if (s.vitrineStyle) setVitrineStyle(s.vitrineStyle);
        if (s.cardSize) setCardSize(s.cardSize);
        if (s.lockedProductsDisplay) setLockedProductsDisplay(s.lockedProductsDisplay);
        if (s.ordering) setOrdering(s.ordering);
        if (s.loginLayout) setLoginLayout(s.loginLayout);
        if (s.loginWelcomeText) setLoginWelcomeText(s.loginWelcomeText);
        if (s.vitrineSectionTitles) setVitrineSectionTitles(s.vitrineSectionTitles);
        if (typeof s.enableCertificates === "boolean") setEnableCertificates(s.enableCertificates);
        if (s.bodyFont) setBodyFont(s.bodyFont);
        if (s.colors) setColors(s.colors);
        if (s.webhooks) setWebhooks(s.webhooks);
        if (s.n8nFlows) setN8nFlows(s.n8nFlows);
        if (s.invoiceWebhook) setInvoiceWebhook(s.invoiceWebhook);
        if (s.loginBgUrl) { setLoginBgUrl(s.loginBgUrl); setLoginBgPreview(s.loginBgUrl); }
        if (s.fbPixelId) setFbPixelId(s.fbPixelId);
        setFbAccessToken(typeof s.fbAccessToken === "string" ? s.fbAccessToken : "");
        if (typeof s.enableLdu === 'boolean') setEnableLdu(s.enableLdu);
        if (s.gaId) setGaId(s.gaId);
        if (s.gtmId) setGtmId(s.gtmId as string);
        if (s.hotjarId) setHotjarId(s.hotjarId as string);
        if (s.clarityId) setClarityId(s.clarityId as string);
        if (s.tiktokPixelId) setTiktokPixelId(s.tiktokPixelId as string);
        if (s.kwaiPixelId) setKwaiPixelId(s.kwaiPixelId as string);
        if (s.support) {
          if (s.support.faq) setFaqItems(s.support.faq);
          if (s.support.whatsapp) setSupportWhatsapp(s.support.whatsapp);
          if (s.support.email) setSupportEmail(s.support.email);
        }
        if (s.loginSupport) {
          if (s.loginSupport.whatsapp) setLoginWhatsapp(s.loginSupport.whatsapp);
          if (s.loginSupport.whatsappMessage) setLoginWhatsappMessage(s.loginSupport.whatsappMessage);
        }
        if (s.checkout) {
          if (s.checkout.legalName) setCheckoutLegalName(s.checkout.legalName);
          if (s.checkout.termsUrl) setCheckoutTermsUrl(s.checkout.termsUrl);
          if (s.checkout.privacyUrl) setCheckoutPrivacyUrl(s.checkout.privacyUrl);
          if (s.checkout.whatsapp) setCheckoutWhatsapp(s.checkout.whatsapp);
          if (s.checkout.whatsappMessage) setCheckoutWhatsappMessage(s.checkout.whatsappMessage);
          if (s.checkout.email) setCheckoutEmail(s.checkout.email);
          if (s.checkout.termsContent) setCheckoutTermsContent(s.checkout.termsContent);
          if (s.checkout.privacyContent) setCheckoutPrivacyContent(s.checkout.privacyContent);
          if (typeof s.checkout.floatingWhatsappEnabled === 'boolean') setCheckoutFloatingWhatsappEnabled(s.checkout.floatingWhatsappEnabled);
          if (s.checkout.pixelEvents) setPixelEvents({
            viewContent: s.checkout.pixelEvents.viewContent ?? true,
            initiateCheckout: s.checkout.pixelEvents.initiateCheckout ?? true,
            initiateCheckoutTiming: s.checkout.pixelEvents.initiateCheckoutTiming ?? 'on_interaction',
            addPaymentInfo: s.checkout.pixelEvents.addPaymentInfo ?? true,
            purchase: s.checkout.pixelEvents.purchase ?? true,
            placeAnOrder: s.checkout.pixelEvents.placeAnOrder ?? true,
          });
        }
      }
    }
  }, [project]);

  // Load Google Fonts dynamically
  useEffect(() => {
    // Load title font
    const titleLinkId = 'google-font-title';
    let titleLink = document.getElementById(titleLinkId) as HTMLLinkElement;
    if (!titleLink) {
      titleLink = document.createElement('link');
      titleLink.id = titleLinkId;
      titleLink.rel = 'stylesheet';
      document.head.appendChild(titleLink);
    }
    titleLink.href = `https://fonts.googleapis.com/css2?family=${titleFont.replace(/ /g, '+')}:wght@400;500;600;700&display=swap`;

    // Load body font
    const bodyLinkId = 'google-font-body';
    let bodyLink = document.getElementById(bodyLinkId) as HTMLLinkElement;
    if (!bodyLink) {
      bodyLink = document.createElement('link');
      bodyLink.id = bodyLinkId;
      bodyLink.rel = 'stylesheet';
      document.head.appendChild(bodyLink);
    }
    bodyLink.href = `https://fonts.googleapis.com/css2?family=${bodyFont.replace(/ /g, '+')}:wght@400;500;600&display=swap`;
  }, [titleFont, bodyFont]);

  // Pixel events config state
  const [pixelEvents, setPixelEvents] = useState<{
    viewContent: boolean;
    initiateCheckout: boolean;
    initiateCheckoutTiming: 'on_load' | 'on_interaction';
    addPaymentInfo: boolean;
    purchase: boolean;
    placeAnOrder: boolean;
  }>({
    viewContent: true,
    initiateCheckout: true,
    initiateCheckoutTiming: 'on_interaction',
    addPaymentInfo: true,
    purchase: true,
    placeAnOrder: true,
  });

  // Analytics/tracking state
  const [fbPixelId, setFbPixelId] = useState("");
  const [fbAccessToken, setFbAccessToken] = useState("");
  const [enableLdu, setEnableLdu] = useState(false);
  const [browserMetaMatching, setBrowserMetaMatching] = useState(false);
  const [gaId, setGaId] = useState("");
  const [gtmId, setGtmId] = useState("");
  const [hotjarId, setHotjarId] = useState("");
  const [clarityId, setClarityId] = useState("");
  const [tiktokPixelId, setTiktokPixelId] = useState("");
  const [kwaiPixelId, setKwaiPixelId] = useState("");

  // Image upload refs and states
  const logoLightRef = useRef<HTMLInputElement>(null);
  const logoDarkRef = useRef<HTMLInputElement>(null);
  const faviconRef = useRef<HTMLInputElement>(null);
  const appIconRef = useRef<HTMLInputElement>(null);
  const loginBgRef = useRef<HTMLInputElement>(null);
  const bannerSingleRef = useRef<HTMLInputElement>(null);

  const [logoLightPreview, setLogoLightPreview] = useState<string | null>(null);
  const [logoDarkPreview, setLogoDarkPreview] = useState<string | null>(null);
  const [faviconPreview, setFaviconPreview] = useState<string | null>(null);
  const [appIconPreview, setAppIconPreview] = useState<string | null>(null);
  const [loginBgPreview, setLoginBgPreview] = useState<string | null>(null);
  const [bannerSinglePreview, setBannerSinglePreview] = useState<string | null>(null);

  // Persisted image URLs (from backend)
  const [logoLightUrl, setLogoLightUrl] = useState<string | null>(null);
  const [logoDarkUrl, setLogoDarkUrl] = useState<string | null>(null);
  const [faviconUrl, setFaviconUrl] = useState<string | null>(null);
  const [appIconUrl, setAppIconUrl] = useState<string | null>(null);
  const [loginBgUrl, setLoginBgUrl] = useState<string | null>(null);
  const [bannerSingleUrl, setBannerSingleUrl] = useState<string | null>(null);

  // Banner configuration state
  const [bannerType, setBannerType] = useState<'image' | 'carousel' | 'video'>('image');
  const [bannerCarouselImages, setBannerCarouselImages] = useState<string[]>([]);
  const [bannerVideoUrl, setBannerVideoUrl] = useState('');
  const [bannerAutoplay, setBannerAutoplay] = useState(true);
  const [bannerLoop, setBannerLoop] = useState(true);
  const [bannerInterval, setBannerInterval] = useState(5);
  
  // Gradients
  const [primaryGradient, setPrimaryGradient] = useState("");
  const [secondaryGradient, setSecondaryGradient] = useState("");

  const [isUploading, setIsUploading] = useState(false);

  const handleImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    setPreview: (url: string | null) => void,
    setUrl: (url: string | null) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    // Show preview immediately
    const previewUrl = URL.createObjectURL(file);
    setPreview(previewUrl);
    // Upload to backend
    try {
      setIsUploading(true);
      const result = await uploadsApi.uploadFile(file, 'general');
      setUrl(result.downloadUrl);
      toast.success("Imagem enviada com sucesso!");
    } catch (error) {
      console.error('Image upload error:', error);
      toast.error("Erro ao enviar imagem. Tente novamente.");
      setPreview(null);
    } finally {
      setIsUploading(false);
    }
  };

  const [colors, setColors] = useState(PLATFORM_PALETTES);

  const handleSaveAppDomain = () => {
    if (!projectId) return;
    setAppDomainStatus("saving");
    updateProject.mutate(
      { id: projectId, data: { appDomain: appDomain.trim() || undefined } as any },
      {
        onSuccess: () => setAppDomainStatus("saved"),
        onError: () => setAppDomainStatus("error"),
      }
    );
  };

  const handleSavePayDomain = () => {
    if (!projectId) return;
    setPayDomainStatus("saving");
    updateProject.mutate(
      { id: projectId, data: { payDomain: payDomain.trim() || undefined } as any },
      {
        onSuccess: () => setPayDomainStatus("saved"),
        onError: () => setPayDomainStatus("error"),
      }
    );
  };

  const testDomainConnection = async (
    url: string,
    setStatus: (s: "idle" | "testing" | "online" | "offline") => void
  ) => {
    setStatus("testing");
    try {
      await fetch(url, { mode: "no-cors", signal: AbortSignal.timeout(8000) });
      setStatus("online");
    } catch {
      setStatus("offline");
    }
  };

  const handleAddWebhook = () => {
    const newWebhook: Webhook = {
      id: Date.now(),
      name: `Webhook ${webhooks.length + 1}`,
      url: "",
      platform: "custom",
      enabled: true
    };
    setWebhooks([...webhooks, newWebhook]);
    toast.success("Webhook adicionado!");
  };

  const handleAddWebhookFromTemplate = (template: typeof defaultWebhookTemplates[0]) => {
    const newWebhook: Webhook = {
      id: Date.now(),
      name: template.name,
      url: "",
      platform: template.platform,
      enabled: true
    };
    setWebhooks([...webhooks, newWebhook]);
    toast.success(`${template.name} adicionado!`);
  };

  const handleRemoveWebhook = (id: number) => {
    setWebhooks(webhooks.filter(w => w.id !== id));
    toast.success("Webhook removido");
  };

  const handleUpdateWebhook = (id: number, field: keyof Webhook, value: string | boolean) => {
    setWebhooks(webhooks.map(w => w.id === id ? { ...w, [field]: value } : w));
  };

  const handleTestWebhook = async (webhook: Webhook) => {
    const url = webhook.url.trim();
    if (!url) {
      toast.error("Configure a URL do webhook primeiro");
      return;
    }

    try {
      const parsedUrl = new URL(url);
      if (!['http:', 'https:'].includes(parsedUrl.protocol)) throw new Error('invalid protocol');
    } catch {
      toast.error("Informe uma URL HTTP ou HTTPS válida");
      return;
    }

    setTestingWebhookId(webhook.id);
    const toastId = toast.loading(`Testando ${webhook.name || 'webhook'}...`);

    try {
      const result = await projectsApi.testWebhook(projectId || "", {
        url,
        name: webhook.name,
        platform: webhook.platform,
      });

      if (result.validationMode === 'reachability' && result.success) {
        toast.info(
          `A URL da DIGISAN está acessível (${result.statusCode}) em ${result.latencyMs} ms. Valide a emissão com uma venda de teste.`,
          { id: toastId, duration: 8000 }
        );
      } else if (result.validationMode === 'reachability') {
        toast.error(
          `A DIGISAN respondeu com HTTP ${result.statusCode}. Tente novamente ou verifique a URL configurada.`,
          { id: toastId, duration: 8000 }
        );
      } else if (result.success) {
        toast.success(`Integração testada com sucesso (${result.statusCode}) em ${result.latencyMs} ms.`, { id: toastId });
      } else if (result.reachable) {
        toast.warning(
          `A API respondeu com HTTP ${result.statusCode} em ${result.latencyMs} ms, mas recusou o evento de teste.`,
          { id: toastId, duration: 7000 }
        );
      } else {
        toast.error(result.error || "Não foi possível conectar ao webhook.", { id: toastId, duration: 7000 });
      }
    } catch (error: unknown) {
      const apiError = error as { response?: { data?: { error?: string } }; message?: string };
      const message = apiError.response?.data?.error || apiError.message || "Falha ao testar a integração";
      toast.error(message, { id: toastId, duration: 7000 });
    } finally {
      setTestingWebhookId(null);
    }
  };

  const handleAddN8nFlow = () => {
    const newFlow: N8nFlow = {
      id: Date.now(),
      name: `Fluxo ${n8nFlows.length + 1}`,
      webhookUrl: "",
      enabled: true
    };
    setN8nFlows([...n8nFlows, newFlow]);
    toast.success("Automação N8n adicionada!");
  };

  const handleRemoveN8nFlow = (id: number) => {
    setN8nFlows(n8nFlows.filter(f => f.id !== id));
    toast.success("Automação removida");
  };

  const handleUpdateN8nFlow = (id: number, field: keyof N8nFlow, value: string | boolean) => {
    setN8nFlows(n8nFlows.map(f => f.id === id ? { ...f, [field]: value } : f));
  };

  const handleTestInvoiceWebhook = async () => {
    if (!invoiceWebhook.url) {
      toast.error("Configure a URL do webhook primeiro");
      return;
    }

    const toastId = toast.loading("Testando webhook...");
    try {
      const response = await fetch(invoiceWebhook.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(invoiceWebhook.token ? { 'Authorization': `Bearer ${invoiceWebhook.token}` } : {})
        },
        body: JSON.stringify({
          event: 'test_event',
          timestamp: new Date().toISOString(),
          data: {
            message: "Este é um teste de integração de Notas Fiscais",
            project: projectName
          }
        })
      });

      if (response.ok) {
        toast.success("Webhook testado com sucesso!", { id: toastId });
      } else {
        throw new Error(`Status: ${response.status}`);
      }
    } catch (error) {
      console.error("Webhook test error:", error);
      toast.error("Falha ao testar webhook. Verifique a URL e tente novamente.", { id: toastId });
    }
  };

  const handleSave = () => {
    if (!projectId) return;
    updateProject.mutate({
      id: projectId,
      data: {
        name: projectName,
        slug: projectSlug,
        status: projectActive ? "active" : "draft",
        razaoSocial: razaoSocial || undefined,
        cnpj: cnpj || undefined,
        theme: {
          primaryColor: colors.light.primary,
          secondaryColor: colors.light.secondary,
          primaryGradient: primaryGradient || undefined,
          secondaryGradient: secondaryGradient || undefined,
          fontFamily: titleFont,
          logo: logoLightUrl,
          logoDark: logoDarkUrl,
          favicon: faviconUrl,
          appIcon: appIconUrl,
          banner: {
            type: bannerType,
            singleImage: bannerType === 'image' ? bannerSingleUrl : undefined,
            images: bannerType === 'carousel' ? bannerCarouselImages : undefined,
            videoUrl: bannerType === 'video' ? bannerVideoUrl : undefined,
            autoplay: bannerAutoplay,
            loop: bannerLoop,
            interval: bannerInterval,
          },
        } as any,
        branding: {
          name: projectName,
          description: projectDescription,
        },
        settings: {
          vitrineStyle,
          cardSize,
          lockedProductsDisplay,
          ordering,
          loginLayout,
          loginWelcomeText: loginWelcomeText || undefined,
          vitrineSectionTitles,
          enableCertificates,
          bodyFont,
          colors,
          webhooks,
          n8nFlows,
          invoiceWebhook,
          loginBgUrl: loginBgUrl || undefined,
          fbPixelId,
          fbAccessToken,
          enableLdu,
          gaId,
          gtmId,
          hotjarId,
          clarityId,
          tiktokPixelId,
          kwaiPixelId,
          support: {
            faq: faqItems,
            whatsapp: supportWhatsapp,
            email: supportEmail,
          },
          loginSupport: {
            whatsapp: loginWhatsapp || undefined,
            whatsappMessage: loginWhatsappMessage || undefined,
          },
          checkout: {
            legalName: checkoutLegalName || undefined,
            termsUrl: checkoutTermsUrl || undefined,
            privacyUrl: checkoutPrivacyUrl || undefined,
            whatsapp: checkoutWhatsapp || undefined,
            whatsappMessage: checkoutWhatsappMessage || undefined,
            email: checkoutEmail || undefined,
            termsContent: checkoutTermsContent || undefined,
            privacyContent: checkoutPrivacyContent || undefined,
            floatingWhatsappEnabled: checkoutFloatingWhatsappEnabled,
            pixelEvents,
            browserMetaMatching,
          },
        },
      },
    });
  };

  const handleOpenPreview = () => {
    const slug = projectSlug || (project as any)?.slug;
    const qs = slug ? `?slug=${encodeURIComponent(slug)}&preview=true&t=${Date.now()}` : `?preview=true&t=${Date.now()}`;
    window.open(`/student/login${qs}`, '_blank');
    toast.info("Abrindo prévia da tela de login...");
  };

  if (projectLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Carregando configurações do projeto...</p>
        </div>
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
          <Link to="/admin/projects">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div>
            <h1 className="font-display text-3xl font-bold">Configurar Projeto</h1>
            <p className="text-muted-foreground">{projectName || "Carregando..."}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" className="gap-2" onClick={handleOpenPreview}>
            <Eye className="h-4 w-4" />
            Prévia
          </Button>
          <Button className="gap-2" onClick={handleSave} disabled={updateProject.isPending || isUploading}>
            {updateProject.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Salvar Alterações
          </Button>
        </div>
      </motion.div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="bg-muted/50 p-1 grid grid-cols-8 w-full lg:w-auto lg:inline-grid">
          <TabsTrigger value="general" className="gap-2">
            <Settings className="h-4 w-4" />
            <span className="hidden sm:inline">Geral</span>
          </TabsTrigger>
          <TabsTrigger value="theme" className="gap-2">
            <Palette className="h-4 w-4" />
            <span className="hidden sm:inline">Tema</span>
          </TabsTrigger>
          <TabsTrigger value="vitrine" className="gap-2">
            <ShoppingBag className="h-4 w-4" />
            <span className="hidden sm:inline">Vitrine</span>
          </TabsTrigger>
          <TabsTrigger value="layout" className="gap-2">
            <Layout className="h-4 w-4" />
            <span className="hidden sm:inline">Layout</span>
          </TabsTrigger>
          <TabsTrigger value="domain" className="gap-2">
            <Globe className="h-4 w-4" />
            <span className="hidden sm:inline">Domínio</span>
          </TabsTrigger>
          <TabsTrigger value="checkout" className="gap-2">
            <CreditCard className="h-4 w-4" />
            <span className="hidden sm:inline">Checkout</span>
          </TabsTrigger>
          <TabsTrigger value="support" className="gap-2">
            <Headphones className="h-4 w-4" />
            <span className="hidden sm:inline">Suporte</span>
          </TabsTrigger>
          <TabsTrigger value="integrations" className="gap-2">
            <Plug className="h-4 w-4" />
            <span className="hidden sm:inline">Integrações</span>
          </TabsTrigger>
        </TabsList>

        {/* General Tab */}
        <TabsContent value="general">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="border-border bg-card">
              <CardHeader>
                <CardTitle className="font-display">Informações Básicas</CardTitle>
                <CardDescription>Configure as informações do projeto.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-2">
                  <Label htmlFor="name">Nome do Projeto</Label>
                  <Input id="name" value={projectName} onChange={(e) => setProjectName(e.target.value)} />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="slug">Slug (URL)</Label>
                  <div className="flex">
                    <span className="inline-flex items-center px-3 rounded-l-md border border-r-0 border-border bg-muted text-sm text-muted-foreground whitespace-nowrap">
                      localhost/p/
                    </span>
                    <Input
                      id="slug"
                      value={projectSlug}
                      onChange={(e) => setProjectSlug(e.target.value)}
                      className="rounded-l-none"
                    />
                  </div>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="description">Descrição</Label>
                  <Textarea
                    id="description"
                    value={projectDescription}
                    onChange={(e) => setProjectDescription(e.target.value)}
                    rows={3}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="razaoSocial">Razão Social</Label>
                    <Input
                      id="razaoSocial"
                      placeholder="Empresa Ltda"
                      value={razaoSocial}
                      onChange={(e) => setRazaoSocial(e.target.value)}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="cnpj">CNPJ</Label>
                    <Input
                      id="cnpj"
                      placeholder="00.000.000/0000-00"
                      value={cnpj}
                      onChange={(e) => setCnpj(e.target.value)}
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Status do Projeto</Label>
                    <p className="text-sm text-muted-foreground">Projeto visível para clientes</p>
                  </div>
                  <Switch checked={projectActive} onCheckedChange={setProjectActive} />
                </div>
              </CardContent>
            </Card>

            <Card className="border-border bg-card">
              <CardHeader>
                <CardTitle className="font-display">Logos e Imagens</CardTitle>
                <CardDescription>Configure as imagens do projeto.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid gap-4">
                  <div>
                    <Label>Logo Modo Claro</Label>
                    <input
                      type="file"
                      ref={logoLightRef}
                      className="hidden"
                      accept="image/*"
                      onChange={(e) => handleImageUpload(e, setLogoLightPreview, setLogoLightUrl)}
                    />
                    <div className="mt-2 flex items-center gap-4">
                      <div className="h-16 w-32 rounded-lg border border-dashed border-border bg-white flex items-center justify-center overflow-hidden relative">
                        {logoLightPreview ? (
                          <>
                            <img src={logoLightPreview} alt="Logo Claro" className="h-full w-full object-contain" />
                            <button
                              onClick={() => { setLogoLightPreview(null); setLogoLightUrl(null); }}
                              className="absolute top-1 right-1 h-5 w-5 rounded-full bg-destructive text-white flex items-center justify-center"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </>
                        ) : (
                          <Image className="h-6 w-6 text-muted-foreground" />
                        )}
                      </div>
                      <Button variant="outline" size="sm" className="gap-2" onClick={() => logoLightRef.current?.click()}>
                        <Upload className="h-4 w-4" />
                        Upload
                      </Button>
                    </div>
                  </div>
                  <div>
                    <Label>Logo Modo Escuro</Label>
                    <input
                      type="file"
                      ref={logoDarkRef}
                      className="hidden"
                      accept="image/*"
                      onChange={(e) => handleImageUpload(e, setLogoDarkPreview, setLogoDarkUrl)}
                    />
                    <div className="mt-2 flex items-center gap-4">
                      <div className="h-16 w-32 rounded-lg border border-dashed border-border bg-slate-900 flex items-center justify-center overflow-hidden relative">
                        {logoDarkPreview ? (
                          <>
                            <img src={logoDarkPreview} alt="Logo Escuro" className="h-full w-full object-contain" />
                            <button
                              onClick={() => { setLogoDarkPreview(null); setLogoDarkUrl(null); }}
                              className="absolute top-1 right-1 h-5 w-5 rounded-full bg-destructive text-white flex items-center justify-center"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </>
                        ) : (
                          <Image className="h-6 w-6 text-muted-foreground" />
                        )}
                      </div>
                      <Button variant="outline" size="sm" className="gap-2" onClick={() => logoDarkRef.current?.click()}>
                        <Upload className="h-4 w-4" />
                        Upload
                      </Button>
                    </div>
                  </div>
                  <div>
                    <Label>Favicon</Label>
                    <input
                      type="file"
                      ref={faviconRef}
                      className="hidden"
                      accept="image/*"
                      onChange={(e) => handleImageUpload(e, setFaviconPreview, setFaviconUrl)}
                    />
                    <div className="mt-2 flex items-center gap-4">
                      <div className="h-10 w-10 rounded-lg border border-dashed border-border flex items-center justify-center overflow-hidden relative">
                        {faviconPreview ? (
                          <>
                            <img src={faviconPreview} alt="Favicon" className="h-full w-full object-contain" />
                            <button
                              onClick={() => { setFaviconPreview(null); setFaviconUrl(null); }}
                              className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-destructive text-white flex items-center justify-center"
                            >
                              <X className="h-2 w-2" />
                            </button>
                          </>
                        ) : (
                          <Image className="h-4 w-4 text-muted-foreground" />
                        )}
                      </div>
                      <Button variant="outline" size="sm" className="gap-2" onClick={() => faviconRef.current?.click()}>
                        <Upload className="h-4 w-4" />
                        Upload
                      </Button>
                      <span className="text-xs text-muted-foreground">32x32px</span>
                    </div>
                  </div>
                  <div>
                    <Label>Ícone do App (PWA)</Label>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Usado quando o aluno instala o app na tela inicial do celular. PNG quadrado, mínimo <strong>512×512px</strong> (recomendado 512×512 ou 1024×1024).
                    </p>
                    <input
                      type="file"
                      ref={appIconRef}
                      className="hidden"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => handleImageUpload(e, setAppIconPreview, setAppIconUrl)}
                    />
                    <div className="mt-2 flex items-center gap-4">
                      <div className="h-16 w-16 rounded-2xl border border-dashed border-border flex items-center justify-center overflow-hidden relative bg-muted">
                        {appIconPreview ? (
                          <>
                            <img src={appIconPreview} alt="Ícone do App" className="h-full w-full object-cover" />
                            <button
                              onClick={() => { setAppIconPreview(null); setAppIconUrl(null); }}
                              className="absolute top-0.5 right-0.5 h-5 w-5 rounded-full bg-destructive text-white flex items-center justify-center"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </>
                        ) : (
                          <Image className="h-6 w-6 text-muted-foreground" />
                        )}
                      </div>
                      <div className="flex flex-col gap-2">
                        <Button variant="outline" size="sm" className="gap-2" onClick={() => appIconRef.current?.click()}>
                          <Upload className="h-4 w-4" />
                          Upload
                        </Button>
                        <span className="text-xs text-muted-foreground">PNG · 512×512px mín.</span>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Banner Configuration */}
            <Card className="border-border bg-card">
              <CardHeader>
                <CardTitle className="font-display">Banner da Área de Membros</CardTitle>
                <CardDescription>Configure o banner exibido no topo da área do aluno.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-4">
                  {/* Banner Type Selection */}
                  <div>
                    <Label>Tipo de Banner</Label>
                    <Select value={bannerType} onValueChange={(value: any) => setBannerType(value)}>
                      <SelectTrigger className="mt-2">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="image">Imagem Única</SelectItem>
                        <SelectItem value="carousel">Carrossel de Imagens</SelectItem>
                        <SelectItem value="video">Vídeo (YouTube/Vimeo)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Single Image Banner */}
                  {bannerType === 'image' && (
                    <div>
                      <Label>Imagem do Banner</Label>
                      <input
                        type="file"
                        ref={bannerSingleRef}
                        className="hidden"
                        accept="image/*"
                        onChange={(e) => handleImageUpload(e, setBannerSinglePreview, setBannerSingleUrl)}
                      />
                      <div className="mt-2 space-y-2">
                        {bannerSinglePreview && (
                          <div className="relative aspect-[21/9] rounded-lg border overflow-hidden">
                            <img src={bannerSinglePreview} alt="Banner" className="w-full h-full object-cover" />
                            <button
                              onClick={() => { setBannerSinglePreview(null); setBannerSingleUrl(null); }}
                              className="absolute top-2 right-2 h-6 w-6 rounded-full bg-destructive text-white flex items-center justify-center"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        )}
                        <Button variant="outline" size="sm" className="gap-2" onClick={() => bannerSingleRef.current?.click()}>
                          <Upload className="h-4 w-4" />
                          {bannerSinglePreview ? 'Trocar Imagem' : 'Upload Imagem'}
                        </Button>
                        <p className="text-xs text-muted-foreground">Recomendado: 1920x820px (proporção 21:9)</p>
                      </div>
                    </div>
                  )}

                  {/* Carousel Banner */}
                  {bannerType === 'carousel' && (
                    <div className="space-y-4">
                      <div>
                        <Label>URLs das Imagens do Carrossel</Label>
                        <p className="text-xs text-muted-foreground mb-2">Adicione uma URL por linha</p>
                        <Textarea
                          placeholder="https://exemplo.com/imagem1.jpg&#10;https://exemplo.com/imagem2.jpg"
                          value={bannerCarouselImages.join('\n')}
                          onChange={(e) => setBannerCarouselImages(e.target.value.split('\n').filter(url => url.trim()))}
                          rows={4}
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="flex items-center justify-between">
                          <Label>Auto-play</Label>
                          <Switch checked={bannerAutoplay} onCheckedChange={setBannerAutoplay} />
                        </div>
                        <div>
                          <Label>Intervalo (segundos)</Label>
                          <Input
                            type="number"
                            min="3"
                            max="30"
                            value={bannerInterval}
                            onChange={(e) => setBannerInterval(Number(e.target.value))}
                            className="mt-1"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {bannerType === 'video' && (
                    <div className="space-y-4">
                      <div>
                        <Label>URL do Vídeo</Label>
                        <Input
                          placeholder="https://www.youtube.com/watch?v=..."
                          value={bannerVideoUrl}
                          onChange={(e) => setBannerVideoUrl(e.target.value)}
                          className="mt-2"
                        />
                        <p className="text-xs text-muted-foreground mt-1">
                          Suporta YouTube, Vimeo ou links diretos de vídeo
                        </p>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="flex items-center justify-between">
                          <Label>Auto-play</Label>
                          <Switch checked={bannerAutoplay} onCheckedChange={setBannerAutoplay} />
                        </div>
                        <div className="flex items-center justify-between">
                          <Label>Loop</Label>
                          <Switch checked={bannerLoop} onCheckedChange={setBannerLoop} />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Floating Buttons Config */}
            <Card className="border-border bg-card lg:col-span-2">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <MessageCircle className="h-5 w-5 text-primary" />
                  <div>
                    <CardTitle className="font-display">Botões Flutuantes</CardTitle>
                    <CardDescription>
                      Configure os botões de ação rápida que aparecem no checkout.
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="grid gap-6 md:grid-cols-2">
                {/* WhatsApp Floating Button */}
                <div className="space-y-4 p-4 rounded-lg border bg-muted/30">
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label className="text-base">WhatsApp Flutuante</Label>
                      <p className="text-xs text-muted-foreground">
                        Ícone fixo no canto inferior esquerdo.
                      </p>
                    </div>
                    <Switch
                      checked={checkoutFloatingWhatsappEnabled}
                      onCheckedChange={setCheckoutFloatingWhatsappEnabled}
                    />
                  </div>
                  {checkoutFloatingWhatsappEnabled && (
                    <div className="text-xs text-muted-foreground bg-blue-50 text-blue-700 p-2 rounded flex items-start gap-2">
                      <Info className="h-4 w-4 mt-0.5 flex-shrink-0" />
                      Usa o número de WhatsApp configurado acima.
                    </div>
                  )}
                </div>

              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Theme Tab */}
        <TabsContent value="theme">
          <div className="space-y-6">
            {/* Theme Mode Toggle */}
            <Card className="border-border bg-card">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="font-display">Paleta de Cores</CardTitle>
                    <CardDescription>Personalize as cores do seu projeto.</CardDescription>
                  </div>
                  <div className="flex items-center gap-2 p-1 bg-muted rounded-lg">
                    <Button
                      variant={themeMode === "light" ? "default" : "ghost"}
                      size="sm"
                      className="gap-2"
                      onClick={() => setThemeMode("light")}
                    >
                      <Sun className="h-4 w-4" />
                      Claro
                    </Button>
                    <Button
                      variant={themeMode === "dark" ? "default" : "ghost"}
                      size="sm"
                      className="gap-2"
                      onClick={() => setThemeMode("dark")}
                    >
                      <Moon className="h-4 w-4" />
                      Escuro
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid gap-6 md:grid-cols-5">
                  {Object.entries(colors[themeMode]).map(([key, value]) => {
                    const labelMap: Record<string, string> = {
                      primary: "Primária",
                      secondary: "Secundária",
                      background: "Fundo",
                      foreground: "Texto",
                      card: "Card",
                    };
                    const label = labelMap[key] || key;
                    return (
                    <div key={key} className="space-y-2">
                      <Label>{label}</Label>
                      <div className="flex items-center gap-2">
                        <div className="relative">
                          <input
                            type="color"
                            value={value}
                            onChange={(e) =>
                              setColors({
                                ...colors,
                                [themeMode]: { ...colors[themeMode], [key]: e.target.value },
                              })
                            }
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                          />
                          <div
                            className="h-10 w-10 rounded-lg border border-border cursor-pointer shadow-sm"
                            style={{ backgroundColor: value }}
                          />
                        </div>
                        <Input
                          value={value}
                          onChange={(e) =>
                            setColors({
                              ...colors,
                              [themeMode]: { ...colors[themeMode], [key]: e.target.value },
                            })
                          }
                          className="font-mono text-sm uppercase"
                        />
                      </div>
                    </div>
                    );
                  })}
                </div>

                {/* Gradients */}
                <div className="grid gap-6 md:grid-cols-2 mt-6 pt-6 border-t border-border">
                  <div className="space-y-2">
                    <Label>Gradiente Primário</Label>
                    <p className="text-xs text-muted-foreground">Escolha as cores inicial e final do degradê.</p>
                    
                    <div className="flex gap-4 items-center">
                      {/* Gradient Preview */}
                      <div 
                        className="h-12 w-full rounded-lg border border-border flex-1" 
                        style={{ background: primaryGradient || `linear-gradient(135deg, ${colors.light.primary} 0%, ${colors.light.secondary} 100%)` }} 
                      />
                      
                      {/* Reset Button */}
                      <Button 
                        variant="outline" 
                        size="icon"
                        onClick={() => setPrimaryGradient("")}
                        title="Restaurar Padrão"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>

                    <div className="flex gap-2">
                      <div className="flex-1 space-y-1">
                        <Label className="text-xs">Cor Inicial</Label>
                        <div className="flex gap-2">
                          <div className="relative h-9 w-9 rounded-md border overflow-hidden">
                            <input 
                              type="color" 
                              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                              onChange={(e) => {
                                const start = e.target.value;
                                const end = primaryGradient ? primaryGradient.split(',')[2].trim().split(' ')[0] : colors.light.secondary;
                                setPrimaryGradient(`linear-gradient(135deg, ${start} 0%, ${end} 100%)`);
                              }}
                            />
                            <div className="w-full h-full" style={{ backgroundColor: primaryGradient ? primaryGradient.split(',')[1].trim().split(' ')[0] : colors.light.primary }} />
                          </div>
                          <Input 
                            value={primaryGradient ? primaryGradient.split(',')[1].trim().split(' ')[0] : colors.light.primary}
                            className="flex-1 font-mono text-xs"
                            readOnly
                          />
                        </div>
                      </div>
                      <div className="flex-1 space-y-1">
                        <Label className="text-xs">Cor Final</Label>
                        <div className="flex gap-2">
                          <div className="relative h-9 w-9 rounded-md border overflow-hidden">
                            <input 
                              type="color" 
                              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                              onChange={(e) => {
                                const start = primaryGradient ? primaryGradient.split(',')[1].trim().split(' ')[0] : colors.light.primary;
                                const end = e.target.value;
                                setPrimaryGradient(`linear-gradient(135deg, ${start} 0%, ${end} 100%)`);
                              }}
                            />
                            <div className="w-full h-full" style={{ backgroundColor: primaryGradient ? primaryGradient.split(',')[2].trim().split(' ')[0] : colors.light.secondary }} />
                          </div>
                          <Input 
                            value={primaryGradient ? primaryGradient.split(',')[2].trim().split(' ')[0] : colors.light.secondary}
                            className="flex-1 font-mono text-xs"
                            readOnly
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Gradiente Secundário (Glow)</Label>
                    <p className="text-xs text-muted-foreground">Usado em efeitos de brilho e destaque.</p>
                    
                    <div className="flex gap-4 items-center">
                      {/* Gradient Preview */}
                      <div 
                        className="h-12 w-full rounded-lg border border-border flex-1" 
                        style={{ background: secondaryGradient || `linear-gradient(135deg, ${colors.light.primary}20 0%, ${colors.light.secondary}20 100%)` }} 
                      />
                      
                      {/* Reset Button */}
                      <Button 
                        variant="outline" 
                        size="icon"
                        onClick={() => setSecondaryGradient("")}
                        title="Restaurar Padrão"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>

                    <div className="flex gap-2">
                      <div className="flex-1 space-y-1">
                        <Label className="text-xs">Cor Inicial</Label>
                        <div className="flex gap-2">
                          <div className="relative h-9 w-9 rounded-md border overflow-hidden">
                            <input 
                              type="color" 
                              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                              onChange={(e) => {
                                const start = e.target.value;
                                const end = secondaryGradient ? secondaryGradient.split(',')[2].trim().split(' ')[0] : colors.light.secondary;
                                setSecondaryGradient(`linear-gradient(135deg, ${start} 0%, ${end} 100%)`);
                              }}
                            />
                            <div className="w-full h-full" style={{ backgroundColor: secondaryGradient ? secondaryGradient.split(',')[1].trim().split(' ')[0] : colors.light.primary }} />
                          </div>
                          <Input 
                            value={secondaryGradient ? secondaryGradient.split(',')[1].trim().split(' ')[0] : colors.light.primary}
                            className="flex-1 font-mono text-xs"
                            readOnly
                          />
                        </div>
                      </div>
                      <div className="flex-1 space-y-1">
                        <Label className="text-xs">Cor Final</Label>
                        <div className="flex gap-2">
                          <div className="relative h-9 w-9 rounded-md border overflow-hidden">
                            <input 
                              type="color" 
                              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                              onChange={(e) => {
                                const start = secondaryGradient ? secondaryGradient.split(',')[1].trim().split(' ')[0] : colors.light.primary;
                                const end = e.target.value;
                                setSecondaryGradient(`linear-gradient(135deg, ${start} 0%, ${end} 100%)`);
                              }}
                            />
                            <div className="w-full h-full" style={{ backgroundColor: secondaryGradient ? secondaryGradient.split(',')[2].trim().split(' ')[0] : colors.light.secondary }} />
                          </div>
                          <Input 
                            value={secondaryGradient ? secondaryGradient.split(',')[2].trim().split(' ')[0] : colors.light.secondary}
                            className="flex-1 font-mono text-xs"
                            readOnly
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Typography */}
            <Card className="border-border bg-card">
              <CardHeader>
                <CardTitle className="font-display flex items-center gap-2">
                  <Type className="h-5 w-5 text-primary" />
                  Tipografia
                </CardTitle>
                <CardDescription>Escolha as fontes do seu projeto.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid gap-6 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Fonte de Títulos</Label>
                    <Select value={titleFont} onValueChange={setTitleFont}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {googleFonts.map((font) => (
                          <SelectItem key={font} value={font}>
                            {font}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <div className="p-4 rounded-lg bg-muted/50 border border-border mt-3">
                      <p className="text-3xl font-bold" style={{ fontFamily: `"${titleFont}", sans-serif` }}>
                        Exemplo de Título
                      </p>
                      <p className="text-xs text-muted-foreground mt-2">Fonte: {titleFont}</p>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Fonte de Texto</Label>
                    <Select value={bodyFont} onValueChange={setBodyFont}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {googleFonts.map((font) => (
                          <SelectItem key={font} value={font}>
                            {font}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <div className="p-4 rounded-lg bg-muted/50 border border-border mt-3">
                      <p className="text-base" style={{ fontFamily: `"${bodyFont}", sans-serif` }}>
                        Este é um exemplo de texto de parágrafo usando a fonte selecionada. A tipografia influencia muito a legibilidade.
                      </p>
                      <p className="text-xs text-muted-foreground mt-2">Fonte: {bodyFont}</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Preview */}
            <Card className="border-border bg-card">
              <CardHeader>
                <CardTitle className="font-display">Prévia do Tema</CardTitle>
              </CardHeader>
              <CardContent>
                <div
                  className="rounded-lg p-6 space-y-4"
                  style={{
                    backgroundColor: colors[themeMode].background,
                    color: colors[themeMode].foreground,
                  }}
                >
                  <div
                    className="rounded-lg p-4"
                    style={{ backgroundColor: colors[themeMode].card }}
                  >
                    <h3 
                      className="text-lg font-bold mb-2"
                      style={{ fontFamily: `"${titleFont}", sans-serif` }}
                    >
                      Card de Exemplo
                    </h3>
                    <p 
                      className="text-sm opacity-70"
                      style={{ fontFamily: `"${bodyFont}", sans-serif` }}
                    >
                      Este é um exemplo de como ficará o card.
                    </p>
                    <div className="flex gap-2 mt-4">
                      <button
                        className="px-4 py-2 rounded-lg text-white text-sm font-medium"
                        style={{ backgroundColor: colors[themeMode].primary }}
                      >
                        Botão Primário
                      </button>
                      <button
                        className="px-4 py-2 rounded-lg text-white text-sm font-medium"
                        style={{ backgroundColor: colors[themeMode].secondary }}
                      >
                        Botão Secundário
                      </button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Vitrine Tab - NEW */}
        <TabsContent value="vitrine">
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Section Titles */}
            <Card className="border-border bg-card">
              <CardHeader>
                <CardTitle className="font-display">Títulos das Seções</CardTitle>
                <CardDescription>Personalize os títulos exibidos na home do aluno.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-2">
                  <Label>Seção "Continue Assistindo"</Label>
                  <Input 
                    value={vitrineSectionTitles.continueWatching}
                    onChange={(e) => setVitrineSectionTitles({
                      ...vitrineSectionTitles, 
                      continueWatching: e.target.value
                    })}
                    placeholder="Continue de onde parou"
                  />
                </div>
                <div className="grid gap-2">
                  <Label>Seção "Meus Produtos"</Label>
                  <Input 
                    value={vitrineSectionTitles.myProducts}
                    onChange={(e) => setVitrineSectionTitles({
                      ...vitrineSectionTitles, 
                      myProducts: e.target.value
                    })}
                    placeholder="Meus Produtos"
                  />
                </div>
                <div className="grid gap-2">
                  <Label>Seção "Vitrine"</Label>
                  <Input 
                    value={vitrineSectionTitles.showcase}
                    onChange={(e) => setVitrineSectionTitles({
                      ...vitrineSectionTitles, 
                      showcase: e.target.value
                    })}
                    placeholder="Disponíveis para você"
                  />
                </div>
              </CardContent>
            </Card>

            {/* Display Settings */}
            <Card className="border-border bg-card">
              <CardHeader>
                <CardTitle className="font-display">Configurações de Exibição</CardTitle>
                <CardDescription>Como os produtos aparecem na home.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-2">
                  <Label>Estilo da Vitrine</Label>
                  <Select value={vitrineStyle} onValueChange={(value) => {
                    setVitrineStyle(value);
                    toast.success("Estilo da vitrine atualizado!");
                  }}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="cards">Cards (Netflix)</SelectItem>
                      <SelectItem value="list">Lista com Detalhes</SelectItem>
                      <SelectItem value="grid">Grade (Grid)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-2">
                  <Label>Tamanho dos Cards</Label>
                  <Select value={cardSize} onValueChange={(value) => {
                    setCardSize(value);
                    toast.success("Tamanho dos cards atualizado!");
                  }}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="small">Pequeno</SelectItem>
                      <SelectItem value="medium">Médio</SelectItem>
                      <SelectItem value="large">Grande</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-2">
                  <Label>Produtos Bloqueados</Label>
                  <Select value={lockedProductsDisplay} onValueChange={(value) => {
                    setLockedProductsDisplay(value);
                    toast.success("Exibição de produtos bloqueados atualizada!");
                  }}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="lock">Mostrar com Cadeado</SelectItem>
                      <SelectItem value="blur">Mostrar com Blur</SelectItem>
                      <SelectItem value="hidden">Esconder</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-2">
                  <Label>Ordenação</Label>
                  <Select value={ordering} onValueChange={(value) => {
                    setOrdering(value);
                    toast.success("Ordenação atualizada!");
                  }}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="manual">Manual</SelectItem>
                      <SelectItem value="recent">Mais Recentes</SelectItem>
                      <SelectItem value="popular">Mais Populares</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center justify-between pt-2">
                  <div>
                    <Label>Certificados</Label>
                    <p className="text-sm text-muted-foreground">Exibe "Certificados" no menu da área do aluno</p>
                  </div>
                  <Switch checked={enableCertificates} onCheckedChange={setEnableCertificates} />
                </div>
              </CardContent>
            </Card>

            {/* Preview */}
            <Card className="lg:col-span-2 border-border bg-card">
              <CardHeader>
                <CardTitle className="font-display">Prévia da Vitrine</CardTitle>
                <CardDescription>Visualize como as seções aparecerão na área do aluno.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="rounded-lg border bg-background/50 p-6 space-y-6">
                  {/* Continue Watching */}
                  <div className="space-y-3">
                    <h3 className="font-bold text-lg">{vitrineSectionTitles.continueWatching || "Continue de onde parou"}</h3>
                    <div className="flex gap-3 overflow-hidden">
                      {[1, 2, 3, 4].map((i) => (
                        <div 
                          key={i} 
                          className={cn(
                            "rounded-lg bg-muted border flex-shrink-0 relative overflow-hidden",
                            cardSize === "small" && "w-[140px] h-[175px]",
                            cardSize === "medium" && "w-[180px] h-[225px]",
                            cardSize === "large" && "w-[220px] h-[275px]"
                          )}
                        >
                          <div className="absolute bottom-0 left-0 right-0 h-1 bg-primary/30">
                            <div className="h-full bg-primary" style={{ width: `${i * 25}%` }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* My Products */}
                  <div className="space-y-3">
                    <h3 className="font-bold text-lg">{vitrineSectionTitles.myProducts || "Meus Produtos"}</h3>
                    <div className="flex gap-3 overflow-hidden">
                      {[1, 2, 3, 4].map((i) => (
                        <div 
                          key={i} 
                          className={cn(
                            "rounded-lg bg-muted border flex-shrink-0",
                            cardSize === "small" && "w-[140px] h-[175px]",
                            cardSize === "medium" && "w-[180px] h-[225px]",
                            cardSize === "large" && "w-[220px] h-[275px]"
                          )}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Showcase */}
                  <div className="space-y-3">
                    <h3 className="font-bold text-lg">{vitrineSectionTitles.showcase || "Vitrine"}</h3>
                    <div className="flex gap-3 overflow-hidden">
                      {[1, 2, 3, 4].map((i) => (
                        <div 
                          key={i} 
                          className={cn(
                            "rounded-lg bg-muted border flex-shrink-0 relative",
                            cardSize === "small" && "w-[140px] h-[175px]",
                            cardSize === "medium" && "w-[180px] h-[225px]",
                            cardSize === "large" && "w-[220px] h-[275px]"
                          )}
                        >
                          {lockedProductsDisplay === "lock" && (
                            <div className="absolute inset-0 flex items-center justify-center bg-black/40 rounded-lg">
                              <div className="h-8 w-8 rounded-full bg-white/20 flex items-center justify-center">
                                <span className="text-white text-sm">🔒</span>
                              </div>
                            </div>
                          )}
                          {lockedProductsDisplay === "blur" && (
                            <div className="absolute inset-0 backdrop-blur-sm bg-black/20 rounded-lg" />
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 rounded-lg bg-muted mt-4">
                  <Info className="h-4 w-4 text-primary mt-0.5" />
                  <p className="text-sm text-muted-foreground">
                    Os títulos das seções são aplicados na área do aluno após clicar em "Salvar" no topo da página.
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Layout Tab */}
        <TabsContent value="layout">
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Login Layout */}
            <Card className="border-border bg-card lg:col-span-2">
              <CardHeader>
                <CardTitle className="font-display">Tela de Login</CardTitle>
                <CardDescription>Configure o layout da tela de login.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid gap-6 lg:grid-cols-2">
                  <div className="space-y-6">
                    <div className="grid gap-2">
                      <Label>Layout</Label>
                      <div className="grid grid-cols-3 gap-3">
                        {["left", "center", "right"].map((layout) => (
                          <button
                            key={layout}
                            onClick={() => {
                              setLoginLayout(layout);
                              toast.success(`Layout "${layout === "left" ? "Imagem Esquerda" : layout === "right" ? "Imagem Direita" : "Centralizado"}" aplicado!`);
                            }}
                            className={`p-4 border rounded-lg transition-colors flex flex-col items-center gap-2 focus:ring-2 focus:ring-primary ${
                              loginLayout === layout ? "border-primary bg-primary/10" : "border-border hover:border-primary"
                            }`}
                          >
                            <div className="w-full h-16 rounded bg-muted flex overflow-hidden">
                              {layout === "left" && (
                                <>
                                  <div className="w-1/2 bg-primary/30 flex items-center justify-center">
                                    <div className="w-6 h-5 rounded-sm bg-primary/50" />
                                  </div>
                                  <div className="w-1/2 flex items-center justify-center">
                                    <div className="space-y-1">
                                      <div className="w-8 h-1 rounded bg-primary/40" />
                                      <div className="w-6 h-1 rounded bg-primary/30" />
                                      <div className="w-8 h-2 rounded bg-primary/50" />
                                    </div>
                                  </div>
                                </>
                              )}
                              {layout === "center" && (
                                <div className="w-full flex items-center justify-center">
                                  <div className="space-y-1">
                                    <div className="w-8 h-1 rounded bg-primary/40 mx-auto" />
                                    <div className="w-6 h-1 rounded bg-primary/30 mx-auto" />
                                    <div className="w-8 h-2 rounded bg-primary/50 mx-auto" />
                                  </div>
                                </div>
                              )}
                              {layout === "right" && (
                                <>
                                  <div className="w-1/2 flex items-center justify-center">
                                    <div className="space-y-1">
                                      <div className="w-8 h-1 rounded bg-primary/40" />
                                      <div className="w-6 h-1 rounded bg-primary/30" />
                                      <div className="w-8 h-2 rounded bg-primary/50" />
                                    </div>
                                  </div>
                                  <div className="w-1/2 bg-primary/30 flex items-center justify-center">
                                    <div className="w-6 h-5 rounded-sm bg-primary/50" />
                                  </div>
                                </>
                              )}
                            </div>
                            <span className="text-xs capitalize">{layout === "left" ? "Imagem Esquerda" : layout === "right" ? "Imagem Direita" : "Centralizado"}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="grid gap-2">
                      <Label>Imagem de Fundo</Label>
                      <p className="text-xs text-muted-foreground">
                        Recomendado: 1920×1080px (16:9). Mínimo: 1280×720px.
                      </p>
                      <input
                        type="file"
                        ref={loginBgRef}
                        className="hidden"
                        accept="image/*"
                        onChange={(e) => handleImageUpload(e, setLoginBgPreview, setLoginBgUrl)}
                      />
                      <div className="flex items-center gap-4">
                        <div className="h-20 w-32 rounded-lg border border-dashed border-border bg-muted flex items-center justify-center overflow-hidden relative">
                          {loginBgPreview ? (
                            <>
                              <img src={loginBgPreview} alt="Login Background" className="h-full w-full object-cover" />
                              <button
                                onClick={() => { setLoginBgPreview(null); setLoginBgUrl(null); }}
                                className="absolute top-1 right-1 h-5 w-5 rounded-full bg-destructive text-white flex items-center justify-center"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </>
                          ) : (
                            <Image className="h-6 w-6 text-muted-foreground" />
                          )}
                        </div>
                        <Button variant="outline" size="sm" className="gap-2" onClick={() => loginBgRef.current?.click()}>
                          <Upload className="h-4 w-4" />
                          Upload
                        </Button>
                      </div>
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="welcome">Texto de Boas-vindas</Label>
                      <Input
                        id="welcome"
                        value={loginWelcomeText}
                        onChange={(e) => setLoginWelcomeText(e.target.value)}
                        placeholder="Bem-vindo de volta!"
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label>WhatsApp da tela de login</Label>
                      <Input
                        placeholder="Informe o identificador"
                        value={loginWhatsapp}
                        onChange={(e) => setLoginWhatsapp(e.target.value)}
                      />
                      <p className="text-xs text-muted-foreground">
                        Formato: código do país + DDD + número (sem espaços).
                      </p>
                    </div>
                    <div className="grid gap-2">
                      <Label>Mensagem do WhatsApp da tela de login</Label>
                      <Textarea
                        placeholder="Texto que será preenchido automaticamente ao abrir o WhatsApp"
                        value={loginWhatsappMessage}
                        onChange={(e) => setLoginWhatsappMessage(e.target.value)}
                        rows={3}
                      />
                    </div>
                  </div>
                  
                  {/* Login Preview */}
                  <div className="rounded-lg border bg-muted/30 p-4">
                    <p className="text-sm font-medium mb-3">Prévia do Login</p>
                    <div className="rounded-lg overflow-hidden border bg-background aspect-video flex">
                      {loginLayout === "left" && (
                        <>
                          <div className="w-1/2 bg-gradient-to-br from-primary/20 to-secondary/20 flex items-center justify-center">
                            {loginBgPreview ? (
                              <img src={loginBgPreview} alt="BG" className="w-full h-full object-cover" />
                            ) : (
                              <Image className="h-12 w-12 text-muted-foreground/50" />
                            )}
                          </div>
                          <div className="w-1/2 p-4 flex flex-col items-center justify-center gap-2">
                            <div className="w-16 h-4 bg-muted rounded" />
                            <div className="w-20 h-3 bg-muted rounded" />
                            <div className="w-24 h-6 bg-primary/30 rounded mt-2" />
                          </div>
                        </>
                      )}
                      {loginLayout === "center" && (
                        <div className="w-full p-4 flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-primary/10 to-secondary/10">
                          <div className="w-16 h-4 bg-muted rounded" />
                          <div className="w-20 h-3 bg-muted rounded" />
                          <div className="w-24 h-6 bg-primary/30 rounded mt-2" />
                        </div>
                      )}
                      {loginLayout === "right" && (
                        <>
                          <div className="w-1/2 p-4 flex flex-col items-center justify-center gap-2">
                            <div className="w-16 h-4 bg-muted rounded" />
                            <div className="w-20 h-3 bg-muted rounded" />
                            <div className="w-24 h-6 bg-primary/30 rounded mt-2" />
                          </div>
                          <div className="w-1/2 bg-gradient-to-br from-primary/20 to-secondary/20 flex items-center justify-center">
                            {loginBgPreview ? (
                              <img src={loginBgPreview} alt="BG" className="w-full h-full object-cover" />
                            ) : (
                              <Image className="h-12 w-12 text-muted-foreground/50" />
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Domain Tab */}
        <TabsContent value="domain">
          <div className="space-y-6">
            {/* Default domain info */}
            <Card className="border-border bg-card">
              <CardContent className="pt-6">
                <div className="p-4 rounded-lg bg-success/10 border border-success/30 flex items-start gap-3">
                  <Check className="h-5 w-5 text-success mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <p className="font-medium text-success">Domínio Padrão Ativo</p>
                    <p className="text-sm text-muted-foreground mt-0.5">
                      Seu projeto já está acessível em{" "}
                      <code className="bg-muted px-1 rounded text-xs">localhost/p/{projectSlug || "projeto"}</code>
                      {" "}— serve tanto a área de membros quanto o checkout.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <div className="grid gap-6 lg:grid-cols-2">
              {/* APP DOMAIN */}
              <Card className="border-border bg-card">
                <CardHeader>
                  <CardTitle className="font-display flex items-center gap-2 text-base">
                    <Globe className="h-4 w-4 text-primary" />
                    Área de Membros
                  </CardTitle>
                  <CardDescription>Domínio customizado onde seus alunos acessam os cursos</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-2">
                    <Label>Domínio personalizado</Label>
                    <div className="flex gap-2">
                      <Input
                        placeholder="Ex: app.estruturadigital-free.example.invalid"
                        value={appDomain}
                        onChange={(e) => { setAppDomain(e.target.value); setAppDomainStatus("idle"); }}
                        className="flex-1"
                      />
                      <Button
                        size="sm"
                        onClick={handleSaveAppDomain}
                        disabled={appDomainStatus === "saving"}
                      >
                        {appDomainStatus === "saving" ? <Loader2 className="h-4 w-4 animate-spin" /> : "Salvar"}
                      </Button>
                    </div>
                    {appDomainStatus === "saved" && (
                      <p className="text-xs text-success flex items-center gap-1">
                        <Check className="h-3 w-3" /> Salvo. Configure o DNS conforme abaixo.
                      </p>
                    )}
                    {appDomainStatus === "error" && (
                      <p className="text-xs text-destructive flex items-center gap-1">
                        <X className="h-3 w-3" /> Erro ao salvar. Tente novamente.
                      </p>
                    )}
                  </div>

                  {/* URL de acesso + teste */}
                  <div className="space-y-2">
                    <Label className="text-xs text-muted-foreground">URL de acesso</Label>
                    <div className="flex items-center gap-2">
                      <code className="flex-1 text-xs bg-muted px-2 py-1.5 rounded border border-border font-mono truncate">
                        {appDomain ? `https://${appDomain}` : `${window.location.origin}/p/${projectSlug || "projeto"}`}
                      </code>
                      <a
                        href={appDomain ? `https://${appDomain}` : `${window.location.origin}/p/${projectSlug || "projeto"}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Button size="sm" variant="ghost" className="h-8 w-8 p-0 shrink-0">
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Button>
                      </a>
                      <Button
                        size="sm"
                        variant="outline"
                        className="shrink-0 gap-1.5 h-8 px-3 text-xs"
                        disabled={appTestStatus === "testing"}
                        onClick={() =>
                          testDomainConnection(
                            appDomain ? `https://${appDomain}` : `${window.location.origin}/p/${projectSlug}`,
                            setAppTestStatus
                          )
                        }
                      >
                        {appTestStatus === "testing" ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Wifi className="h-3 w-3" />
                        )}
                        Testar
                      </Button>
                    </div>
                    {appTestStatus === "online" && (
                      <p className="text-xs text-success flex items-center gap-1">
                        <Wifi className="h-3 w-3" /> Online — domínio respondendo
                      </p>
                    )}
                    {appTestStatus === "offline" && (
                      <p className="text-xs text-destructive flex items-center gap-1">
                        <WifiOff className="h-3 w-3" /> Offline — verifique o Worker e o DNS
                      </p>
                    )}
                  </div>

                  <div className="rounded-lg border border-border divide-y divide-border text-xs">
                    {/* Header */}
                    <div className="p-3 bg-muted flex items-center gap-1.5">
                      <Info className="h-3.5 w-3.5 text-primary shrink-0" />
                      <span className="font-semibold">Guia completo de configuração — Cloudflare Workers</span>
                    </div>

                    {/* Fase 1 */}
                    <div className="p-3 space-y-1.5">
                      <p className="font-semibold text-foreground flex items-center gap-1.5">
                        <span className="inline-flex items-center justify-center h-4 w-4 rounded-full bg-primary/15 text-primary font-bold text-[10px] shrink-0">1</span>
                        No servidor de hospedagem / registradora
                      </p>
                      <ol className="text-muted-foreground space-y-1 list-decimal list-inside ml-5">
                        <li>Acesse o painel da sua <strong>registradora de domínio</strong> (Registro.br, GoDaddy, Locaweb, HostGator, etc.)</li>
                        <li>Vá em <strong>Gerenciar domínio → Nameservers</strong> (ou "DNS Servers" / "Servidores DNS")</li>
                        <li>Anote os nameservers atuais e depois substitua pelos fornecidos pelo Cloudflare (você receberá esses valores no passo 2)</li>
                        <li className="font-medium text-amber-600 dark:text-amber-400">Não crie o subdomínio no servidor de hospedagem — você vai criá-lo direto no Cloudflare</li>
                      </ol>
                    </div>

                    {/* Fase 2 */}
                    <div className="p-3 space-y-1.5">
                      <p className="font-semibold text-foreground flex items-center gap-1.5">
                        <span className="inline-flex items-center justify-center h-4 w-4 rounded-full bg-primary/15 text-primary font-bold text-[10px] shrink-0">2</span>
                        Adicionar seu domínio ao Cloudflare
                      </p>
                      <ol className="text-muted-foreground space-y-1 list-decimal list-inside ml-5">
                        <li>Acesse <strong>cloudflare.com</strong> e crie uma conta gratuita (se ainda não tiver)</li>
                        <li>Clique em <strong>Add a Site</strong> e informe seu domínio raiz (ex: <code className="bg-muted px-1 rounded">estruturadigital-free.example.invalid</code>)</li>
                        <li>Escolha o plano <strong>Free</strong> e clique em <strong>Continue</strong></li>
                        <li>O Cloudflare escaneará seus registros DNS automaticamente — revise e confirme</li>
                        <li>Anote os <strong>2 nameservers</strong> exibidos para a sua conta</li>
                        <li>Volte à sua registradora e substitua os nameservers pelos do Cloudflare (passo 1)</li>
                        <li>Aguarde a propagação — normalmente de <strong>5 min a 2h</strong> (podendo levar até 24h)</li>
                      </ol>
                    </div>

                    {/* Fase 3 */}
                    <div className="p-3 space-y-1.5">
                      <p className="font-semibold text-foreground flex items-center gap-1.5">
                        <span className="inline-flex items-center justify-center h-4 w-4 rounded-full bg-primary/15 text-primary font-bold text-[10px] shrink-0">3</span>
                        Criar o Worker no Cloudflare
                      </p>
                      <ol className="text-muted-foreground space-y-1 list-decimal list-inside ml-5">
                        <li>No menu lateral do Cloudflare, clique em <strong>Workers e Pages</strong></li>
                        <li>Clique em <strong>Criar aplicativo</strong> (botão azul no canto superior direito)</li>
                        <li>Selecione <strong>Comece com Hello World!</strong></li>
                        <li>Dê um nome (ex: <code className="bg-muted px-1 rounded">membros-app</code>) e clique em <strong>Implantar</strong></li>
                        <li>Clique em <strong>Editar código</strong>, cole o código abaixo e substitua o endereço de exemplo pela origem HTTPS publicada da sua instalação.</li>
                      </ol>
                      <div className="relative rounded bg-background border border-border ml-5">
                        <pre className="text-xs p-3 pr-8 overflow-x-auto font-mono text-muted-foreground leading-relaxed whitespace-pre">{`addEventListener('fetch', e => e.respondWith(handle(e.request)))
async function handle(req) {
  const url = new URL(req.url)
  return fetch('https://origem.estruturadigital-free.example.invalid' + url.pathname + url.search, req)
}`}</pre>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="absolute top-1.5 right-1.5 h-6 w-6 p-0 opacity-60 hover:opacity-100"
                          onClick={() => {
                            navigator.clipboard.writeText(`addEventListener('fetch', e => e.respondWith(handle(e.request)))\nasync function handle(req) {\n  const url = new URL(req.url)\n  return fetch('https://origem.estruturadigital-free.example.invalid' + url.pathname + url.search, req)\n}`);
                            toast.success("Código copiado!");
                          }}
                        >
                          <Copy className="h-3 w-3" />
                        </Button>
                      </div>
                      <ol className="text-muted-foreground space-y-1 list-decimal list-inside ml-5" start={6}>
                        <li>Clique em <strong>Implantar</strong> (botão azul no canto superior direito do editor)</li>
                      </ol>
                    </div>

                    {/* Fase 4 */}
                    <div className="p-3 space-y-1.5">
                      <p className="font-semibold text-foreground flex items-center gap-1.5">
                        <span className="inline-flex items-center justify-center h-4 w-4 rounded-full bg-primary/15 text-primary font-bold text-[10px] shrink-0">4</span>
                        Conectar o Worker ao seu subdomínio
                      </p>
                      <ol className="text-muted-foreground space-y-1 list-decimal list-inside ml-5">
                        <li>Após implantar, clique na seta <strong>← membros-app</strong> para voltar à visão geral do Worker</li>
                        <li>Clique na aba <strong>Configurações</strong></li>
                        <li>Em <strong>Domínios e rotas</strong>, clique em <strong>+ Adicionar</strong></li>
                        <li>Selecione <strong>Domínio personalizado</strong></li>
                        <li>Digite seu subdomínio: <code className="bg-muted px-1 rounded">{appDomain || "app.estruturadigital-free.example.invalid"}</code></li>
                        <li>O Cloudflare mostrará o registro DNS que será criado <strong>automaticamente</strong> — confirme e clique em <strong>Adicionar domínio</strong></li>
                        <li className="font-medium text-amber-600 dark:text-amber-400">Se aparecer erro "domínio já em uso", vá em DNS do seu domínio no Cloudflare, exclua o registro existente para esse subdomínio e tente novamente</li>
                      </ol>
                    </div>

                    {/* Fase 5 */}
                    <div className="p-3 space-y-1.5 bg-success/5">
                      <p className="font-semibold text-foreground flex items-center gap-1.5">
                        <span className="inline-flex items-center justify-center h-4 w-4 rounded-full bg-success/20 text-success font-bold text-[10px] shrink-0">5</span>
                        Finalizar na Estrutura Digital
                      </p>
                      <ol className="text-muted-foreground space-y-1 list-decimal list-inside ml-5">
                        <li>Digite seu subdomínio no campo acima (ex: <code className="bg-muted px-1 rounded">app.estruturadigital-free.example.invalid</code>) e clique <strong>Salvar</strong></li>
                        <li>Aguarde alguns minutos para propagação do DNS</li>
                        <li>Clique em <strong>Testar</strong> acima para confirmar que o domínio está respondendo</li>
                        <li>Acesse o subdomínio no browser — deve abrir diretamente a tela de login do seu projeto</li>
                      </ol>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* PAY DOMAIN */}
              <Card className="border-border bg-card">
                <CardHeader>
                  <CardTitle className="font-display flex items-center gap-2 text-base">
                    <CreditCard className="h-4 w-4 text-primary" />
                    Checkout / Pagamentos
                  </CardTitle>
                  <CardDescription>Domínio customizado para a página de checkout dos seus produtos</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-2">
                    <Label>Domínio personalizado</Label>
                    <div className="flex gap-2">
                      <Input
                        placeholder="Ex: pay.estruturadigital-free.example.invalid"
                        value={payDomain}
                        onChange={(e) => { setPayDomain(e.target.value); setPayDomainStatus("idle"); }}
                        className="flex-1"
                      />
                      <Button
                        size="sm"
                        onClick={handleSavePayDomain}
                        disabled={payDomainStatus === "saving"}
                      >
                        {payDomainStatus === "saving" ? <Loader2 className="h-4 w-4 animate-spin" /> : "Salvar"}
                      </Button>
                    </div>
                    {payDomainStatus === "saved" && (
                      <p className="text-xs text-success flex items-center gap-1">
                        <Check className="h-3 w-3" /> Salvo. Configure o DNS conforme abaixo.
                      </p>
                    )}
                    {payDomainStatus === "error" && (
                      <p className="text-xs text-destructive flex items-center gap-1">
                        <X className="h-3 w-3" /> Erro ao salvar. Tente novamente.
                      </p>
                    )}
                  </div>

                  {/* URL de acesso + teste */}
                  <div className="space-y-2">
                    <Label className="text-xs text-muted-foreground">URL de acesso</Label>
                    <div className="flex items-center gap-2">
                      <code className="flex-1 text-xs bg-muted px-2 py-1.5 rounded border border-border font-mono truncate">
                        {payDomain ? `https://${payDomain}` : window.location.origin}
                      </code>
                      <a
                        href={payDomain ? `https://${payDomain}` : window.location.origin}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Button size="sm" variant="ghost" className="h-8 w-8 p-0 shrink-0">
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Button>
                      </a>
                      <Button
                        size="sm"
                        variant="outline"
                        className="shrink-0 gap-1.5 h-8 px-3 text-xs"
                        disabled={payTestStatus === "testing"}
                        onClick={() =>
                          testDomainConnection(
                            payDomain ? `https://${payDomain}` : window.location.origin,
                            setPayTestStatus
                          )
                        }
                      >
                        {payTestStatus === "testing" ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Wifi className="h-3 w-3" />
                        )}
                        Testar
                      </Button>
                    </div>
                    {payTestStatus === "online" && (
                      <p className="text-xs text-success flex items-center gap-1">
                        <Wifi className="h-3 w-3" /> Online — domínio respondendo
                      </p>
                    )}
                    {payTestStatus === "offline" && (
                      <p className="text-xs text-destructive flex items-center gap-1">
                        <WifiOff className="h-3 w-3" /> Offline — verifique o Worker e o DNS
                      </p>
                    )}
                  </div>

                  <div className="rounded-lg border border-border divide-y divide-border text-xs">
                    {/* Header */}
                    <div className="p-3 bg-muted flex items-center gap-1.5">
                      <Info className="h-3.5 w-3.5 text-primary shrink-0" />
                      <span className="font-semibold">Guia completo de configuração — Cloudflare Workers</span>
                    </div>

                    {/* Fase 1 */}
                    <div className="p-3 space-y-1.5">
                      <p className="font-semibold text-foreground flex items-center gap-1.5">
                        <span className="inline-flex items-center justify-center h-4 w-4 rounded-full bg-primary/15 text-primary font-bold text-[10px] shrink-0">1</span>
                        No servidor de hospedagem / registradora
                      </p>
                      <ol className="text-muted-foreground space-y-1 list-decimal list-inside ml-5">
                        <li>Acesse o painel da sua <strong>registradora de domínio</strong> (Registro.br, GoDaddy, Locaweb, HostGator, etc.)</li>
                        <li>Vá em <strong>Gerenciar domínio → Nameservers</strong> (ou "DNS Servers" / "Servidores DNS")</li>
                        <li>Anote os nameservers atuais e depois substitua pelos fornecidos pelo Cloudflare (você receberá esses valores no passo 2)</li>
                        <li className="font-medium text-amber-600 dark:text-amber-400">Não crie o subdomínio no servidor de hospedagem — você vai criá-lo direto no Cloudflare</li>
                      </ol>
                    </div>

                    {/* Fase 2 */}
                    <div className="p-3 space-y-1.5">
                      <p className="font-semibold text-foreground flex items-center gap-1.5">
                        <span className="inline-flex items-center justify-center h-4 w-4 rounded-full bg-primary/15 text-primary font-bold text-[10px] shrink-0">2</span>
                        Adicionar seu domínio ao Cloudflare
                      </p>
                      <ol className="text-muted-foreground space-y-1 list-decimal list-inside ml-5">
                        <li>Acesse <strong>cloudflare.com</strong> e crie uma conta gratuita (se ainda não tiver)</li>
                        <li>Clique em <strong>Add a Site</strong> e informe seu domínio raiz (ex: <code className="bg-muted px-1 rounded">estruturadigital-free.example.invalid</code>)</li>
                        <li>Escolha o plano <strong>Free</strong> e clique em <strong>Continue</strong></li>
                        <li>O Cloudflare escaneará seus registros DNS automaticamente — revise e confirme</li>
                        <li>Anote os <strong>2 nameservers</strong> exibidos para a sua conta</li>
                        <li>Volte à sua registradora e substitua os nameservers pelos do Cloudflare (passo 1)</li>
                        <li>Aguarde a propagação — normalmente de <strong>5 min a 2h</strong> (podendo levar até 24h)</li>
                      </ol>
                    </div>

                    {/* Fase 3 */}
                    <div className="p-3 space-y-1.5">
                      <p className="font-semibold text-foreground flex items-center gap-1.5">
                        <span className="inline-flex items-center justify-center h-4 w-4 rounded-full bg-primary/15 text-primary font-bold text-[10px] shrink-0">3</span>
                        Criar o Worker no Cloudflare
                      </p>
                      <ol className="text-muted-foreground space-y-1 list-decimal list-inside ml-5">
                        <li>No menu lateral do Cloudflare, clique em <strong>Workers e Pages</strong></li>
                        <li>Clique em <strong>Criar aplicativo</strong> (botão azul no canto superior direito)</li>
                        <li>Selecione <strong>Comece com Hello World!</strong></li>
                        <li>Dê um nome (ex: <code className="bg-muted px-1 rounded">membros-pay</code>) e clique em <strong>Implantar</strong></li>
                        <li>Clique em <strong>Editar código</strong>, cole o código abaixo e substitua o endereço de exemplo pela origem HTTPS publicada da sua instalação.</li>
                      </ol>
                      <div className="relative rounded bg-background border border-border ml-5">
                        <pre className="text-xs p-3 pr-8 overflow-x-auto font-mono text-muted-foreground leading-relaxed whitespace-pre">{`addEventListener('fetch', e => e.respondWith(handle(e.request)))
async function handle(req) {
  const url = new URL(req.url)
  return fetch('https://origem.estruturadigital-free.example.invalid' + url.pathname + url.search, req)
}`}</pre>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="absolute top-1.5 right-1.5 h-6 w-6 p-0 opacity-60 hover:opacity-100"
                          onClick={() => {
                            navigator.clipboard.writeText(`addEventListener('fetch', e => e.respondWith(handle(e.request)))\nasync function handle(req) {\n  const url = new URL(req.url)\n  return fetch('https://origem.estruturadigital-free.example.invalid' + url.pathname + url.search, req)\n}`);
                            toast.success("Código copiado!");
                          }}
                        >
                          <Copy className="h-3 w-3" />
                        </Button>
                      </div>
                      <ol className="text-muted-foreground space-y-1 list-decimal list-inside ml-5" start={6}>
                        <li>Clique em <strong>Implantar</strong> (botão azul no canto superior direito do editor)</li>
                      </ol>
                    </div>

                    {/* Fase 4 */}
                    <div className="p-3 space-y-1.5">
                      <p className="font-semibold text-foreground flex items-center gap-1.5">
                        <span className="inline-flex items-center justify-center h-4 w-4 rounded-full bg-primary/15 text-primary font-bold text-[10px] shrink-0">4</span>
                        Conectar o Worker ao seu subdomínio
                      </p>
                      <ol className="text-muted-foreground space-y-1 list-decimal list-inside ml-5">
                        <li>Após implantar, clique na seta <strong>← membros-pay</strong> para voltar à visão geral do Worker</li>
                        <li>Clique na aba <strong>Configurações</strong></li>
                        <li>Em <strong>Domínios e rotas</strong>, clique em <strong>+ Adicionar</strong></li>
                        <li>Selecione <strong>Domínio personalizado</strong></li>
                        <li>Digite seu subdomínio: <code className="bg-muted px-1 rounded">{payDomain || "pay.estruturadigital-free.example.invalid"}</code></li>
                        <li>O Cloudflare mostrará o registro DNS que será criado <strong>automaticamente</strong> — confirme e clique em <strong>Adicionar domínio</strong></li>
                        <li className="font-medium text-amber-600 dark:text-amber-400">Se aparecer erro "domínio já em uso", vá em DNS do seu domínio no Cloudflare, exclua o registro existente para esse subdomínio e tente novamente</li>
                      </ol>
                    </div>

                    {/* Fase 5 */}
                    <div className="p-3 space-y-1.5 bg-success/5">
                      <p className="font-semibold text-foreground flex items-center gap-1.5">
                        <span className="inline-flex items-center justify-center h-4 w-4 rounded-full bg-success/20 text-success font-bold text-[10px] shrink-0">5</span>
                        Finalizar na Estrutura Digital
                      </p>
                      <ol className="text-muted-foreground space-y-1 list-decimal list-inside ml-5">
                        <li>Digite seu subdomínio no campo acima (ex: <code className="bg-muted px-1 rounded">pay.estruturadigital-free.example.invalid</code>) e clique <strong>Salvar</strong></li>
                        <li>Aguarde alguns minutos para propagação do DNS</li>
                        <li>Clique em <strong>Testar</strong> acima para confirmar que o domínio está respondendo</li>
                        <li>Acesse o subdomínio no browser — deve abrir diretamente a tela de login do seu projeto</li>
                      </ol>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* Checkout Tab */}
        <TabsContent value="checkout">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="border-border bg-card">
              <CardHeader>
                <CardTitle className="font-display flex items-center gap-2">
                  <CreditCard className="h-5 w-5 text-primary" />
                  Configurações de Checkout
                </CardTitle>
                <CardDescription>Dados exibidos na página de checkout.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-2">
                  <Label>Nome legal para cobrança</Label>
                  <Input
                    placeholder="Nome da empresa ou projeto"
                    value={checkoutLegalName}
                    onChange={(e) => setCheckoutLegalName(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Será exibido em &quot;pagamento processado em nome de...&quot; no checkout.
                  </p>
                </div>
                <div className="grid gap-2">
                  <Label>WhatsApp do checkout</Label>
                  <Input
                    placeholder="Informe o identificador"
                    value={checkoutWhatsapp}
                    onChange={(e) => setCheckoutWhatsapp(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Formato: código do país + DDD + número (sem espaços).
                  </p>
                </div>
                <div className="grid gap-2">
                  <Label>Mensagem do WhatsApp do checkout</Label>
                  <Textarea
                    placeholder="Texto que será preenchido automaticamente ao abrir o WhatsApp"
                    value={checkoutWhatsappMessage}
                    onChange={(e) => setCheckoutWhatsappMessage(e.target.value)}
                    rows={3}
                  />
                </div>
                <div className="grid gap-2">
                  <Label>Email de contato do checkout</Label>
                  <Input
                    type="email"
                    placeholder="contato@example.invalid"
                    value={checkoutEmail}
                    onChange={(e) => setCheckoutEmail(e.target.value)}
                  />
                </div>
              </CardContent>
            </Card>

            <Card className="border-border bg-card">
              <CardHeader>
                <CardTitle className="font-display flex items-center gap-2">
                  <FileText className="h-5 w-5 text-primary" />
                  Termos e Política de Privacidade
                </CardTitle>
                <CardDescription>
                  Conteúdos exibidos nas páginas públicas e linkados no checkout.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-2">
                  <Label>URL dos Termos de Compra (opcional)</Label>
                  <Input
                    placeholder="https://seuprojeto.com/termos"
                    value={checkoutTermsUrl}
                    onChange={(e) => setCheckoutTermsUrl(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Se vazio, usaremos a página padrão /p/[slug]/terms com o conteúdo abaixo.
                  </p>
                </div>
                <div className="grid gap-2">
                  <Label>Conteúdo dos Termos de Compra</Label>
                  <Textarea
                    placeholder="Texto dos termos de compra..."
                    value={checkoutTermsContent}
                    onChange={(e) => setCheckoutTermsContent(e.target.value)}
                    rows={6}
                  />
                </div>
                <div className="grid gap-2">
                  <Label>URL da Política de Privacidade (opcional)</Label>
                  <Input
                    placeholder="https://seuprojeto.com/privacidade"
                    value={checkoutPrivacyUrl}
                    onChange={(e) => setCheckoutPrivacyUrl(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Se vazio, usaremos a página padrão /p/[slug]/privacy com o conteúdo abaixo.
                  </p>
                </div>
                <div className="grid gap-2">
                  <Label>Conteúdo da Política de Privacidade</Label>
                  <Textarea
                    placeholder="Texto da política de privacidade..."
                    value={checkoutPrivacyContent}
                    onChange={(e) => setCheckoutPrivacyContent(e.target.value)}
                    rows={6}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Pixel Events Config */}
            <Card className="border-border bg-card lg:col-span-2">
              <CardHeader>
                <CardTitle className="font-display flex items-center gap-2">
                  <BarChart2 className="h-5 w-5 text-primary" />
                  Eventos de Conversão
                </CardTitle>
                <CardDescription className="space-y-2">
                  <span>Configure quais eventos de pixel são disparados no checkout e quando.</span>
                  <div className="flex items-center gap-3 pt-1">
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="#1877F2">
                        <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                      </svg>
                      Meta
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0">
                        <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                        <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                        <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                        <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                      </svg>
                      Google
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="currentColor">
                        <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.27 6.27 0 00-.79-.05 6.34 6.34 0 00-6.34 6.34 6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.33-6.34V8.69a8.19 8.19 0 004.79 1.53V6.77a4.85 4.85 0 01-1.02-.08z" />
                      </svg>
                      TikTok
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="#FF6B00">
                        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1.5 14.5v-9l7 4.5-7 4.5z" />
                      </svg>
                      Kwai
                    </div>
                  </div>
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-start justify-between gap-4 p-4 rounded-lg border border-border">
                  <div>
                    <p className="font-medium text-sm">ViewContent — Visualização do checkout</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Dispara quando o visitante chega na página de checkout, antes de preencher qualquer dado.
                    </p>
                  </div>
                  <Switch
                    checked={pixelEvents.viewContent}
                    onCheckedChange={(v) => setPixelEvents(p => ({ ...p, viewContent: v }))}
                  />
                </div>
                <div className="p-4 rounded-lg border border-border space-y-3">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="font-medium text-sm">InitiateCheckout — Início do preenchimento</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Sinaliza intenção de compra para as plataformas de anúncio.
                      </p>
                    </div>
                    <Switch
                      checked={pixelEvents.initiateCheckout}
                      onCheckedChange={(v) => setPixelEvents(p => ({ ...p, initiateCheckout: v }))}
                    />
                  </div>
                  {pixelEvents.initiateCheckout && (
                    <div className="space-y-2 pl-1">
                      <p className="text-xs font-medium text-muted-foreground">Quando disparar:</p>
                      <div className="flex flex-col gap-2">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input type="radio" name="initiateCheckoutTiming" value="on_load"
                            checked={pixelEvents.initiateCheckoutTiming === 'on_load'}
                            onChange={() => setPixelEvents(p => ({ ...p, initiateCheckoutTiming: 'on_load' }))}
                          />
                          <span className="text-sm">Ao chegar no checkout (recomendado por algumas plataformas)</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input type="radio" name="initiateCheckoutTiming" value="on_interaction"
                            checked={pixelEvents.initiateCheckoutTiming === 'on_interaction'}
                            onChange={() => setPixelEvents(p => ({ ...p, initiateCheckoutTiming: 'on_interaction' }))}
                          />
                          <span className="text-sm">Ao preencher o primeiro campo do formulário (mais preciso)</span>
                        </label>
                      </div>
                    </div>
                  )}
                </div>
                <div className="flex items-start justify-between gap-4 p-4 rounded-lg border border-border">
                  <div>
                    <p className="font-medium text-sm">AddPaymentInfo — Seleção de pagamento</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Dispara quando o visitante seleciona a forma de pagamento (PIX, cartão ou boleto).
                    </p>
                  </div>
                  <Switch
                    checked={pixelEvents.addPaymentInfo}
                    onCheckedChange={(v) => setPixelEvents(p => ({ ...p, addPaymentInfo: v }))}
                  />
                </div>
                <div className="flex items-start justify-between gap-4 p-4 rounded-lg border border-border">
                  <div>
                    <p className="font-medium text-sm">
                      PlaceAnOrder — Clique em pagar{" "}
                      <span className="text-xs bg-muted px-1.5 py-0.5 rounded ml-1">TikTok</span>
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Dispara no TikTok quando o visitante clica no botão de pagamento, antes da confirmação.
                    </p>
                  </div>
                  <Switch
                    checked={pixelEvents.placeAnOrder}
                    onCheckedChange={(v) => setPixelEvents(p => ({ ...p, placeAnOrder: v }))}
                  />
                </div>
                <div className="flex items-start justify-between gap-4 p-4 rounded-lg border border-border">
                  <div>
                    <p className="font-medium text-sm">Purchase — Compra confirmada</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Dispara quando o pagamento é confirmado. Inclui valor total, produtos e ID da transação.
                    </p>
                  </div>
                  <Switch
                    checked={pixelEvents.purchase}
                    onCheckedChange={(v) => setPixelEvents(p => ({ ...p, purchase: v }))}
                  />
                </div>
                <div className="flex items-start justify-between gap-4 rounded-lg border border-border p-4">
                  <div>
                    <Label htmlFor="browser-meta-matching">Correspondência avançada na Meta</Label>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Usa dados de contato com hash no início do checkout e no lead pela API de Conversões e na compra confirmada pelo Pixel. Respeita as preferências de privacidade do navegador.
                    </p>
                  </div>
                  <Switch id="browser-meta-matching" checked={browserMetaMatching}
                    onCheckedChange={setBrowserMetaMatching} />
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Support Tab */}
        <TabsContent value="support">
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Contact Channels */}
            <Card className="border-border bg-card">
              <CardHeader>
                <CardTitle className="font-display flex items-center gap-2">
                  <Headphones className="h-5 w-5 text-primary" />
                  Canais de Contato
                </CardTitle>
                <CardDescription>Configure os canais de suporte visíveis para o aluno.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-2">
                  <Label>WhatsApp de Suporte</Label>
                  <Input
                    placeholder="Informe o identificador"
                    value={supportWhatsapp}
                    onChange={(e) => setSupportWhatsapp(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Formato: código do país + DDD + número (sem espaços)
                  </p>
                </div>
                <div className="grid gap-2">
                  <Label>Email de Suporte</Label>
                  <Input
                    type="email"
                    placeholder="suporte@example.invalid"
                    value={supportEmail}
                    onChange={(e) => setSupportEmail(e.target.value)}
                  />
                </div>
                <div className="grid gap-2">
                  <Label>Nome legal para cobrança no checkout</Label>
                  <Input
                    placeholder="Nome da empresa ou projeto"
                    value={checkoutLegalName}
                    onChange={(e) => setCheckoutLegalName(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Será exibido em &quot;pagamento processado em nome de...&quot; no checkout.
                  </p>
                </div>
                <div className="grid gap-2">
                  <Label>URL dos Termos de Compra</Label>
                  <Input
                    placeholder="https://seuprojeto.com/termos"
                    value={checkoutTermsUrl}
                    onChange={(e) => setCheckoutTermsUrl(e.target.value)}
                  />
                </div>
                <div className="grid gap-2">
                  <Label>URL da Política de Privacidade</Label>
                  <Input
                    placeholder="https://seuprojeto.com/privacidade"
                    value={checkoutPrivacyUrl}
                    onChange={(e) => setCheckoutPrivacyUrl(e.target.value)}
                  />
                </div>
              </CardContent>
            </Card>

            {/* FAQ Editor */}
            <Card className="border-border bg-card lg:col-span-2">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="font-display flex items-center gap-2">
                      <HelpCircle className="h-5 w-5 text-primary" />
                      Perguntas Frequentes (FAQ)
                    </CardTitle>
                    <CardDescription>Adicione perguntas e respostas que aparecerão na página de suporte do aluno.</CardDescription>
                  </div>
                  <Button
                    size="sm"
                    className="gap-2"
                    onClick={() => setFaqItems([...faqItems, { question: "", answer: "" }])}
                  >
                    <Plus className="h-4 w-4" />
                    Adicionar Pergunta
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {faqItems.length === 0 ? (
                  <div className="py-8 text-center text-muted-foreground border border-dashed border-border rounded-lg">
                    <HelpCircle className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p>Nenhuma pergunta adicionada</p>
                    <p className="text-xs mt-1">Clique em "Adicionar Pergunta" para começar</p>
                  </div>
                ) : (
                  faqItems.map((item, index) => (
                    <div key={index} className="p-4 rounded-lg border border-border space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 space-y-3">
                          <div className="grid gap-1">
                            <Label className="text-xs">Pergunta</Label>
                            <Input
                              value={item.question}
                              onChange={(e) => {
                                const updated = [...faqItems];
                                updated[index] = { ...updated[index], question: e.target.value };
                                setFaqItems(updated);
                              }}
                              placeholder="Ex: Como acessar o certificado?"
                            />
                          </div>
                          <div className="grid gap-1">
                            <Label className="text-xs">Resposta</Label>
                            <Textarea
                              value={item.answer}
                              onChange={(e) => {
                                const updated = [...faqItems];
                                updated[index] = { ...updated[index], answer: e.target.value };
                                setFaqItems(updated);
                              }}
                              placeholder="Digite a resposta..."
                              rows={3}
                            />
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive hover:text-destructive flex-shrink-0"
                          onClick={() => setFaqItems(faqItems.filter((_, i) => i !== index))}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Integrations Tab */}
        <TabsContent value="integrations">
          <Card>
            <CardHeader><CardTitle className="font-display">Pagamentos e e-mail</CardTitle><CardDescription>Configure o Mercado Pago e o provedor que entrega o acesso aos alunos.</CardDescription></CardHeader>
            <CardContent><Button asChild><Link to="/admin/integrations">Abrir integrações</Link></Button></CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
