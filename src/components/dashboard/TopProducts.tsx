import { useMemo } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Users, DollarSign, Loader2, Package } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { useTopProducts } from "@/hooks/useAnalytics";
import { format, subMonths } from "date-fns";

export function TopProducts() {
  const now = new Date();
  const endDate = format(now, "yyyy-MM-dd");
  const startDate = format(subMonths(now, 1), "yyyy-MM-dd");

  const { data: topProductsData, isLoading } = useTopProducts({ startDate, endDate });

  const products = useMemo(() => {
    const rows = topProductsData?.data ?? (Array.isArray(topProductsData) ? topProductsData : []);
    return rows.slice(0, 4).map((p: any) => ({
      id: p.productId,
      name: p.name || "Produto sem nome",
      students: p.sales ?? 0,
      revenue: `R$ ${(p.revenue ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`,
      completion: Math.min(Math.round(((p.sales ?? 0) / (rows[0]?.sales || 1)) * 100), 100),
    }));
  }, [topProductsData]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.4 }}
      className="rounded-xl border border-border bg-card p-6"
    >
      <div className="flex items-center justify-between mb-6">
        <h2 className="font-display text-lg font-semibold">Produtos em Destaque</h2>
        <Link to="/admin/products" className="text-sm text-primary hover:underline">Ver todos</Link>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center h-40">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : products.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-40 text-muted-foreground gap-2">
          <Package className="h-10 w-10" />
          <p className="text-sm">Nenhum produto encontrado no período</p>
        </div>
      ) : (
        <div className="space-y-4">
          {products.map((product: any, index: number) => (
            <motion.div
              key={product.id}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.3, delay: 0.1 * index }}
              className="group flex items-center gap-4 p-3 rounded-lg hover:bg-muted/50 transition-colors cursor-pointer"
            >
              {/* Icon placeholder */}
              <div className="relative shrink-0 flex items-center justify-center h-12 w-20 rounded-lg bg-muted">
                <Package className="h-6 w-6 text-muted-foreground" />
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-medium text-sm truncate">{product.name}</p>
                </div>

                <div className="flex items-center gap-4 mt-1 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Users className="h-3 w-3" />
                    {product.students}
                  </span>
                  <span className="flex items-center gap-1">
                    <DollarSign className="h-3 w-3" />
                    {product.revenue}
                  </span>
                </div>

                {/* Completion Bar */}
                <div className="mt-2 flex items-center gap-2">
                  <Progress value={product.completion} className="h-1.5 flex-1" />
                  <span className="text-xs text-muted-foreground shrink-0">
                    {product.completion}%
                  </span>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </motion.div>
  );
}
