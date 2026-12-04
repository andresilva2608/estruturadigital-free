import { MetaBrowserReceipt } from './MetaBrowserReceipt';
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ShoppingCart, Loader2, Inbox } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { paymentsApi } from "@/lib/api/payments";
import { useProducts } from "@/hooks/useProducts";

function formatRelativeTime(date: string): string {
  const then = new Date(date);
  if (isNaN(then.getTime())) return "";
  const diffMs = Date.now() - then.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMin < 1) return "agora mesmo";
  if (diffMin < 60) return `há ${diffMin} min`;
  if (diffHours < 24) return `há ${diffHours} hora${diffHours > 1 ? "s" : ""}`;
  if (diffDays < 7) return `há ${diffDays} dia${diffDays > 1 ? "s" : ""}`;
  return then.toLocaleDateString("pt-BR");
}

export function RecentSales() {
  const navigate = useNavigate();
  const { data: products } = useProducts();
  const { data: ordersRes, isLoading } = useQuery({
    queryKey: ["orders", "recent-paid"],
    queryFn: () => paymentsApi.listOrders({ status: "paid", limit: 8 }),
    refetchInterval: 60_000,
  });

  const productNames = new Map<string, string>(
    (products?.data || []).map((p: any) => [p.id, p.name])
  );
  const sales = ordersRes?.data || [];

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.3 }}
      className="rounded-xl border border-border bg-card p-6"
    >
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="font-display text-xl font-semibold">Últimas Vendas</h2>
          <p className="text-sm text-muted-foreground">Clique para ver o cliente</p>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center h-40">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : sales.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-40 text-muted-foreground gap-2">
          <Inbox className="h-10 w-10" />
          <p className="text-sm">Nenhuma venda ainda</p>
        </div>
      ) : (
        <div className="space-y-2">
          {sales.map((order, index) => (
            <motion.div
              key={order.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.3, delay: 0.05 * index }}
              onClick={() =>
                navigate(`/admin/customers?q=${encodeURIComponent(order.customerEmail || "")}`)
              }
              className="group flex items-center gap-4 p-3 rounded-lg hover:bg-muted/50 transition-colors cursor-pointer"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-success/20 transition-transform group-hover:scale-110">
                <ShoppingCart className="h-5 w-5 text-success" />
              </div>

              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm truncate">
                  {order.customerName || order.customerEmail}
                </p>
                <p className="text-sm text-muted-foreground truncate">
                  <span
                    className="hover:text-primary hover:underline"
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(`/admin/products/${order.productId}/config`);
                    }}
                  >
                    {productNames.get(order.productId) || order.productId}
                  </span>
                </p>
                {(order.metaBrowserExpected || order.conversionDelivery?.metaBrowser) &&
                  <MetaBrowserReceipt receipt={order.conversionDelivery?.metaBrowser} />}
              </div>

              <div className="text-right shrink-0">
                <Badge variant="secondary" className="bg-success/15 text-success">
                  R$ {Number(order.amount || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                </Badge>
                <p className="text-xs text-muted-foreground mt-1">
                  {formatRelativeTime(order.createdAt)}
                </p>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </motion.div>
  );
}
