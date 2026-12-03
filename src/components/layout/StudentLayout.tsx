import { useState, useEffect, useLayoutEffect, useMemo } from "react";
import { Link, useLocation, Outlet, useNavigate } from "react-router-dom";
import {
  Home,
  BookOpen,
  Heart,
  Award,
  User,
  LogOut,
  Bell,
  Search,
  Sun,
  Moon,
  TrendingUp,
  Headphones,
  BookMarked,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useTheme } from "@/contexts/ThemeContext";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { PullToRefresh } from "@/components/PullToRefresh";
import { applyTenantTheme, clearTenantTheme, restoreTenantThemeFromCache } from "@/lib/tenant-theme";
import { useStudentHome, useStudentProjectConfig } from "@/hooks/useStudent";
import { trackingApi } from "@/lib/api/tracking";
import { useStudentTickets } from "@/hooks/useStudent";
import { useComments } from "@/hooks/useComments";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { StudentPushPrompt } from "@/components/student/StudentPushPrompt";

const navItems = [
  { href: "/student", icon: Home, label: "Início" },
  { href: "/student/products", icon: BookOpen, label: "Meus Produtos" },
  { href: "/student/favorites", icon: Heart, label: "Favoritos" },
  { href: "/student/progress", icon: TrendingUp, label: "Progresso" },
  { href: "/student/certificates", icon: Award, label: "Certificados" },
  { href: "/student/support", icon: Headphones, label: "Suporte" },
];

// Bottom nav — 5 itens apenas (Certificados fica no dropdown do avatar)
type NavItem = { href: string; icon: typeof Home; label: string };

const bottomNavItems: NavItem[] = [
  { href: "/student",             icon: Home,       label: "Início" },
  { href: "/student/products",    icon: BookOpen,   label: "Produtos" },
  { href: "/student/favorites",   icon: Heart,      label: "Favoritos" },
  { href: "/student/progress",    icon: TrendingUp, label: "Progresso" },
  { href: "/student/support",     icon: Headphones, label: "Suporte" },
];

export function StudentLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const { user, logout } = useAuth();

  const { data: projectConfig } = useStudentProjectConfig();

  // Certificados só aparecem se o admin habilitou no projeto (aba Geral).
  // Default: habilitado, para não esconder em projetos que já usam.
  const certificatesEnabled = (projectConfig?.settings as any)?.enableCertificates !== false;

  const desktopNavItems = useMemo(
    () => navItems.filter((item) => certificatesEnabled || item.href !== "/student/certificates"),
    [certificatesEnabled]
  );
  const mobileNavItems = bottomNavItems;
  const [showSearch, setShowSearch] = useState(false);


  // Contexto do projeto resolvido pelo domínio (cacheado no boot/login). Serve de
  // fallback para logo/nome enquanto o projectConfig autenticado não chega — evita
  // o flash do logo/nome padrão (Crown / "ESTRUTURA DIGITAL") em domínios personalizados.
  const cachedContext = useMemo(() => {
    try {
      const raw = localStorage.getItem("projectContext") || sessionStorage.getItem("projectContext");
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }, []);

  const logoUrl = theme === "dark"
    ? (projectConfig?.theme?.logoDark || projectConfig?.theme?.logo || cachedContext?.theme?.logoDark || cachedContext?.theme?.logo)
    : (projectConfig?.theme?.logo || cachedContext?.theme?.logo);
  const projectName = projectConfig?.branding?.name || projectConfig?.name
    || cachedContext?.branding?.name || cachedContext?.name || "ESTRUTURA DIGITAL";

  // Restaura tema do cache antes da primeira pintura (evita flash de tema padrão)
  useLayoutEffect(() => {
    restoreTenantThemeFromCache();
  }, []);

  // PWA: remover tap highlight o mais cedo possível, sem depender do projectConfig
  useEffect(() => {
    let tapStyle = document.getElementById('student-pwa-tap') as HTMLStyleElement | null;
    if (!tapStyle) {
      tapStyle = document.createElement('style');
      tapStyle.id = 'student-pwa-tap';
      document.head.appendChild(tapStyle);
    }
    tapStyle.textContent = '*{-webkit-tap-highlight-color:transparent;}';
    return () => { tapStyle?.remove(); };
  }, []);

  // Aplica o tema do tenant via TenantThemeService quando o projectConfig chegar.
  // useLayoutEffect: aplica antes do paint quando o config já está em cache.
  // NÃO limpa o tema na desmontagem — isso causava flash do tema Estrutura Digital a cada
  // troca de tela. O tema só é removido no logout (handleLogout → clearTenantTheme).
  useLayoutEffect(() => {
    if (!projectConfig) return;

    const settings = (projectConfig.settings as any);
    const mode = theme === "dark" ? "dark" : "light";

    applyTenantTheme({
      projectSlug: (projectConfig as any).slug,
      primaryColor: projectConfig.theme?.primaryColor,
      secondaryColor: projectConfig.theme?.secondaryColor,
      primaryGradient: (projectConfig.theme as any)?.primaryGradient,
      secondaryGradient: (projectConfig.theme as any)?.secondaryGradient,
      colors: settings?.colors,
      mode,
    });
  }, [projectConfig, theme]);

  // Carrega fontes do Google Fonts e favicon (separado do tema de cores)
  useEffect(() => {
    if (!projectConfig) return;

    const titleFont = projectConfig.theme?.fontFamily;
    const bodyFont = (projectConfig.settings as any)?.bodyFont;

    if (titleFont || bodyFont) {
      const fontsToLoad = [titleFont, bodyFont].filter((f): f is string => !!f && f !== 'Inter' && f !== 'Space Grotesk');
      fontsToLoad.forEach((font, i) => {
        const linkId = `student-google-font-${i}`;
        let fontLink = document.getElementById(linkId) as HTMLLinkElement | null;
        if (!fontLink) {
          fontLink = document.createElement('link');
          fontLink.id = linkId;
          fontLink.rel = 'stylesheet';
          document.head.appendChild(fontLink);
        }
        fontLink.href = `https://fonts.googleapis.com/css2?family=${font.replace(/ /g, '+')}:wght@400;500;600;700&display=swap`;
      });

      let styleEl = document.getElementById('student-font-override') as HTMLStyleElement | null;
      if (!styleEl) {
        styleEl = document.createElement('style');
        styleEl.id = 'student-font-override';
        document.head.appendChild(styleEl);
      }
      styleEl.textContent = [
        titleFont ? `h1,h2,h3,h4,h5,h6,.font-display{font-family:"${titleFont}",sans-serif!important;}` : '',
        bodyFont ? `body,p,span,input,button,select,textarea{font-family:"${bodyFont}",sans-serif!important;}` : '',
      ].join('');
    }

    // Favicon
    const faviconUrl = projectConfig.theme?.favicon;
    let link = document.querySelector("link[rel~='icon']") as HTMLLinkElement;
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    link.href = faviconUrl || '/estrutura-icon.svg';

    return () => {
      if (link) link.href = '/estrutura-icon.svg';
    };
  }, [projectConfig]);

  // Load tracking pixels
  useEffect(() => {
    if (!projectConfig?.settings) return;

    const settings = projectConfig.settings as any;

    // Facebook Pixel
    const fbPixelId = settings.fbPixelId;
    if (fbPixelId && !window.fbq) {
      const ldu = settings.enableLdu ? `fbq('dataProcessingOptions',['LDU'],0,0);` : '';
      const script = document.createElement("script");
      script.innerHTML = `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');${ldu}fbq('init','${fbPixelId}');fbq('track','PageView',{}, { eventID: 'pv_layout_init_' + Date.now() });`;
      document.head.appendChild(script);
    }

    // Google Analytics
    const gaId = settings.gaId;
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
    const gtmId = settings.gtmId;
    if (gtmId && !(window as any).google_tag_manager) {
      const script = document.createElement("script");
      script.innerHTML = `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${gtmId}');`;
      document.head.appendChild(script);
    }

    // Microsoft Clarity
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
  }, [projectConfig]);

  // Track page views on route change
  useEffect(() => {
    if (window.fbq) window.fbq('track', 'PageView', {}, { eventID: `pv_${location.pathname}_${Date.now()}` });
    if (window.gtag) window.gtag('event', 'page_view');
    if ((window as any).ttq) (window as any).ttq.page();
    if ((window as any).kwaiq) (window as any).kwaiq.page();
  }, [location.pathname]);

  useEffect(() => {
    const flags = (projectConfig?.settings as any)?.trackingEvents || {};
    if (flags.FirstAccess === false || !user?.id) return;
    const key = `estruturadigitalFree_first_access_${user.id}`;
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, "1");
    trackingApi.track({ type: "complete_registration", data: { firstAccess: true } }).catch(() => {});
    if (window.fbq) window.fbq("track", "CompleteRegistration");
  }, [projectConfig, user?.id]);

    // Inject dynamic PWA manifest per tenant
    useEffect(() => {
      if (!user?.companyId || !user?.projectId) return;

      const apiBase = import.meta.env.VITE_API_BASE_URL || '/api/v1';
      // Cache busting with timestamp to force update on reload
      const timestamp = Date.now();
      const manifestUrl = `${apiBase}/pwa/manifest?companyId=${user.companyId}&projectId=${user.projectId}&t=${timestamp}`;

      // Update manifest link
      let manifestLink = document.querySelector('link[rel="manifest"]') as HTMLLinkElement;
      if (!manifestLink) {
        manifestLink = document.createElement('link');
        manifestLink.rel = 'manifest';
        document.head.appendChild(manifestLink);
      }
      manifestLink.href = manifestUrl;

      // Update apple-touch-icon and title with tenant branding
      if (projectConfig) {
        const theme = (projectConfig as any).theme;
        const tenantName = (projectConfig as any).branding?.name || (projectConfig as any).name;
        // Prioritize appIcon, then favicon, then logo
        const appIcon = theme?.appIcon || theme?.favicon || theme?.logo;

        if (tenantName) {
          let metaTitle = document.querySelector('meta[name="apple-mobile-web-app-title"]') as HTMLMetaElement;
          if (!metaTitle) {
            metaTitle = document.createElement('meta');
            metaTitle.name = 'apple-mobile-web-app-title';
            metaTitle.content = tenantName;
            document.head.appendChild(metaTitle);
          } else {
            metaTitle.content = tenantName;
          }
        }

        if (appIcon) {
          let appleIcon = document.querySelector('link[rel="apple-touch-icon"]') as HTMLLinkElement;
          if (!appleIcon) {
            appleIcon = document.createElement('link');
            appleIcon.rel = 'apple-touch-icon';
            document.head.appendChild(appleIcon);
          }
          // Add timestamp to force refresh icon
          appleIcon.href = `${appIcon}?t=${timestamp}`;
        }
      }
    }, [user?.companyId, user?.projectId, projectConfig]);

  const handleLogout = () => {
    clearTenantTheme();
    logout();
    navigate('/student/login');
  };

  const userInitials = user?.name
    ? user.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
    : 'US';

  // Na tela de aula o Lesson renderiza seu próprio header e layout fullscreen.
  // O StudentLayout mantém os effects (tema, tracking, manifest) mas
  // esconde o chrome (header, bottom nav, padding) para não duplicar.
  const isLessonPage = location.pathname.startsWith('/student/lesson/');

  // Pull-to-refresh apenas na HOME e somente no app instalado (standalone),
  // onde o navegador não oferece o "puxar para atualizar" nativo. No browser
  // (e nas demais telas) ele fica desligado para não disparar reload sem querer.
  const isHome = location.pathname === '/student';
  const isStandalonePWA =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true);
  const enablePullToRefresh = isHome && isStandalonePWA;

  return (
    <div className="min-h-screen bg-background">
      {/* Header — oculto na tela de aula */}
      {!isLessonPage && <header className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur-sm">
        {/* Safe area spacer — mobile only.
            No browser (web): env() retorna 0, sem espaço extra.
            No PWA instalado (standalone): env() normal, sem mínimo forçado. */}
        <div
          className="lg:hidden"
          style={{ height: "env(safe-area-inset-top, 0px)" }}
        />
        <div className="flex items-center justify-between h-16 px-4 md:px-8">
          {/* Logo */}
          <div className="flex items-center gap-4">
            <Link to="/student" className="flex items-center gap-2">
              {logoUrl ? (
                <img src={logoUrl} alt={projectName} className="h-9 max-w-[160px] object-contain" />
              ) : (
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-secondary">
                  <img src="/estrutura-icon.svg" alt="" className="h-5 w-5" />
                </div>
              )}
              {!logoUrl && (
                <span className="font-display text-lg font-bold gradient-text hidden md:inline">
                  {projectName}
                </span>
              )}
            </Link>

            {/* Desktop Navigation */}
            <nav className="hidden lg:flex items-center gap-1 ml-8">
              {desktopNavItems.map((item) => (
                <Link key={item.href} to={item.href}>
                  <Button
                    variant="ghost"
                    size="sm"
                    className={cn(
                      "gap-2 hover:bg-primary/10 hover:text-primary",
                      location.pathname === item.href && "bg-primary/10 text-primary"
                    )}
                  >
                    <item.icon className="h-4 w-4" />
                    {item.label}
                  </Button>
                </Link>
              ))}
            </nav>
          </div>

          {/* Right Actions */}
          <div className="flex items-center gap-2">
            {/* Search */}
            <div className={cn(
              "hidden md:flex items-center transition-all duration-300",
              showSearch ? "w-64" : "w-auto"
            )}>
              {showSearch ? (
                <div className="relative w-full">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Buscar cursos..."
                    className="pl-9 pr-8 h-9"
                    autoFocus
                    onBlur={() => setShowSearch(false)}
                  />
                  <button
                    onClick={() => setShowSearch(false)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <Button
                  variant="ghost"
                  size="icon"
                  className="hover:bg-primary/10 hover:text-primary"
                  onClick={() => setShowSearch(true)}
                >
                  <Search className="h-4 w-4" />
                </Button>
              )}
            </div>

            {/* Theme Toggle */}
            <Button variant="ghost" size="icon" className="hover:bg-primary/10 hover:text-primary" onClick={toggleTheme}>
              {theme === "dark" ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </Button>

            {/* Notifications */}
            <StudentNotifications />

            {/* User Menu */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="gap-2 px-2 hover:bg-primary/10 hover:text-primary">
                  <Avatar className="h-8 w-8">
                    <AvatarImage src="" />
                    <AvatarFallback>{userInitials}</AvatarFallback>
                  </Avatar>
                  <span className="hidden md:inline text-sm font-medium">{user?.name || 'Usuário'}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <div className="px-2 py-1.5">
                  <p className="font-medium">{user?.name || 'Usuário'}</p>
                  <p className="text-xs text-muted-foreground">{user?.email}</p>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/student/profile" className="cursor-pointer">
                    <User className="h-4 w-4 mr-2" />
                    Meu Perfil
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/student/progress" className="cursor-pointer">
                    <TrendingUp className="h-4 w-4 mr-2" />
                    Meu Progresso
                  </Link>
                </DropdownMenuItem>
                {certificatesEnabled && (
                  <DropdownMenuItem asChild>
                    <Link to="/student/certificates" className="cursor-pointer">
                      <Award className="h-4 w-4 mr-2" />
                      Certificados
                    </Link>
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout} className="cursor-pointer text-destructive">
                    <LogOut className="h-4 w-4 mr-2" />
                    Sair
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>}

      {/* Main Content — pb-20 reserves space for the mobile bottom nav */}
      <main className={!isLessonPage ? "pb-20 lg:pb-0" : undefined}>
        {enablePullToRefresh ? (
          <PullToRefresh onRefresh={() => window.location.reload()}>
            <ErrorBoundary>
              <Outlet />
            </ErrorBoundary>
          </PullToRefresh>
        ) : (
          <ErrorBoundary>
            <Outlet />
          </ErrorBoundary>
        )}
      </main>

      {/* Mobile Bottom Navigation — oculto na tela de aula */}
      {!isLessonPage && <StudentBottomNav items={mobileNavItems} />}
      {!isLessonPage && <StudentPushPrompt />}
    </div>
  );
}

// Mobile Bottom Navigation Bar
function StudentBottomNav({ items = bottomNavItems }: { items?: NavItem[] }) {
  const location = useLocation();

  const isActive = (href: string) => {
    if (href === "/student") return location.pathname === "/student";
    return location.pathname.startsWith(href);
  };

  return (
    <nav
      className="lg:hidden fixed bottom-0 left-0 right-0 z-50 border-t border-border/50 bg-background/80 backdrop-blur-xl backdrop-saturate-150"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      <div className="flex items-stretch h-14">
        {items.map((item) => {
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              to={item.href}
              className={cn(
                "flex flex-1 flex-col items-center justify-center gap-0.5 min-h-[56px]",
                "touch-manipulation select-none transition-all active:scale-90",
                active ? "text-primary" : "text-muted-foreground/70"
              )}
            >
              {/* Active indicator dot */}
              <span
                className={cn(
                  "block h-1 w-1 rounded-full mb-0.5 transition-all duration-300",
                  active ? "bg-primary scale-100" : "bg-transparent scale-0"
                )}
              />
              <item.icon className={cn("h-5 w-5 transition-all duration-200", active && "stroke-[2.5] scale-110")} />
              <span className={cn(
                "text-[10px] font-medium leading-tight mt-0.5 transition-all duration-200",
                active ? "font-semibold" : ""
              )}>
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

// Student Notifications Component
function StudentNotifications() {
  const navigate = useNavigate();
  const { data: ticketsData } = useStudentTickets();
  const { data: commentsData } = useComments();
  const { data: homeData } = useStudentHome();
  const { user } = useAuth();

  const tickets = ticketsData?.data || [];
  const comments = commentsData?.data || [];

  const productNotifications = useMemo(() => {
    return (homeData?.showcase || [])
      .filter((product: any) => product.isNew === true || product.settings?.isNew === true)
      .map((product: any) => {
        const rawHref = product.checkoutExternalUrl || product.checkoutUrl || '/student';
        let href = rawHref;
        try {
          const url = new URL(rawHref, window.location.origin);
          if (!url.searchParams.has('utm_source')) url.searchParams.set('utm_source', 'in_app');
          if (!url.searchParams.has('utm_medium')) url.searchParams.set('utm_medium', 'notification_bell');
          if (!url.searchParams.has('utm_campaign')) url.searchParams.set('utm_campaign', `bell_new_product_${product.id}`);
          if (!url.searchParams.has('utm_content')) url.searchParams.set('utm_content', 'student_notification');
          if (user?.companyId && !url.searchParams.has('estruturadigital_free_company')) url.searchParams.set('estruturadigital_free_company', user.companyId);
          if (user?.projectId && !url.searchParams.has('estruturadigital_free_project')) url.searchParams.set('estruturadigital_free_project', user.projectId);
          if (!url.searchParams.has('estruturadigital_free_product')) url.searchParams.set('estruturadigital_free_product', product.id);
          const offerId = url.pathname.match(/^\/checkout\/([^/]+)/)?.[1];
          if (offerId && !url.searchParams.has('estruturadigital_free_offer')) url.searchParams.set('estruturadigital_free_offer', offerId);
          href = url.origin === window.location.origin ? `${url.pathname}${url.search}${url.hash}` : url.toString();
        } catch { /* mantém o destino original */ }
        return {
          id: `p-${product.id}`,
          type: 'product' as const,
          title: `Novidade: ${product.name || product.title || 'novo produto'}`,
          description: product.shortDescription || product.description || 'Conheça este novo conteúdo.',
          status: 'new',
          createdAt: product.newProductNotificationAt || product.createdAt || product.updatedAt || '1970-01-01T00:00:00.000Z',
          href,
        };
      });
  }, [homeData?.showcase, user?.companyId, user?.projectId]);

  const ticketNotifications = useMemo(() => {
    return tickets
      .filter((t: any) => {
        const status = t.status || '';
        return status === 'open' || status === 'in_progress' || status === 'resolved';
      })
      .map((ticket: any) => ({
        id: `t-${ticket.id}`,
        type: 'ticket' as const,
        title: ticket.subject || ticket.title || 'Novo chamado de suporte',
        description: 'Atualização no seu chamado de suporte',
        status: ticket.status || 'open',
        createdAt: ticket.createdAt || new Date().toISOString(),
        href: '/student/support',
      }));
  }, [tickets]);

  const commentNotifications = useMemo(() => {
    return comments
      .filter((c: any) => c.reply)
      .map((comment: any) => ({
        id: `c-${comment.id}`,
        type: 'comment' as const,
        title: 'Nova resposta ao seu comentário',
        description: String(comment.reply).substring(0, 80),
        status: 'replied',
        createdAt: comment.repliedAt || comment.updatedAt || comment.createdAt || new Date().toISOString(),
        href: comment.lessonId ? `/student/lesson/${comment.lessonId}` : '/student',
      }));
  }, [comments]);

  const notifications = useMemo(() => {
    const all = [...productNotifications, ...commentNotifications, ...ticketNotifications];
    return all
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 5);
  }, [productNotifications, commentNotifications, ticketNotifications]);

  const storageKey = user ? `notifications:lastSeen:${user.id}:student` : null;
  const [lastSeenAt, setLastSeenAt] = useState<Date | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!storageKey) return;
    const value = localStorage.getItem(storageKey);
    if (!value) return;
    const date = new Date(value);
    if (!isNaN(date.getTime())) {
      setLastSeenAt(date);
    }
  }, [storageKey]);

  const unreadNotifications = useMemo(() => {
    if (!lastSeenAt) return notifications;
    return notifications.filter(n => {
      const created = new Date(n.createdAt);
      if (isNaN(created.getTime())) return true;
      return created > lastSeenAt;
    });
  }, [notifications, lastSeenAt]);

  const unreadCount = unreadNotifications.length;

  const handleOpenChange = (open: boolean) => {
    setMenuOpen(open);
    if (open && storageKey) {
      const now = new Date();
      setLastSeenAt(now);
      localStorage.setItem(storageKey, now.toISOString());
    }
  };

  return (
    <DropdownMenu open={menuOpen} onOpenChange={handleOpenChange}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative hover:bg-primary/10 hover:text-primary">
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-destructive text-[10px] font-bold text-destructive-foreground">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 max-w-[calc(100vw-2rem)] p-0 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border/60">
          <h4 className="font-semibold text-sm text-foreground">Notificações</h4>
          {unreadCount > 0 && (
            <span className="px-2 py-0.5 bg-primary/15 text-primary text-[10px] font-bold rounded-full border border-primary/30 tracking-wide">
              {unreadCount} novas
            </span>
          )}
        </div>

        {notifications.length === 0 ? (
          <div className="py-8 text-center text-sm text-muted-foreground">
            <Bell className="h-8 w-8 mx-auto mb-2 opacity-30" />
            Nenhuma notificação
          </div>
        ) : (
          <div className="max-h-[320px] overflow-y-auto">
            {notifications.map((item) => {
              const isComment = item.type === 'comment';
              const isProduct = item.type === 'product';
              const badgeLabel = isProduct
                ? 'Novidade'
                : isComment
                ? 'Comentário'
                : item.status === 'open'
                ? 'Aberto'
                : item.status === 'in_progress'
                ? 'Em Análise'
                : 'Respondido';
              const badgeClass = isProduct
                ? 'bg-blue-500/15 text-blue-500 border-blue-500/30'
                : isComment
                ? 'bg-violet-500/15 text-violet-400 border-violet-500/30'
                : item.status === 'open'
                ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30';

              return (
                <DropdownMenuItem
                  key={item.id}
                  className="flex items-start gap-3 px-4 py-3 cursor-pointer rounded-none border-b border-border/40 last:border-b-0 focus:bg-muted/50"
                  onClick={() => {
                    setMenuOpen(false);
                    if (/^https:\/\//.test(item.href)) window.location.assign(item.href);
                    else navigate(item.href);
                  }}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span
                        className={cn(
                          "px-1.5 py-0.5 rounded text-[10px] font-semibold border",
                          badgeClass
                        )}
                      >
                        {badgeLabel}
                      </span>
                    </div>
                    <p className="font-medium text-sm text-foreground line-clamp-1">{item.title}</p>
                    <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">{item.description}</p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true, locale: ptBR })}
                    </p>
                  </div>
                </DropdownMenuItem>
              );
            })}
          </div>
        )}

        <div className="border-t border-border/60">
          <button
            className="w-full px-4 py-3 text-sm text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors text-left touch-manipulation active:opacity-70"
            onClick={() => navigate('/student/products')}
          >
            Ver produtos e conteúdos
          </button>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
