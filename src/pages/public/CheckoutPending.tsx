import { useOrderStatus } from "@/hooks/usePayments";
import { Navigate, useSearchParams } from "react-router-dom";
import { Clock, Mail, RefreshCw } from "lucide-react";

export default function CheckoutPending() {
  const [searchParams] = useSearchParams();
  const orderId = searchParams.get("orderId");

  const { data, refetch, isFetching } = useOrderStatus(orderId || "", { enabled: !!orderId, refetchInterval: 10000 });
  if (data?.status === "paid") return <Navigate replace to={"/checkout/success?orderId=" + encodeURIComponent(orderId!)} />;
  if (data?.status === "failed" || data?.status === "cancelled") return <Navigate replace to="/checkout/failure" />;

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="bg-card rounded-lg shadow-sm border p-8 text-center max-w-md w-full">
        <div className="h-16 w-16 rounded-full bg-warning/15 flex items-center justify-center mx-auto mb-6">
          <Clock className="h-8 w-8 text-warning" />
        </div>

        <h1 className="text-2xl font-bold text-foreground mb-2">
          Pagamento em processamento
        </h1>

        <p className="text-muted-foreground mb-6">
          Seu pagamento está sendo processado. Assim que for confirmado, você receberá um email com os dados de acesso.
        </p>

        <div className="bg-warning/10 border border-warning/30 rounded-lg p-4 mb-6">
          <div className="flex items-center justify-center gap-2 text-warning mb-1">
            <Mail className="h-4 w-4" />
            <span className="font-medium text-sm">Fique atento ao seu email</span>
          </div>
          <p className="text-warning text-xs">
            Você será notificado por email assim que o pagamento for confirmado.
          </p>
        </div>

        {orderId && (
          <p className="text-xs text-muted-foreground mb-6">
            Pedido: #{orderId}
          </p>
        )}

        <button
          disabled={!orderId || isFetching}
          onClick={() => refetch()}
          className="inline-flex items-center gap-2 bg-primary text-primary-foreground px-6 py-3 rounded-lg font-medium hover:bg-primary/90 transition-colors"
        >
          <RefreshCw className="h-4 w-4" />
          Verificar status
        </button>

        <p className="text-xs text-muted-foreground mt-6">
          Powered by <span className="font-semibold">estruturadigital</span>
        </p>
      </div>
    </div>
  );
}
