import { useState, useMemo } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ChangePasswordModal } from "@/components/auth/ChangePasswordModal";
import { CompanyProfileModal } from "@/components/admin/CompanyProfileModal";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard,
  FolderKanban,
  Package,
  Users,
  MessageSquare,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Plug,
  HelpCircle,
  LogOut,
  Headphones,
  Key,
  Megaphone,
  Target,
  UserCheck,
  Zap,
  Code,
  ArrowLeftRight,
  Calculator,
  Briefcase,
  Wallet,
  Mail,
  BellRing,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useAuth } from "@/contexts/AuthContext";
import { useIsMobile } from "@/hooks/use-mobile";
import { useCustomers } from "@/hooks/useCustomers";
import { useComments } from "@/hooks/useComments";
import { useTickets } from "@/hooks/useTickets";
import { useCompanyProfile } from "@/hooks/useCompanyProfile";

interface NavItem {
  title: string;
  href: string;
  icon: React.ElementType;
  badge?: number;
}

interface AppSidebarProps {
  collapsed: boolean;
  setCollapsed: (v: boolean) => void;
  mobileOpen: boolean;
  setMobileOpen: (v: boolean) => void;
}

const bottomNavItems: NavItem[] = [
  { title: "Integrações", href: "/admin/integrations", icon: Plug },
];

export function AppSidebar({ collapsed, setCollapsed, mobileOpen, setMobileOpen }: AppSidebarProps) {
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [showCompanyProfile, setShowCompanyProfile] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const isMobile = useIsMobile();

  // On mobile the sidebar is a full-width drawer, so labels always show.
  const effectiveCollapsed = !isMobile && collapsed;

  // Load counts for sidebar badges
  const { data: customersData } = useCustomers();
  const { data: commentsData } = useComments({ status: "pending" });
  const { data: ticketsData } = useTickets();
  const { data: companyProfile } = useCompanyProfile(user?.companyId);
  const hasEstruturaDigitalAds = companyProfile?.modules?.skyads?.enabled ?? companyProfile?.features?.skyads ?? true;

  const customerCount =
    (customersData as any)?.pagination?.total ??
    customersData?.total ??
    customersData?.data?.length ??
    0;


  const commentCount =
    (commentsData as any)?.pagination?.total ??
    commentsData?.total ??
    commentsData?.data?.length ??
    0;

  const ticketCount = Array.isArray((ticketsData as any)?.data)
    ? (ticketsData as any).data.filter(
        (t: any) => t.status === "open" || t.status === "in_progress"
      ).length
    : (ticketsData as any)?.pagination?.total ??
      ticketsData?.total ??
      ticketsData?.data?.length ??
      0;

  const mainNavItems: NavItem[] = useMemo(() => [
    { title: "Dashboard", href: "/admin", icon: LayoutDashboard },
    { title: "Projetos", href: "/admin/projects", icon: FolderKanban },
    { title: "Produtos", href: "/admin/products", icon: Package },
    { title: "Clientes", href: "/admin/customers", icon: Users, badge: customerCount || undefined },
    { title: "Comentários", href: "/admin/comments", icon: MessageSquare, badge: commentCount || undefined },
    { title: "Chamados", href: "/admin/tickets", icon: Headphones, badge: ticketCount || undefined },
  ], [customerCount, commentCount, ticketCount]);

  const handleLogout = () => {
    logout();
    navigate('/admin/login');
  };

  const isActive = (path: string) => {
    if (path === "/admin") {
      return location.pathname === "/admin";
    }
    return location.pathname.startsWith(path);
  };

  // Close the drawer after navigating on mobile.
  const handleNavigate = () => {
    if (isMobile) setMobileOpen(false);
  };

  const NavLink = ({ item }: { item: NavItem }) => {
    const active = isActive(item.href);
    const Icon = item.icon;

    const linkContent = (
      <Link
        to={item.href}
        onClick={handleNavigate}
        className={cn(
          "group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200",
          active
            ? "bg-primary/10 text-primary"
            : "text-muted-foreground hover:bg-muted hover:text-foreground"
        )}
      >
        {active && (
          <motion.div
            layoutId="activeIndicator"
            className="absolute left-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-primary"
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
          />
        )}
        <Icon className={cn("h-5 w-5 shrink-0", active && "text-primary")} />
        <AnimatePresence>
          {!effectiveCollapsed && (
            <motion.span
              initial={{ opacity: 0, width: 0 }}
              animate={{ opacity: 1, width: "auto" }}
              exit={{ opacity: 0, width: 0 }}
              className="whitespace-nowrap"
            >
              {item.title}
            </motion.span>
          )}
        </AnimatePresence>
        {!effectiveCollapsed && item.badge && (
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground"
          >
            {item.badge.toLocaleString('pt-BR')}
          </motion.span>
        )}
      </Link>
    );

    if (effectiveCollapsed) {
      return (
        <Tooltip delayDuration={0}>
          <TooltipTrigger asChild>{linkContent}</TooltipTrigger>
          <TooltipContent side="right" className="flex items-center gap-2">
            {item.title}
            {item.badge && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground">
                {item.badge.toLocaleString('pt-BR')}
              </span>
            )}
          </TooltipContent>
        </Tooltip>
      );
    }

    return linkContent;
  };

  return (
    <>
      {/* Mobile backdrop */}
      {isMobile && mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm md:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden
        />
      )}

      <aside
        className={cn(
          "fixed left-0 top-0 z-50 flex h-screen flex-col border-r border-border bg-sidebar",
          "transition-[width,transform] duration-300 ease-in-out",
          effectiveCollapsed ? "w-[72px]" : "w-[260px]",
          // Mobile drawer: hidden off-canvas unless open; always visible on md+
          !isMobile || mobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {/* Logo */}
        <div className="flex header-safe items-center justify-between border-b border-border px-4">
          <Link to="/admin" onClick={handleNavigate} className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-secondary">
              <img src="/estrutura-icon.svg" alt="" className="h-5 w-5" />
            </div>
            <AnimatePresence>
              {!effectiveCollapsed && (
                <motion.div
                  initial={{ opacity: 0, width: 0 }}
                  animate={{ opacity: 1, width: "auto" }}
                  exit={{ opacity: 0, width: 0 }}
                  className="overflow-hidden"
                >
                  <span className="font-display text-lg font-bold gradient-text">
                    ESTRUTURA DIGITAL
                  </span>
                </motion.div>
              )}
            </AnimatePresence>
          </Link>
          {isMobile ? (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0"
              onClick={() => setMobileOpen(false)}
              aria-label="Fechar menu"
            >
              <X className="h-4 w-4" />
            </Button>
          ) : (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0"
              onClick={() => setCollapsed(!collapsed)}
              aria-label={collapsed ? "Expandir menu" : "Recolher menu"}
            >
              {collapsed ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronLeft className="h-4 w-4" />
              )}
            </Button>
          )}
        </div>

        {/* Main Navigation */}
        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          <div className="space-y-1">
            {mainNavItems.map((item) => (
              <NavLink key={item.href} item={item} />
            ))}
          </div>

          {/* Estrutura Digital Ads Section - Conditional */}
          {hasEstruturaDigitalAds && (
            <div className="mt-4 pt-4 border-t border-border">
              {!effectiveCollapsed && (
                <p className="px-3 mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Anúncios
                </p>
              )}
              <div className="space-y-1">
                <NavLink item={{ title: "Dashboard", href: "/admin/skyads", icon: Megaphone }} />
                <NavLink item={{ title: "Contas", href: "/admin/skyads/accounts", icon: Target }} />
              </div>
            </div>
          )}
        </nav>

        {/* Bottom Navigation */}
        <div className="border-t border-border p-3">
          <div className="space-y-1">
            {bottomNavItems.map((item) => (
              <NavLink key={item.href} item={item} />
            ))}
          </div>

          {/* User Profile */}
          <div className="mt-3 pt-3 border-t border-border">
            <div
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 transition-colors hover:bg-muted cursor-pointer",
                effectiveCollapsed && "justify-center"
              )}
              onClick={() => setShowCompanyProfile(true)}
            >
              <div className="relative h-8 w-8 shrink-0">
                <div className="h-full w-full rounded-full bg-gradient-to-br from-primary to-secondary" />
                <div className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-sidebar bg-success" />
              </div>
              <AnimatePresence>
                {!effectiveCollapsed && (
                  <motion.div
                    initial={{ opacity: 0, width: 0 }}
                    animate={{ opacity: 1, width: "auto" }}
                    exit={{ opacity: 0, width: 0 }}
                    className="flex-1 overflow-hidden"
                  >
                    <p className="truncate text-sm font-medium">{user?.name || 'Admin'}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {user?.email || 'admin@example.invalid'}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
              {!effectiveCollapsed && (
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" onClick={(e) => { e.stopPropagation(); setShowChangePassword(true); }} title="Alterar senha">
                    <Key className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" onClick={(e) => { e.stopPropagation(); handleLogout(); }} title="Sair">
                    <LogOut className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
        <ChangePasswordModal open={showChangePassword} onOpenChange={setShowChangePassword} />
        <CompanyProfileModal open={showCompanyProfile} onOpenChange={setShowCompanyProfile} companyId={user?.companyId} />
      </aside>
    </>
  );
}
