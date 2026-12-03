import { useEffect, useState } from "react";
import { Outlet } from "react-router-dom";
import { AppSidebar } from "./AppSidebar";
import { Header } from "./Header";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { cn } from "@/lib/utils";
import { useSalesNotifications } from "@/hooks/useSalesNotifications";
import { useSalesNotificationsEnabled } from "@/hooks/useSalesNotificationsEnabled";
import { removeTenantThemeVars } from "@/lib/tenant-theme";

export function AdminLayout() {
  // O painel admin usa sempre a identidade Estrutura Digital. Remove vars de tema de
  // tenant que tenham sido aplicadas ao visitar a área do aluno (o cache do
  // tema fica intacto — o aluno continua abrindo sem flash).
  useEffect(() => {
    removeTenantThemeVars();
  }, []);

  // Admin-only: real-time sale toast + cash-register sound. Never mounted for students.
  // Each admin can toggle it on/off (persisted per user/device).
  const { enabled } = useSalesNotificationsEnabled();
  useSalesNotifications(enabled);

  // Desktop collapse + mobile drawer state for the sidebar.
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background">
      <AppSidebar
        collapsed={collapsed}
        setCollapsed={setCollapsed}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />
      <div className={cn("transition-all duration-300", collapsed ? "md:pl-[72px]" : "md:pl-[260px]")}>
        <Header onMenuClick={() => setMobileOpen(true)} />
        <main className="admin-main p-6">
          <ErrorBoundary>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
}
