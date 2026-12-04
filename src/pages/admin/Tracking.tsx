import { useState, useEffect, useMemo } from "react";
import { useSaveTrackingConfig, useTrackingConfig, useTrackingVerify, useTrackingEvents } from "@/hooks/useTracking";
import { useProject } from "@/hooks/useProjects";
import { trackingApi } from "@/lib/api/tracking";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Save,
  Copy,
  Check,
  Code,
  Globe,
  Activity,
  Zap,
  Plus,
  Trash2,
  Eye,
  RefreshCw,
  ExternalLink,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import type { TrackingEvent } from "@/lib/types";

interface Pixel {
  id: string;
  name: string;
  type: "facebook" | "google" | "tiktok" | "taboola" | "clarity" | "custom";
  pixelId: string;
  accessToken?: string;
  enabled: boolean;
  events: string[];
}

function InstallCheck({ check }: { check?: { ok: boolean; detail: string; optional?: boolean } }) {
  if (!check) return null;
  const warn = !check.ok && !check.optional;
  return (
    <div className={`flex items-start gap-2 text-xs rounded-md border px-3 py-2 ${
      check.ok ? "border-emerald-500/30 text-emerald-400 bg-emerald-500/5" : check.optional ? "border-border text-muted-foreground" : "border-amber-500/30 text-amber-400 bg-amber-500/5"
    }`}>
      {check.ok ? <Check className="h-4 w-4 mt-0.5 shrink-0" /> : <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />}
      <span>{check.detail || (check.ok ? "Ok" : warn ? "Pendente" : "Opcional")}</span>
    </div>
  );
}

interface UTMConfig {
  source: string;
  medium: string;
  campaign: string;
  term: string;
  content: string;
}

export default function Tracking() {
  const { id: projectId } = useParams();
  const [copied, setCopied] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("script");
  const saveTrackingMutation = useSaveTrackingConfig(projectId || "");

  const { data: trackingConfig } = useTrackingConfig(projectId || "");
  const { data: project } = useProject(projectId || "");
  const { data: verify, isFetching: verifying, refetch: refetchVerify } = useTrackingVerify(projectId || "");
  const [eventType, setEventType] = useState("all");
  const [eventSource, setEventSource] = useState("all");
  const [eventPeriod, setEventPeriod] = useState("7d");
  const [eventOfferId, setEventOfferId] = useState("");
  const [eventSearch, setEventSearch] = useState("");
  const [offerDraft, setOfferDraft] = useState("");
  const [searchDraft, setSearchDraft] = useState("");
  const eventDateRange = useMemo(() => {
    if (eventPeriod === "all") return { startDate: undefined as string | undefined, endDate: undefined as string | undefined };
    const end = new Date();
    const start = new Date();
    if (eventPeriod === "24h") start.setDate(end.getDate() - 1);
    else if (eventPeriod === "30d") start.setDate(end.getDate() - 30);
    else start.setDate(end.getDate() - 7);
    return {
      startDate: start.toISOString().slice(0, 10),
      endDate: end.toISOString().slice(0, 10),
    };
  }, [eventPeriod]);
  const { data: recentEvents, isFetching: eventsLoading, refetch: refetchEvents } = useTrackingEvents({
    projectId,
    page: 1,
    limit: 50,
    type: eventType,
    source: eventSource,
    offerId: eventOfferId.trim() || undefined,
    q: eventSearch.trim() || undefined,
    ...eventDateRange,
  });
  const checkById = (id: string) => verify?.checks?.find((c) => c.id === id);
  const { user } = useAuth();
  const payDomain = (project as { payDomain?: string } | undefined)?.payDomain?.trim();
  const appDomain = (project as { appDomain?: string } | undefined)?.appDomain?.trim();
  const salesDomain = (project as { domain?: string } | undefined)?.domain?.trim();
  const checkoutBase = payDomain
    ? `https://${payDomain.replace(/^https?:\/\//, "")}`
    : window.location.origin;
  const scriptHost = appDomain || (typeof window !== "undefined" ? window.location.host : "localhost");

  const [pixels, setPixels] = useState<Pixel[]>([]);
  const [fbPixelId, setFbPixelId] = useState("");
  const [fbAccessToken, setFbAccessToken] = useState("");
  const [metaTestCode, setMetaTestCode] = useState("");
  const [metaTesting, setMetaTesting] = useState(false);
  const [metaTestResult, setMetaTestResult] = useState("");
  useEffect(() => {
    setMetaTestCode("");
    setMetaTestResult("");
  }, [projectId]);
  const [clarityId, setClarityId] = useState("");
  const [gaId, setGaId] = useState("");
  const [tiktokPixelId, setTiktokPixelId] = useState("");
  const [eventFlags, setEventFlags] = useState<Record<string, boolean>>({
    PageView: true,
    ViewContent: true,
    ClickCTA: true,
    InitiateCheckout: true,
    AddPaymentInfo: true,
    Purchase: true,
    FirstAccess: true,
  });
  const [utmConfig, setUtmConfig] = useState<UTMConfig>({
    source: "",
    medium: "",
    campaign: "",
    term: "",
    content: "",
  });
  const [testOpen, setTestOpen] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    eventOk: boolean;
    eventError?: string;
    events: TrackingEvent[];
    eventsError?: string;
    pixelsEnabled: number;
    pixelsTotal: number;
  } | null>(null);

  useEffect(() => {
    const settings = (project as any)?.settings || trackingConfig?.settings;
    if (!settings) return;
    if (typeof settings.fbPixelId === "string") setFbPixelId(settings.fbPixelId);
    setFbAccessToken(typeof settings.fbAccessToken === "string" ? settings.fbAccessToken : "");
    if (typeof settings.clarityId === "string") setClarityId(settings.clarityId);
    if (typeof settings.gaId === "string") setGaId(settings.gaId);
    if (typeof settings.tiktokPixelId === "string") setTiktokPixelId(settings.tiktokPixelId);
    if (settings.trackingEvents && typeof settings.trackingEvents === "object") {
      setEventFlags((prev) => ({ ...prev, ...settings.trackingEvents }));
    }
  }, [project, trackingConfig]);

  const handleSaveTracking = () => {
    saveTrackingMutation.mutate({
      settingsPatch: {
        fbPixelId: fbPixelId.trim(),
        fbAccessToken: fbAccessToken.trim(),
        clarityId: clarityId.trim(),
        gaId: gaId.trim(),
        tiktokPixelId: tiktokPixelId.trim(),
        trackingEvents: eventFlags,
      },
    });
  };

  const trackingScript = `<!-- ESTRUTURA DIGITAL Tracking Script — cole ANTES de </head> na página de vendas (${salesDomain || "localhost"}) -->
<script
  src="https://${scriptHost}/tracking.js"
  data-project="${projectId || "PROJECT_ID"}"
  data-company="${user?.companyId || "COMPANY_ID"}"
  async></script>
<!-- End ESTRUTURA DIGITAL Tracking Script -->`;

  const generateUTMUrl = () => {
    const baseUrl = checkoutBase;
    const params = new URLSearchParams();
    
    if (utmConfig.source) params.append("utm_source", utmConfig.source);
    if (utmConfig.medium) params.append("utm_medium", utmConfig.medium);
    if (utmConfig.campaign) params.append("utm_campaign", utmConfig.campaign);
    if (utmConfig.term) params.append("utm_term", utmConfig.term);
    if (utmConfig.content) params.append("utm_content", utmConfig.content);

    const queryString = params.toString();
    return queryString ? `${baseUrl}?${queryString}` : baseUrl;
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
  };

  const handleTestTracking = async () => {
    if (!projectId) {
      toast.error("Projeto não encontrado para testar o tracking.");
      return;
    }

    setTestOpen(true);
    setTesting(true);
    setTestResult(null);

    let eventOk = false;
    let eventError: string | undefined;
    let events: TrackingEvent[] = [];
    let eventsError: string | undefined;

    try {
      await trackingApi.track({
        type: "page_view",
        projectId,
        data: {
          source: "admin_test",
          test: true,
        },
      });
      eventOk = true;
    } catch (err) {
      eventError = err instanceof Error ? err.message : "Falha ao enviar evento de teste";
    }

    try {
      const listed = await trackingApi.listEvents({ projectId, page: 1, limit: 8 });
      events = listed.data || [];
    } catch (err) {
      const axiosErr = err as { response?: { data?: { error?: string } }; message?: string };
      eventsError =
        axiosErr.response?.data?.error ||
        axiosErr.message ||
        "Não foi possível listar eventos recentes";
    }

    const configured = [fbPixelId, clarityId, gaId, tiktokPixelId].filter((v) => v.trim()).length;

    setTestResult({
      eventOk,
      eventError,
      events,
      eventsError,
      pixelsEnabled: configured,
      pixelsTotal: 4,
    });
    setTesting(false);

    if (eventOk) {
      toast.success("Evento de teste enviado.");
    } else {
      toast.error(eventError || "Falha no teste de tracking.");
    }
  };

  async function testSavedMetaConnection() {
    if (!projectId || metaTesting) return;
    setMetaTesting(true);
    setMetaTestResult("");
    try {
      const result = await trackingApi.testMeta(projectId, metaTestCode.trim());
      setMetaTestResult(`A Meta recebeu o evento de diagnóstico. ID ${result.eventId}.`);
    } catch (error) {
      const apiError = error as { response?: { data?: { error?: string } } };
      setMetaTestResult(apiError.response?.data?.error || "O teste não foi confirmado. Tente novamente.");
    } finally {
      setMetaTesting(false);
    }
  }

  const addPixel = (type: Pixel["type"]) => {
    const typeNames = {
      facebook: "Facebook Pixel",
      google: "Google Ads",
      tiktok: "TikTok Pixel",
      taboola: "Taboola Pixel",
      clarity: "Microsoft Clarity",
      custom: "Script Personalizado",
    };
    setPixels([
      ...pixels,
      {
        id: Date.now().toString(),
        name: typeNames[type],
        type,
        pixelId: "",
        enabled: true,
        events: [],
      },
    ]);
  };

  const removePixel = (id: string) => {
    setPixels(pixels.filter((p) => p.id !== id));
  };

  const getPixelIcon = (type: Pixel["type"]) => {
    switch (type) {
      case "facebook":
        return (
          <svg viewBox="0 0 24 24" className="w-6 h-6" fill="#1877F2">
            <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
          </svg>
        );
      case "google":
        return (
          <svg viewBox="0 0 24 24" className="w-6 h-6">
            <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
            <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
            <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
            <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
          </svg>
        );
      case "tiktok":
        return (
          <svg viewBox="0 0 24 24" className="w-6 h-6" fill="currentColor">
            <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.27 6.27 0 00-.79-.05 6.34 6.34 0 00-6.34 6.34 6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.33-6.34V8.69a8.19 8.19 0 004.79 1.53V6.77a4.85 4.85 0 01-1.02-.08z" />
          </svg>
        );
      case "taboola":
        return (
          <svg viewBox="0 0 24 24" className="w-6 h-6" fill="#00ABE6">
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 14H9V8h2v8zm4 0h-2V8h2v8z" />
          </svg>
        );
      default:
        return <Code className="w-6 h-6 text-muted-foreground" />;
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
        <div className="flex items-center gap-4">
          <Link to="/admin/projects">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div>
            <h1 className="font-display text-2xl font-bold">Tracking & Rastreamento</h1>
            <p className="text-muted-foreground">{project?.name || "Projeto"}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            className="gap-2"
            onClick={handleTestTracking}
            disabled={testing}
          >
            {testing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            Testar Tracking
          </Button>
          <Button className="gap-2" onClick={handleSaveTracking} disabled={saveTrackingMutation.isPending}>
            <Save className="h-4 w-4" />
            Salvar
          </Button>
        </div>
      </motion.div>

      {/* Info Alert */}
      <Alert className="border-primary/50 bg-primary/5">
        <Activity className="h-4 w-4" />
        <AlertDescription>
          Pixel, token da API de Conversões (CAPI) e Clarity desta tela gravam na configuração do
          projeto — o mesmo lugar que o checkout <strong>{payDomain || "pay.*"}</strong> usa.
          A página de vendas externa só rastreia se o pixel/script estiver nela (o checkout já dispara
          ViewContent, InitiateCheckout e Purchase).
        </AlertDescription>
      </Alert>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid grid-cols-4 w-full md:w-auto md:inline-grid">
          <TabsTrigger value="script" className="gap-2">
            <Code className="h-4 w-4" />
            Script
          </TabsTrigger>
          <TabsTrigger value="pixels" className="gap-2">
            <Zap className="h-4 w-4" />
            Pixels
          </TabsTrigger>
          <TabsTrigger value="utm" className="gap-2">
            <Globe className="h-4 w-4" />
            UTM Builder
          </TabsTrigger>
          <TabsTrigger value="events" className="gap-2">
            <Activity className="h-4 w-4" />
            Eventos
          </TabsTrigger>
        </TabsList>

        {/* Script Tab */}
        <TabsContent value="script" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Code className="h-5 w-5 text-primary" />
                Script de Rastreamento
              </CardTitle>
              <CardDescription>
                Adicione este script em sua página de vendas para rastrear visitantes e
                conversões.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <InstallCheck check={checkById("script_file")} />
                <InstallCheck check={checkById("script_sales")} />
              </div>
              <Button variant="outline" size="sm" className="gap-2" onClick={() => refetchVerify()} disabled={verifying}>
                {verifying ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                Verificar instalação
              </Button>
              <div className="relative">
                <pre className="p-4 bg-muted rounded-lg text-sm overflow-x-auto font-mono">
                  {trackingScript}
                </pre>
                <Button
                  size="sm"
                  className="absolute top-2 right-2 gap-2"
                  onClick={() => handleCopy(trackingScript, "script")}
                >
                  {copied === "script" ? (
                    <>
                      <Check className="h-4 w-4" />
                      Copiado!
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      Copiar
                    </>
                  )}
                </Button>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="p-4 border rounded-lg">
                  <h4 className="font-medium mb-2">📍 Onde adicionar?</h4>
                  <p className="text-sm text-muted-foreground">
                    Adicione este script antes da tag {`</head>`} em sua página de vendas.
                  </p>
                </div>
                <div className="p-4 border rounded-lg">
                  <h4 className="font-medium mb-2">🔄 Eventos automáticos</h4>
                  <p className="text-sm text-muted-foreground">
                    O script rastreia automaticamente PageView, clicks e scroll.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Eventos Personalizados</CardTitle>
              <CardDescription>
                Dispare eventos personalizados em sua página de vendas.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="p-4 bg-muted rounded-lg">
                  <h4 className="font-medium mb-2">Clique no CTA</h4>
                  <pre className="text-sm font-mono text-muted-foreground">
                    {`estruturadigitalFree('track', 'ClickCTA', { button: 'comprar' });`}
                  </pre>
                </div>
                <div className="p-4 bg-muted rounded-lg">
                  <h4 className="font-medium mb-2">Scroll até o Final</h4>
                  <pre className="text-sm font-mono text-muted-foreground">
                    {`estruturadigitalFree('track', 'ScrollComplete', { page: 'vendas' });`}
                  </pre>
                </div>
                <div className="p-4 bg-muted rounded-lg">
                  <h4 className="font-medium mb-2">Assistiu Vídeo</h4>
                  <pre className="text-sm font-mono text-muted-foreground">
                    {`estruturadigitalFree('track', 'VideoWatch', { percent: 50 });`}
                  </pre>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Pixels Tab */}
        <TabsContent value="pixels" className="space-y-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-display font-semibold">Pixels Configurados</h2>
              <p className="text-muted-foreground">
                Os mesmos IDs valem na página de vendas e no checkout. Salve para persistir.
              </p>
            </div>
            <Button variant="outline" className="gap-2 shrink-0" onClick={() => refetchVerify()} disabled={verifying}>
              {verifying ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              Verificar no site
            </Button>
          </div>

          <Card>
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center gap-3">
                <svg viewBox="0 0 24 24" className="w-7 h-7 shrink-0" fill="#1877F2"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" /></svg>
                <div>
                  <p className="font-medium">Meta (Facebook / Instagram)</p>
                  <p className="text-xs text-muted-foreground">Pixel no navegador + API de Conversões no servidor</p>
                </div>
              </div>
              <div className="grid gap-2">
                <Label>Pixel ID</Label>
                <Input className="font-mono" value={fbPixelId} onChange={(e) => setFbPixelId(e.target.value)} placeholder="Informe o ID do seu Pixel" />
              </div>
              <div className="grid gap-2">
                <Label>Access Token — API de Conversões (CAPI)</Label>
                <Input type="password" className="font-mono" value={fbAccessToken} onChange={(e) => setFbAccessToken(e.target.value)} placeholder="EAA... (Events Manager → Configurações → API de conversões)" />
                <p className="text-xs text-muted-foreground">Sem este token o Meta só vê o que o navegador envia. Com ele o servidor envia as conversões com o mesmo ID usado pelo Pixel.</p>
              </div>
              <InstallCheck check={checkById("facebook")} />
              <InstallCheck check={checkById("capi")} />
              <div className="grid gap-2">
                <Label htmlFor="meta-test-code">Código da aba Testar eventos da Meta</Label>
                <Input id="meta-test-code" value={metaTestCode} onChange={e => {
                  setMetaTestCode(e.target.value.toUpperCase());
                  setMetaTestResult("");
                }} placeholder="Código TEST" autoComplete="off" maxLength={36} />
                <p className="text-xs text-muted-foreground">O teste usa o Pixel e o token salvos e envia o IP e o navegador desta sessão.</p>
                <Button variant="outline" className="justify-self-start"
                  disabled={metaTesting || !/^TEST[A-Z0-9]{1,32}$/.test(metaTestCode.trim())} onClick={testSavedMetaConnection}>
                  {metaTesting ? "Enviando teste…" : "Testar conexão com a Meta"}
                </Button>
                {metaTestResult && <p role="status" className="text-sm">{metaTestResult}</p>}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center gap-3">
                <svg viewBox="0 0 24 24" className="w-7 h-7 shrink-0" fill="#6B57FF">
                  <path d="M12 2a10 10 0 100 20 10 10 0 000-20zm0 3.2a2.4 2.4 0 110 4.8 2.4 2.4 0 010-4.8zM6.6 18.1a6.6 6.6 0 0110.8 0 8.3 8.3 0 01-10.8 0z" />
                </svg>
                <div>
                  <p className="font-medium">Microsoft Clarity</p>
                  <p className="text-xs text-muted-foreground">Mapa de calor e gravação de sessão na vendas e no checkout</p>
                </div>
              </div>
              <div className="grid gap-2">
                <Label>Clarity Project ID</Label>
                <Input className="font-mono" value={clarityId} onChange={(e) => setClarityId(e.target.value)} placeholder="Ex: abcdef1234" />
              </div>
              <InstallCheck check={checkById("clarity")} />
            </CardContent>
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardContent className="p-6 space-y-3">
                <p className="font-medium">Google Analytics / Ads</p>
                <Input className="font-mono" value={gaId} onChange={(e) => setGaId(e.target.value)} placeholder="G-XXXXXXXX ou AW-XXXX" />
                <InstallCheck check={checkById("google")} />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6 space-y-3">
                <p className="font-medium">TikTok Pixel</p>
                <Input className="font-mono" value={tiktokPixelId} onChange={(e) => setTiktokPixelId(e.target.value)} placeholder="Cxxxxxxxx" />
                <InstallCheck check={checkById("tiktok")} />
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* UTM Builder Tab */}
        <TabsContent value="utm" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Globe className="h-5 w-5 text-primary" />
                UTM Builder
              </CardTitle>
              <CardDescription>
                Crie URLs com parâmetros UTM para rastrear suas campanhas.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="grid gap-2">
                  <Label>utm_source (Origem)</Label>
                  <Input
                    value={utmConfig.source}
                    onChange={(e) =>
                      setUtmConfig({ ...utmConfig, source: e.target.value })
                    }
                    placeholder="facebook, google, instagram"
                  />
                </div>
                <div className="grid gap-2">
                  <Label>utm_medium (Mídia)</Label>
                  <Input
                    value={utmConfig.medium}
                    onChange={(e) =>
                      setUtmConfig({ ...utmConfig, medium: e.target.value })
                    }
                    placeholder="cpc, email, social"
                  />
                </div>
                <div className="grid gap-2">
                  <Label>utm_campaign (Campanha)</Label>
                  <Input
                    value={utmConfig.campaign}
                    onChange={(e) =>
                      setUtmConfig({ ...utmConfig, campaign: e.target.value })
                    }
                    placeholder="black_friday_2025"
                  />
                </div>
                <div className="grid gap-2">
                  <Label>utm_term (Termo)</Label>
                  <Input
                    value={utmConfig.term}
                    onChange={(e) =>
                      setUtmConfig({ ...utmConfig, term: e.target.value })
                    }
                    placeholder="curso_firebase"
                  />
                </div>
                <div className="grid gap-2 md:col-span-2">
                  <Label>utm_content (Conteúdo)</Label>
                  <Input
                    value={utmConfig.content}
                    onChange={(e) =>
                      setUtmConfig({ ...utmConfig, content: e.target.value })
                    }
                    placeholder="banner_principal, video_depoimento"
                  />
                </div>
              </div>

              <div className="pt-4 border-t">
                <Label>URL Gerada</Label>
                <div className="mt-2 flex gap-2">
                  <Input value={generateUTMUrl()} readOnly className="font-mono text-sm" />
                  <Button
                    className="shrink-0 gap-2"
                    onClick={() => handleCopy(generateUTMUrl(), "utm")}
                  >
                    {copied === "utm" ? (
                      <>
                        <Check className="h-4 w-4" />
                        Copiado!
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4" />
                        Copiar
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Templates de UTM</CardTitle>
              <CardDescription>UTMs pré-configurados para suas campanhas.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 md:grid-cols-2">
                {[
                  {
                    name: "Facebook Ads - Feed",
                    config: {
                      source: "facebook",
                      medium: "paid",
                      campaign: "curso_firebase",
                      content: "feed_desktop",
                    },
                  },
                  {
                    name: "Google Ads - Search",
                    config: {
                      source: "google",
                      medium: "cpc",
                      campaign: "curso_firebase",
                      term: "{keyword}",
                    },
                  },
                  {
                    name: "Instagram Stories",
                    config: {
                      source: "instagram",
                      medium: "paid",
                      campaign: "curso_firebase",
                      content: "stories",
                    },
                  },
                  {
                    name: "Email Marketing",
                    config: {
                      source: "email",
                      medium: "newsletter",
                      campaign: "lancamento",
                    },
                  },
                ].map((template) => (
                  <Button
                    key={template.name}
                    variant="outline"
                    className="justify-start h-auto p-4"
                    onClick={() =>
                      setUtmConfig({
                        source: template.config.source || "",
                        medium: template.config.medium || "",
                        campaign: template.config.campaign || "",
                        term: template.config.term || "",
                        content: template.config.content || "",
                      })
                    }
                  >
                    <div className="text-left">
                      <p className="font-medium">{template.name}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {template.config.source} / {template.config.medium}
                      </p>
                    </div>
                  </Button>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Events Tab */}
        <TabsContent value="events" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Eventos recentes deste projeto</CardTitle>
              <CardDescription>
                Filtre por tipo, origem, oferta, período ou trecho da URL.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 md:grid-cols-4">
                <div className="grid gap-1.5">
                  <Label className="text-xs">Tipo</Label>
                  <Select value={eventType} onValueChange={setEventType}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Todos</SelectItem>
                      <SelectItem value="PageView">PageView</SelectItem>
                      <SelectItem value="page_view">page_view</SelectItem>
                      <SelectItem value="ViewContent">ViewContent</SelectItem>
                      <SelectItem value="ClickCTA">ClickCTA</SelectItem>
                      <SelectItem value="InitiateCheckout">InitiateCheckout</SelectItem>
                      <SelectItem value="checkout_start">checkout_start</SelectItem>
                      <SelectItem value="lead">lead</SelectItem>
                      <SelectItem value="add_payment_info">add_payment_info</SelectItem>
                      <SelectItem value="purchase">purchase</SelectItem>
                      <SelectItem value="Purchase">Purchase</SelectItem>
                      <SelectItem value="ScrollComplete">ScrollComplete</SelectItem>
                      <SelectItem value="VideoWatch">VideoWatch</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-1.5">
                  <Label className="text-xs">Origem</Label>
                  <Select value={eventSource} onValueChange={setEventSource}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Todas</SelectItem>
                      <SelectItem value="direct">direct</SelectItem>
                      <SelectItem value="paid">paid</SelectItem>
                      <SelectItem value="organic">organic / google</SelectItem>
                      <SelectItem value="facebook">facebook</SelectItem>
                      <SelectItem value="instagram">instagram</SelectItem>
                      <SelectItem value="tiktok">tiktok</SelectItem>
                      <SelectItem value="tracking.js">tracking.js</SelectItem>
                      <SelectItem value="admin_test">admin_test</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-1.5">
                  <Label className="text-xs">Período</Label>
                  <Select value={eventPeriod} onValueChange={setEventPeriod}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="24h">Últimas 24h</SelectItem>
                      <SelectItem value="7d">7 dias</SelectItem>
                      <SelectItem value="30d">30 dias</SelectItem>
                      <SelectItem value="all">Janela recente</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-1.5">
                  <Label className="text-xs">ID da oferta</Label>
                  <Input
                    value={offerDraft}
                    onChange={(e) => setOfferDraft(e.target.value)}
                    placeholder="ZZNbVc0…"
                    className="font-mono text-xs"
                  />
                </div>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                <div className="grid gap-1.5 flex-1">
                  <Label className="text-xs">Buscar (URL, página, produto)</Label>
                  <Input
                    value={searchDraft}
                    onChange={(e) => setSearchDraft(e.target.value)}
                    placeholder="pagina-de-vendas, checkout…"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        setEventSearch(searchDraft);
                        setEventOfferId(offerDraft);
                      }
                    }}
                  />
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setEventSearch(searchDraft);
                      setEventOfferId(offerDraft);
                    }}
                  >
                    Filtrar
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setEventType("all");
                      setEventSource("all");
                      setEventPeriod("7d");
                      setEventOfferId("");
                      setEventSearch("");
                      setOfferDraft("");
                      setSearchDraft("");
                    }}
                  >
                    Limpar
                  </Button>
                  <Button variant="outline" size="icon" onClick={() => refetchEvents()} disabled={eventsLoading}>
                    <RefreshCw className={`h-4 w-4 ${eventsLoading ? "animate-spin" : ""}`} />
                  </Button>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                {(recentEvents?.data || []).length} evento(s) nesta janela
                {recentEvents && typeof (recentEvents as any).total === "number"
                  ? ` · ${(recentEvents as any).total} após filtro`
                  : ""}
              </p>
              {(recentEvents?.data || []).length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Ainda não há eventos. Instale o script deste projeto na landing e abra o checkout.
                </p>
              ) : (
                <ul className="space-y-2 text-sm max-h-[28rem] overflow-y-auto">
                  {(recentEvents?.data || []).map((ev: TrackingEvent & Record<string, any>) => {
                    const d = (ev.data || {}) as Record<string, any>;
                    const url = String(ev.url || d.url || d.href || "");
                    const offerFromUrl = url.match(/\/checkout\/([^/?#]+)/)?.[1] || "";
                    const product = ev.productName || ev.productId || d.productId || "";
                    const offerId = ev.offerId || d.offerId || offerFromUrl || "";
                    const offer = ev.offerName
                      ? `${ev.offerName}${offerId ? ` · ${offerId}` : ""}`
                      : offerId;
                    const origem = ev.utm?.source || ev.attribution?.source || d.channel || d.source || "";
                    const title = ev.pageTitle || d.title || "";
                    return (
                      <li key={ev.id} className="rounded-md border px-3 py-2 space-y-1">
                        <div className="flex justify-between gap-3">
                          <span className="font-mono font-medium">{ev.type}</span>
                          <span className="text-muted-foreground text-xs shrink-0">
                            {ev.timestamp || ev.createdAt
                              ? new Date((ev.timestamp || ev.createdAt) as string).toLocaleString("pt-BR")
                              : ""}
                          </span>
                        </div>
                        {url && (
                          <p className="text-xs text-muted-foreground break-all">
                            <span className="text-foreground/70">URL: </span>
                            {url}
                          </p>
                        )}
                        {(product || offer) && (
                          <p className="text-xs text-muted-foreground">
                            {product && <><span className="text-foreground/70">Produto: </span>{product}{" "}</>}
                            {offer && <><span className="text-foreground/70">Oferta: </span>{offer}</>}
                          </p>
                        )}
                        {(origem || title) && (
                          <p className="text-xs text-muted-foreground truncate">
                            {origem && <><span className="text-foreground/70">Origem: </span>{origem}{" "}</>}
                            {title && <><span className="text-foreground/70">Página: </span>{title}</>}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Eventos do Funil</CardTitle>
              <CardDescription>
                Liga ou desliga o disparo automático. Salve no topo da página para gravar.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {[
                  {
                    name: "PageView",
                    description: "Visualização da página de vendas",
                    trigger: "Automático",
                    color: "bg-blue-500",
                  },
                  {
                    name: "ViewContent",
                    description: "Scroll até 50% da página",
                    trigger: "Automático",
                    color: "bg-cyan-500",
                  },
                  {
                    name: "ClickCTA",
                    description: "Clique no botão de compra",
                    trigger: "Automático",
                    color: "bg-green-500",
                  },
                  {
                    name: "InitiateCheckout",
                    description: "Visualização do checkout",
                    trigger: "Automático",
                    color: "bg-yellow-500",
                  },
                  {
                    name: "AddPaymentInfo",
                    description: "Preencheu dados de pagamento",
                    trigger: "Automático",
                    color: "bg-orange-500",
                  },
                  {
                    name: "Purchase",
                    description: "Compra confirmada",
                    trigger: "Automático",
                    color: "bg-emerald-500",
                  },
                  {
                    name: "FirstAccess",
                    description: "Primeiro acesso à plataforma",
                    trigger: "Automático",
                    color: "bg-purple-500",
                  },
                ].map((event, index) => (
                  <div
                    key={event.name}
                    className="flex items-center gap-4 p-4 border rounded-lg"
                  >
                    <div
                      className={`h-3 w-3 rounded-full ${event.color}`}
                    />
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-medium">{event.name}</span>
                        <Badge variant="outline" className="text-xs">
                          {event.trigger}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">{event.description}</p>
                    </div>
                    <Switch
                      checked={eventFlags[event.name] !== false}
                      onCheckedChange={(checked) =>
                        setEventFlags((prev) => ({ ...prev, [event.name]: checked }))
                      }
                    />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={testOpen} onOpenChange={setTestOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Teste de Tracking</DialogTitle>
            <DialogDescription>
              Enviamos um evento de prova (PageView) e consultamos os eventos recentes deste projeto.
            </DialogDescription>
          </DialogHeader>

          {testing && !testResult ? (
            <div className="flex items-center gap-3 py-6 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Enviando evento de teste…
            </div>
          ) : testResult ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-lg border p-3">
                {testResult.eventOk ? (
                  <Check className="mt-0.5 h-4 w-4 text-emerald-500" />
                ) : (
                  <AlertCircle className="mt-0.5 h-4 w-4 text-destructive" />
                )}
                <div>
                  <p className="text-sm font-medium">
                    {testResult.eventOk
                      ? "Evento de teste enviado com sucesso"
                      : "Falha ao enviar evento de teste"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {testResult.eventOk
                      ? "A API de tracking recebeu um PageView de origem admin_test."
                      : testResult.eventError}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-lg border p-3">
                <Zap className="mt-0.5 h-4 w-4 text-primary" />
                <div>
                  <p className="text-sm font-medium">Pixels configurados</p>
                  <p className="text-xs text-muted-foreground">
                    {testResult.pixelsTotal === 0
                      ? "Nenhum pixel cadastrado. Adicione na aba Pixels e salve."
                      : `${testResult.pixelsEnabled} de ${testResult.pixelsTotal} com ID e ativos.`}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-sm font-medium">Eventos recentes</p>
                {testResult.eventsError ? (
                  <p className="text-xs text-muted-foreground">{testResult.eventsError}</p>
                ) : testResult.events.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    Nenhum evento listado ainda. O teste pode levar alguns segundos para aparecer
                    (processamento assíncrono).
                  </p>
                ) : (
                  <ul className="max-h-48 space-y-2 overflow-y-auto text-xs">
                    {testResult.events.map((ev) => (
                      <li
                        key={ev.id}
                        className="flex items-center justify-between rounded-md border px-3 py-2"
                      >
                        <span className="font-mono">{ev.type}</span>
                        <span className="text-muted-foreground">
                          {(() => {
                            const raw =
                              (ev as TrackingEvent & { timestamp?: string }).timestamp ||
                              ev.createdAt;
                            return raw ? new Date(raw as string).toLocaleString("pt-BR") : "";
                          })()}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <Button
                variant="outline"
                className="w-full gap-2"
                onClick={handleTestTracking}
                disabled={testing}
              >
                {testing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
                Testar novamente
              </Button>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
