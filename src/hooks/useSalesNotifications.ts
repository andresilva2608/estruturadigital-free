import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { paymentsApi } from "@/lib/api/payments";
import { playSaleAlert, unlockSalesSound } from "@/lib/sales-sound";

/**
 * Admin-only: polls paid orders and fires a toast + cash-register sound for each
 * NEW sale that lands while the admin has the panel open. Pre-existing sales at
 * mount are used as a silent baseline so the admin isn't flooded on load.
 *
 * Must only be mounted inside the admin shell — never the student area.
 */
export function useSalesNotifications(enabled = true) {
  const navigate = useNavigate();
  const seenIds = useRef<Set<string>>(new Set());
  const initialized = useRef(false);

  // Browser autoplay policy: unlock the AudioContext on the first user gesture.
  useEffect(() => {
    if (!enabled) return;
    const unlock = () => unlockSalesSound();
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, [enabled]);

  // When disabled, drop the baseline so re-enabling won't replay sales that
  // landed while it was off.
  useEffect(() => {
    if (!enabled) initialized.current = false;
  }, [enabled]);

  const { data } = useQuery({
    queryKey: ["admin-sales-notifications"],
    queryFn: () => paymentsApi.listOrders({ status: "paid", limit: 20 }),
    enabled,
    // 60s mantém o som de venda praticamente em tempo real custando metade
    // das leituras; em background continua ativo de propósito (o som deve
    // tocar mesmo com o admin em outra aba).
    refetchInterval: 60000,
    refetchIntervalInBackground: true,
    staleTime: 0,
  });

  useEffect(() => {
    if (!enabled || !data?.data) return;
    const orders = data.data;

    // First successful fetch establishes the baseline — don't announce old sales.
    if (!initialized.current) {
      initialized.current = true;
      orders.forEach((o) => seenIds.current.add(o.id));
      return;
    }

    const fresh = orders.filter((o) => !seenIds.current.has(o.id));
    if (fresh.length === 0) return;
    fresh.forEach((o) => seenIds.current.add(o.id));

    // Oldest -> newest so the most recent sale ends up on top of the toast stack.
    [...fresh].reverse().forEach((order, idx) => {
      setTimeout(() => playSaleAlert(), idx * 250);
      const valor = `R$ ${Number(order.amount || 0).toLocaleString("pt-BR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;
      toast.success(`Nova venda: ${valor} 🤑`, {
        description: order.customerName ? `Cliente: ${order.customerName}` : undefined,
        duration: 8000,
        position: "top-center",
        action: {
          label: "Ver",
          onClick: () => navigate("/admin/customers"),
        },
      });
    });
  }, [data, enabled]);
}
