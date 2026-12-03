import { useState, useMemo, useCallback, useEffect } from "react";
import { motion } from "framer-motion";
import { useNavigate, useLocation, useSearchParams } from "react-router-dom";
import { Mail, Lock, Eye, EyeOff, ArrowRight, Loader2 } from "lucide-react";
import api from "@/lib/api/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";

export default function StudentLogin() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { login, isAuthenticated } = useAuth();
  const { toast } = useToast();

  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isForgotLoading, setIsForgotLoading] = useState(false);

  const from = (location.state as { from?: { pathname: string } })?.from?.pathname || "/student";

  const slug = searchParams.get("slug");
  const [projectContext, setProjectContext] = useState<any>(null);

  useEffect(() => {
    if (isAuthenticated) navigate(from, { replace: true });
  }, [isAuthenticated, from, navigate]);

  useEffect(() => {
    if (searchParams.get("magic") === "invalid") {
      toast({
        title: "Link inválido",
        description: "Entre com e-mail e senha ou peça um novo acesso ao suporte.",
        variant: "destructive",
      });
    }
    // só no mount — o toast do hook não é estável
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!slug) {
      // 1. Try localStorage/sessionStorage first (instant, covers PWA re-launches)
      try {
        const stored = localStorage.getItem("projectContext") || sessionStorage.getItem("projectContext");
        if (stored) {
          setProjectContext(JSON.parse(stored));
          return;
        }
      } catch {
        // ignore parse errors
      }

      // 2. Resolve by hostname for custom domains (first visit, no cache yet)
      const hostname = window.location.hostname;
      const isDefaultDomain =
        hostname === 'localhost' ||
        hostname.endsWith('localhost') ||
        hostname.endsWith('lovable.app') ||
        hostname.endsWith('lovableproject.com');

      if (!isDefaultDomain) {
        api.get(`/public/project-by-domain?domain=${encodeURIComponent(hostname)}`)
          .then(({ data }) => {
            sessionStorage.setItem("projectContext", JSON.stringify(data));
            localStorage.setItem("projectContext", JSON.stringify(data));
            setProjectContext(data);
          })
          .catch(() => setProjectContext(null));
        return;
      }

      setProjectContext(null);
      return;
    }

    try {
      const storedSlug = sessionStorage.getItem("projectSlug");
      const stored = sessionStorage.getItem("projectContext");
      if (storedSlug === slug && stored) {
        setProjectContext(JSON.parse(stored));
        return;
      }
    } catch (err) {
      void err;
    }

    api.get(`/public/project-by-slug/${slug}`)
      .then(({ data }) => {
        sessionStorage.setItem("projectSlug", slug);
        sessionStorage.setItem("projectContext", JSON.stringify(data));
        // Also persist in localStorage so PWA re-launches restore branding
        localStorage.setItem("projectContext", JSON.stringify(data));
        setProjectContext(data);
      })
      .catch(() => {
        setProjectContext(null);
      });
  }, [slug]);

  const projectName = projectContext?.branding?.name || projectContext?.name;
  // Os banners de boas-vindas têm fundo escuro (degradê + overlay), então usam a
  // versão dark do logo (texto branco). Cai para o logo padrão se não houver.
  const projectLogoDark = projectContext?.theme?.logoDark || projectContext?.theme?.logo;
  const loginBgUrl = projectContext?.settings?.loginBgUrl;
  const loginSupportWhatsapp = projectContext?.settings?.loginSupport?.whatsapp as string | undefined;
  const loginSupportWhatsappMessage = projectContext?.settings?.loginSupport?.whatsappMessage as string | undefined;
  const loginLayout = (projectContext?.settings?.loginLayout as string | undefined) || "left";
  const loginWelcomeText = projectContext?.settings?.loginWelcomeText as string | undefined;
  const welcomeTitle = loginWelcomeText || (projectName ? `Bem-vindo ao ${projectName}` : "Bem-vindo de volta!");

  useEffect(() => {
    if (!projectContext) return;

    const hexToHSL = (hex: string): string | null => {
      const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
      if (!result) return null;
      let r = parseInt(result[1], 16) / 255;
      let g = parseInt(result[2], 16) / 255;
      let b = parseInt(result[3], 16) / 255;
      const max = Math.max(r, g, b), min = Math.min(r, g, b);
      let h = 0, s = 0, l = (max + min) / 2;
      if (max !== min) {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        switch (max) {
          case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
          case g: h = ((b - r) / d + 2) / 6; break;
          case b: h = ((r - g) / d + 4) / 6; break;
        }
      }
      return `${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
    };

    const root = document.documentElement;
    const isDark = root.classList.contains("dark");
    const settings = projectContext?.settings as any;
    const palette = settings?.colors?.[isDark ? "dark" : "light"] || settings?.colors?.light;

    const primaryHex = palette?.primary || projectContext?.theme?.primaryColor;
    const secondaryHex = palette?.secondary || projectContext?.theme?.secondaryColor;
    const backgroundHex = palette?.background;
    const foregroundHex = palette?.foreground;
    const cardHex = palette?.card;

    if (primaryHex) {
      const hsl = hexToHSL(primaryHex);
      if (hsl) {
        root.style.setProperty("--primary", hsl);
        root.style.setProperty("--ring", hsl);
      }
    }
    if (secondaryHex) {
      const hsl = hexToHSL(secondaryHex);
      if (hsl) root.style.setProperty("--secondary", hsl);
    }
    if (backgroundHex) {
      const hsl = hexToHSL(backgroundHex);
      if (hsl) root.style.setProperty("--background", hsl);
    }
    if (foregroundHex) {
      const hsl = hexToHSL(foregroundHex);
      if (hsl) root.style.setProperty("--foreground", hsl);
    }
    if (cardHex) {
      const hsl = hexToHSL(cardHex);
      if (hsl) root.style.setProperty("--card", hsl);
    }

    const primaryGradient = projectContext?.theme?.primaryGradient;
    const secondaryGradient = projectContext?.theme?.secondaryGradient;

    if (primaryGradient) {
      root.style.setProperty("--gradient-primary", primaryGradient);
    } else {
      root.style.setProperty("--gradient-primary", "linear-gradient(135deg, hsl(var(--primary)) 0%, hsl(var(--secondary)) 100%)");
    }

    if (secondaryGradient) {
      root.style.setProperty("--gradient-glow", secondaryGradient);
    } else {
      root.style.setProperty("--gradient-glow", "linear-gradient(135deg, hsl(var(--primary) / 0.2) 0%, hsl(var(--secondary) / 0.2) 100%)");
    }

    root.style.setProperty("--shadow-glow", "0 0 40px -10px hsl(var(--primary) / 0.5)");

    // Não limpamos as CSS vars na desmontagem: ao ir do login para a área do aluno,
    // remover o tema aqui causava um flash do tema Estrutura Digital padrão antes do
    // StudentLayout reaplicar. O tema persiste e só é removido no logout.
  }, [projectContext]);

  const loginWhatsappHref = useMemo(() => {
    // Check if loginSupportWhatsapp is available, if not fallback to general support whatsapp
    const whatsapp = loginSupportWhatsapp || (projectContext?.settings?.support?.whatsapp as string | undefined);
    
    if (!whatsapp) return null;
    
    // Clean the number - remove non-digits
    const cleanNumber = whatsapp.replace(/\D/g, '');
    if (!cleanNumber) return null;

    const base = `https://wa.me/${cleanNumber}`;
    const defaultText = projectName
      ? `Olá, estou com dificuldade de acesso à área de membros de ${projectName}.`
      : "Olá, estou com dificuldade de acesso à área de membros.";
    const message = loginSupportWhatsappMessage || defaultText;
    return `${base}?text=${encodeURIComponent(message)}`;
  }, [loginSupportWhatsapp, loginSupportWhatsappMessage, projectName, projectContext]);

  // Inject tenant PWA manifest so "Add to Home Screen" shows the project's
  // icon and name instead of the generic Estrutura Digital fallback.
  useEffect(() => {
    if (!projectContext?.companyId || !projectContext?.projectId) return;
    const apiBase = import.meta.env.VITE_API_BASE_URL || '/api/v1';
    const manifestUrl = `${apiBase}/pwa/manifest?companyId=${projectContext.companyId}&projectId=${projectContext.projectId}&t=${Date.now()}`;
    let link = document.querySelector('link[rel="manifest"]') as HTMLLinkElement | null;
    if (!link) {
      link = document.createElement('link');
      link.rel = 'manifest';
      document.head.appendChild(link);
    }
    link.href = manifestUrl;
  }, [projectContext?.companyId, projectContext?.projectId]);

  // Apply favicon for login page
  useEffect(() => {
    const faviconUrl = projectContext?.theme?.favicon;
    let link = document.querySelector("link[rel~='icon']") as HTMLLinkElement;
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }

    if (faviconUrl) {
      link.href = faviconUrl;
    } else {
      link.href = '/estrutura-icon.svg';
    }

    // Cleanup not strictly necessary here as navigating away will likely reload or hit another layout that handles favicon
    // But good practice if we were SPA navigating to something without favicon handling
  }, [projectContext]);

  // Load tracking pixels
  useEffect(() => {
    const settings = projectContext?.settings;
    if (!settings) return;

    // Facebook Pixel
    const fbPixelId = (settings as any).fbPixelId;
    if (fbPixelId && !window.fbq) {
      const ldu = (settings as any).enableLdu ? `fbq('dataProcessingOptions',['LDU'],0,0);` : '';
      const script = document.createElement("script");
      script.innerHTML = `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');${ldu}fbq('init','${fbPixelId}');fbq('track','PageView',{}, { eventID: 'pv_login_init_' + Date.now() });`;
      document.head.appendChild(script);
    }

    // Google Analytics
    const gaId = (settings as any).gaId;
    if (gaId && !window.gtag) {
      const gtagScript = document.createElement("script");
      gtagScript.async = true;
      gtagScript.src = `https://www.googletagmanager.com/gtag/js?id=${gaId}`;
      document.head.appendChild(gtagScript);
      const inlineScript = document.createElement("script");
      inlineScript.textContent = `window.dataLayer=window.dataLayer||[];window.gtag=function(){window.dataLayer.push(arguments);};window.gtag('js',new Date());window.gtag('config','${gaId}');`;
      document.head.appendChild(inlineScript);
    }

    // Google Tag Manager
    const gtmId = (settings as any).gtmId;
    if (gtmId && !(window as any).google_tag_manager) {
      const script = document.createElement("script");
      script.innerHTML = `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${gtmId}');`;
      document.head.appendChild(script);
    }

    // Clarity
    const clarityId = settings.clarityId;
    if (clarityId && !window.clarity) {
      (function(c,l,a,r,i,t,y){
        c[a]=c[a]||function(...args){(c[a].q=c[a].q||[]).push(args)};
        t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
        y=l.getElementsByTagName(r)[0];
        y.parentNode.insertBefore(t,y);
      })(window, document, "clarity", "script", clarityId);
    }

    // TikTok Pixel
    const tiktokPixelId = settings.tiktokPixelId;
    if (tiktokPixelId && !window.ttq) {
      const script = document.createElement("script");
      script.innerHTML = `!function(w,d,t){w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie"];ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e};ttq.load=function(e,n){var i="https://analytics.tiktok.com/i18n/pixel/events.js";ttq._i=ttq._i||{};ttq._i[e]=[];ttq._i[e]._u=i;ttq._t=ttq._t||{};ttq._t[e]=+new Date;ttq._o=ttq._o||{};ttq._o[e]=n||{};var o=document.createElement("script");o.type="text/javascript";o.async=!0;o.src=i+"?sdkid="+e+"&lib="+t;var a=document.getElementsByTagName("script")[0];a.parentNode.insertBefore(o,a)};ttq.load('${tiktokPixelId}');ttq.page();}(window,document,'ttq');`;
      document.head.appendChild(script);
    }

    // Kwai Pixel
    const kwaiPixelId = settings.kwaiPixelId;
    if (kwaiPixelId && !window.kwaiq) {
      const script = document.createElement("script");
      script.innerHTML = `!function(e,t){var n=e.kwaiq=e.kwaiq||[];n.methods=["page","track","identify","pixel"],n.factory=function(e){return function(){var t=Array.prototype.slice.call(arguments);return t.unshift(e),n.push(t),n}};for(var i=0;i<n.methods.length;i++){var o=n.methods[i];n[o]=n.factory(o)}n.load=function(e,n){var i="https://s1.kwai.net/kwaiq.js";var o=t.createElement("script");o.async=!0,o.src=i,o.setAttribute("data-kwaiq-id",e);var a=t.getElementsByTagName("script")[0];a.parentNode.insertBefore(o,a)}}(window,document);kwaiq.load('${kwaiPixelId}');kwaiq.page();`;
      document.head.appendChild(script);
    }
  }, [projectContext]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      await login(email, password, 'student');

      // Track Login Event
      if ((window as any).ttq) (window as any).ttq.track('Login');
      if ((window as any).kwaiq) (window as any).kwaiq.track('Login');

      toast({
        title: "Login realizado com sucesso!",
        description: "Bem-vindo de volta!",
      });
      window.location.replace(from.startsWith("/") ? from : "/student");
    } catch (error) {
      toast({
        title: "Erro ao fazer login",
        description: "Verifique suas credenciais e tente novamente.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPassword = useCallback(async () => {
    if (!email) {
      toast({ title: "Digite seu email", description: "Preencha seu e-mail para receber um link de acesso.", variant: "destructive" });
      return;
    }
    setIsForgotLoading(true);
    try {
      await api.post('/auth/forgot-password', { email, role: 'student' });
      toast({ title: "Link enviado!", description: "Se o e-mail estiver cadastrado, você receberá um link de acesso." });
    } catch {
      toast({ title: "Erro", description: "Não foi possível processar. Tente novamente.", variant: "destructive" });
    } finally {
      setIsForgotLoading(false);
    }
  }, [email, toast]);

  return (
    <div className="min-h-screen relative flex flex-col lg:flex-row">
      {loginLayout === "center" && (
        <div className="hidden lg:block absolute inset-0 overflow-hidden">
          {loginBgUrl ? (
            <img src={loginBgUrl} alt="" className="absolute inset-0 w-full h-full object-cover" />
          ) : (
            <div className="absolute inset-0" style={{ backgroundImage: "var(--gradient-primary)" }} />
          )}
          <div className="absolute inset-0 bg-black/30" />
        </div>
      )}

      <div className="relative h-56 w-full lg:hidden overflow-hidden">
        {loginBgUrl ? (
          <img src={loginBgUrl} alt="" className="absolute inset-0 w-full h-full object-cover" />
        ) : (
          <div className="absolute inset-0" style={{ backgroundImage: "var(--gradient-primary)" }} />
        )}
        <div className="absolute inset-0 bg-black/35" />
        <div className="relative z-10 h-full flex flex-col items-center justify-center px-6 text-white text-center">
          {projectLogoDark ? (
            <img src={projectLogoDark} alt={projectName || ""} className="h-12 mx-auto mb-6 object-contain" />
          ) : (
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-sm mx-auto mb-6">
              <img src="/estrutura-icon.svg" alt="" className="h-6 w-6" />
            </div>
          )}
          <h1 className="font-display text-2xl font-bold leading-tight">
            {welcomeTitle}
          </h1>
        </div>
      </div>

      {/* Left/Right Side - Image/Branding */}
      {loginLayout !== "center" && (
        <div className={`hidden lg:flex lg:w-1/2 relative overflow-hidden ${loginLayout === "right" ? "lg:order-2" : "lg:order-1"}`}>
        {/* Background */}
        {loginBgUrl ? (
          <img src={loginBgUrl} alt="" className="absolute inset-0 w-full h-full object-cover" />
        ) : (
          <div className="absolute inset-0" style={{ backgroundImage: "var(--gradient-primary)" }} />
        )}
        <div className="absolute inset-0 bg-black/30" />

        {/* Floating Elements */}
        <div className="absolute top-20 left-20 w-32 h-32 bg-white/10 rounded-full blur-3xl animate-pulse" />
        <div className="absolute bottom-40 right-20 w-48 h-48 bg-white/10 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }} />

        {/* Content */}
        <div className="relative z-10 flex flex-col items-center justify-center w-full p-12 text-white">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="text-center max-w-md"
          >
            {projectLogoDark ? (
              <img src={projectLogoDark} alt={projectName || ""} className="h-20 mx-auto mb-16 object-contain" />
            ) : (
              <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-sm mx-auto mb-16">
                <img src="/estrutura-icon.svg" alt="" className="h-10 w-10" />
              </div>
            )}
            <h1 className="font-display text-4xl font-bold mb-4">
              {welcomeTitle}
            </h1>
            <p className="text-white/80 text-lg">
              Acesse sua área de membros e continue sua jornada de aprendizado.
            </p>
          </motion.div>

        </div>
        </div>
      )}

      {/* Right Side - Login Form */}
      <div className={`flex-1 flex items-center justify-center p-8 bg-background ${loginLayout === "center" ? "relative z-10 lg:bg-background/80 lg:backdrop-blur-sm" : ""} ${loginLayout === "right" ? "lg:order-1" : "lg:order-2"}`}>
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5 }}
          className="w-full max-w-md"
        >
          <div className="text-center lg:text-left mb-8">
            <h2 className="font-display text-2xl font-bold mb-2">
              Acesse sua conta
            </h2>
            <p className="text-muted-foreground">
              Entre com suas credenciais para acessar seus cursos
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  placeholder="seu@example.invalid"
                  className="pl-10"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={isLoading}
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Senha</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  className="pl-10 pr-10"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={isLoading}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="remember"
                  checked={rememberMe}
                  onCheckedChange={(checked) => setRememberMe(checked as boolean)}
                />
                <Label htmlFor="remember" className="text-sm cursor-pointer">
                  Lembrar-me
                </Label>
              </div>
              <button
                type="button"
                onClick={handleForgotPassword}
                className="text-sm text-primary hover:underline"
                disabled={isForgotLoading}
              >
                {isForgotLoading ? "Enviando..." : "Receber link de acesso"}
              </button>
            </div>

            <Button
              type="submit"
              className="w-full h-12 text-white hover:opacity-90 gap-2"
              style={{ backgroundImage: "var(--gradient-primary)" }}
              disabled={isLoading}
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Entrando...
                </>
              ) : (
                <>
                  Entrar
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </Button>
          </form>

          <p className="text-center text-sm text-muted-foreground mt-8">
            Está com alguma dificuldade de acesso?{" "}
            {loginWhatsappHref ? (
              <a
                href={loginWhatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline font-medium"
              >
                Entre em contato
              </a>
            ) : (
              <span className="text-primary font-medium">
                Entre em contato com o suporte
              </span>
            )}
          </p>
        </motion.div>
      </div>
    </div>
  );
}
