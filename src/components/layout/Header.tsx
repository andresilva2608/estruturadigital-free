import { useMemo, useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, Search, Moon, Sun, Inbox, Volume2, Menu, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { useSalesNotificationsEnabled } from "@/hooks/useSalesNotificationsEnabled";
import { enablePush, disablePush, isPushSubscribed, isPushSupported } from "@/lib/web-push";
import { pushApi } from "@/lib/api/push";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { useTheme } from "@/contexts/ThemeContext";
import { useAuth } from "@/contexts/AuthContext";
import { useTickets } from "@/hooks/useTickets";
import { useComments } from "@/hooks/useComments";
import { useOrders } from "@/hooks/usePayments";
import { useProjects } from "@/hooks/useProjects";
import { useProducts } from "@/hooks/useProducts";
import { useCustomers } from "@/hooks/useCustomers";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

function formatTimeAgo(date: any): string {
  if (!date) return "";
  const now = new Date();
  let d: Date;
  if (typeof date === "string") d = new Date(date);
  else if (date instanceof Date) d = date;
  else if (date._seconds) d = new Date(date._seconds * 1000);
  else if (date.seconds) d = new Date(date.seconds * 1000);
  else d = new Date(String(date));
  if (isNaN(d.getTime())) return "";
  const diffMs = now.getTime() - d.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return "agora";
  if (diffMin < 60) return `há ${diffMin} min`;
  const diffH = Math.floor(diffMs / 3600000);
  if (diffH < 24) return `há ${diffH}h`;
  const diffD = Math.floor(diffMs / 86400000);
  return `há ${diffD}d`;
}

export function Header({ onMenuClick }: { onMenuClick?: () => void }) {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const { user } = useAuth();
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const { data: projectsData } = useProjects();
  const { data: productsData } = useProducts();
  const { data: customersSearch } = useCustomers();
  const { data: ticketsData } = useTickets({ limit: 3 });
  const { data: commentsData } = useComments({ limit: 3 });
  const { data: ordersData } = useOrders({ limit: 5 });
  // Real-time sale toast + sound lives in useSalesNotifications (mounted in AdminLayout).
  // Here we only expose the per-admin on/off toggle.
  const { enabled: salesNotifEnabled, setEnabled: setSalesNotifEnabled } = useSalesNotificationsEnabled();

  // Web push (works with screen off / app closed). Per device.
  const pushSupported = isPushSupported();
  const [pushOn, setPushOn] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);

  useEffect(() => {
    if (pushSupported) isPushSubscribed().then(setPushOn);
  }, [pushSupported]);

  const handleTogglePush = async (checked: boolean) => {
    setPushBusy(true);
    try {
      if (checked) {
        const result = await enablePush();
        if (result.ok) {
          setPushOn(true);
          try { await pushApi.test(); } catch { /* test push is best-effort */ }
          toast.success("Alertas no celular ativados! Você receberá um push a cada venda.");
        } else {
          if (result.reason === "denied") {
            toast.error("Permissão negada. Habilite as notificações deste site nas configurações do navegador.");
          } else if (result.reason === "unsupported") {
            toast.error("Seu navegador não suporta notificações push.");
          } else {
            toast.error("Não foi possível ativar os alertas. Tente novamente.");
          }
        }
      } else {
        await disablePush();
        setPushOn(false);
        toast.success("Alertas no celular desativados.");
      }
    } finally {
      setPushBusy(false);
    }
  };

  const notifications = useMemo(() => {
    const items: { id: string; title: string; description: string; time: string; color: string; createdAt: string; href: string }[] = [];

    const tickets = ticketsData?.data ?? (Array.isArray(ticketsData) ? ticketsData : []);
    for (const t of tickets.slice(0, 3)) {
      items.push({
        id: `t-${t.id}`,
        title: "Novo ticket",
        description: t.subject || "Ticket aberto",
        time: formatTimeAgo(t.createdAt),
        color: "bg-warning",
        createdAt: t.createdAt || new Date().toISOString(),
        href: "/admin/tickets",
      });
    }

    const comments = commentsData?.data ?? (Array.isArray(commentsData) ? commentsData : []);
    for (const c of comments.slice(0, 3)) {
      items.push({
        id: `c-${c.id}`,
        title: "Novo comentário",
        description: c.content?.substring(0, 60) || "Comentário recebido",
        time: formatTimeAgo(c.createdAt),
        color: "bg-primary",
        createdAt: c.createdAt || new Date().toISOString(),
        href: "/admin/comments",
      });
    }

    const orders = ordersData?.data ?? [];
    for (const o of orders.filter((o: any) => o.status === 'paid').slice(0, 5)) {
      const amount = typeof o.amount === 'number' ? (o.amount).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '';
      items.push({
        id: `o-${o.id}`,
        title: "Nova venda",
        description: `${o.customerName || o.customerEmail} - ${amount}`,
        time: formatTimeAgo(o.createdAt),
        color: "bg-success",
        createdAt: o.createdAt || new Date().toISOString(),
        href: o.customerEmail ? `/admin/customers?q=${encodeURIComponent(o.customerEmail)}` : "/admin/customers",
      });
    }

    items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return items.slice(0, 5);
  }, [ticketsData, commentsData, ordersData]);

  const storageKey = user ? `notifications:lastSeen:${user.id}:admin` : null;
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

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const q = searchQuery.trim().toLowerCase();
  const searchResults = useMemo(() => {
    if (!q) return [] as { id: string; label: string; hint: string; href: string }[];
    const out: { id: string; label: string; hint: string; href: string }[] = [];
    for (const p of projectsData?.data || []) {
      if (p.name?.toLowerCase().includes(q)) {
        out.push({ id: `proj-${p.id}`, label: p.name, hint: "Projeto", href: `/admin/projects/${p.id}/config` });
      }
    }
    for (const p of productsData?.data || []) {
      if (p.name?.toLowerCase().includes(q)) {
        out.push({ id: `prod-${p.id}`, label: p.name, hint: "Produto", href: `/admin/products/${p.id}/config` });
      }
    }
    for (const c of customersSearch?.data || []) {
      if (c.name?.toLowerCase().includes(q) || c.email?.toLowerCase().includes(q)) {
        out.push({ id: `cli-${c.id}`, label: c.name || c.email, hint: c.email || "Cliente", href: `/admin/customers?q=${encodeURIComponent(c.email || "")}` });
      }
    }
    return out.slice(0, 12);
  }, [q, projectsData, productsData, customersSearch]);

  const handleOpenChange = (open: boolean) => {
    setMenuOpen(open);
    if (open && storageKey) {
      const now = new Date();
      setLastSeenAt(now);
      localStorage.setItem(storageKey, now.toISOString());
    }
  };

  return (
    <header className="sticky top-0 z-30 flex header-safe items-center justify-between gap-3 border-b border-border bg-background/80 backdrop-blur-xl px-4 md:px-6">
      {/* Mobile menu toggle */}
      <Button
        variant="ghost"
        size="icon"
        className="shrink-0 md:hidden"
        onClick={onMenuClick}
        aria-label="Abrir menu"
      >
        <Menu className="h-5 w-5" />
      </Button>

      {/* Search */}
      <div className="relative w-full max-w-md">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Buscar projetos, produtos, clientes..."
          className="pl-10 bg-muted/50 border-transparent focus:border-primary"
          readOnly
          onFocus={() => setSearchOpen(true)}
          onClick={() => setSearchOpen(true)}
        />
        <kbd className="absolute right-3 top-1/2 -translate-y-1/2 hidden sm:inline-flex h-5 select-none items-center gap-1 rounded border border-border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground">
          <span className="text-xs">⌘</span>K
        </kbd>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" className="relative" onClick={toggleTheme}>
          <Sun className="h-5 w-5 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
          <Moon className="absolute h-5 w-5 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
          <span className="sr-only">Alternar tema</span>
        </Button>

        <DropdownMenu open={menuOpen} onOpenChange={handleOpenChange}>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="relative">
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-destructive text-[10px] font-bold text-destructive-foreground">
                  {unreadCount}
                </span>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80">
            <DropdownMenuLabel className="flex items-center justify-between">
              Notificações
              {unreadCount > 0 && (
                <Badge variant="secondary" className="text-xs">{unreadCount} novas</Badge>
              )}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <div
              className="flex items-center justify-between gap-2 px-2 py-2"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-2 text-sm">
                <Volume2 className="h-4 w-4 text-muted-foreground" />
                <span>Alertar novas vendas (som)</span>
              </div>
              <Switch
                checked={salesNotifEnabled}
                onCheckedChange={setSalesNotifEnabled}
                aria-label="Alertar novas vendas com som"
              />
            </div>
            {pushSupported && (
              <div
                className="flex items-center justify-between gap-2 px-2 pb-2"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center gap-2 text-sm">
                  <Smartphone className="h-4 w-4 text-muted-foreground" />
                  <span>Alertas no celular (push)</span>
                </div>
                <Switch
                  checked={pushOn}
                  disabled={pushBusy}
                  onCheckedChange={handleTogglePush}
                  aria-label="Receber notificações push de vendas no celular"
                />
              </div>
            )}
            <DropdownMenuSeparator />
            {notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-6 text-muted-foreground gap-2">
                <Inbox className="h-8 w-8" />
                <p className="text-sm">Sem notificações</p>
              </div>
            ) : (
              notifications.map((n) => (
                <DropdownMenuItem
                  key={n.id}
                  className="flex flex-col items-start gap-1 p-3 cursor-pointer"
                  onClick={() => navigate(n.href)}
                >
                  <div className="flex items-center gap-2">
                    <div className={`h-2 w-2 rounded-full ${n.color}`} />
                    <span className="font-medium">{n.title}</span>
                  </div>
                  <p className="text-xs text-muted-foreground ml-4">{n.description}</p>
                  <span className="text-xs text-muted-foreground ml-4">{n.time}</span>
                </DropdownMenuItem>
              ))
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem className="justify-center text-primary cursor-pointer" onClick={() => navigate("/admin/tickets")}>
              Ver todas as notificações
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <Dialog open={searchOpen} onOpenChange={setSearchOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Buscar</DialogTitle>
          </DialogHeader>
          <Input
            autoFocus
            placeholder="Projetos, produtos ou clientes..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <div className="max-h-72 overflow-y-auto space-y-1">
            {q && searchResults.length === 0 && (
              <p className="text-sm text-muted-foreground py-4 text-center">Nenhum resultado</p>
            )}
            {searchResults.map((r) => (
              <button
                key={r.id}
                className="w-full text-left px-3 py-2 rounded-md hover:bg-muted text-sm"
                onClick={() => {
                  setSearchOpen(false);
                  setSearchQuery("");
                  navigate(r.href);
                }}
              >
                <span className="font-medium">{r.label}</span>
                <span className="text-muted-foreground ml-2 text-xs">{r.hint}</span>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </header>
  );
}
