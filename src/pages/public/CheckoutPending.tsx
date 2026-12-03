import { useSearchParams } from "react-router-dom";
import { Clock, Mail, RefreshCw } from "lucide-react";

export default function CheckoutPending() {
  const [searchParams] = useSearchParams();
  const orderId = searchParams.get("orderId");

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4" style={{ colorScheme: "light" }}>
      <div className="bg-white rounded-lg shadow-sm border p-8 text-center max-w-md w-full">
        <div className="h-16 w-16 rounded-full bg-yellow-100 flex items-center justify-center mx-auto mb-6">
          <Clock className="h-8 w-8 text-yellow-600" />
        </div>

        <h1 className="text-2xl font-bold text-gray-900 mb-2">
          Pagamento em processamento
        </h1>

        <p className="text-gray-600 mb-6">
          Seu pagamento está sendo processado. Assim que for confirmado, você receberá um email com os dados de acesso.
        </p>

        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6">
          <div className="flex items-center justify-center gap-2 text-yellow-700 mb-1">
            <Mail className="h-4 w-4" />
            <span className="font-medium text-sm">Fique atento ao seu email</span>
          </div>
          <p className="text-yellow-600 text-xs">
            Você será notificado por email assim que o pagamento for confirmado.
          </p>
        </div>

        {orderId && (
          <p className="text-xs text-gray-400 mb-6">
            Pedido: #{orderId}
          </p>
        )}

        <button
          onClick={() => window.location.reload()}
          className="inline-flex items-center gap-2 bg-gray-800 text-white px-6 py-3 rounded-lg font-medium hover:bg-gray-700 transition-colors"
        >
          <RefreshCw className="h-4 w-4" />
          Verificar status
        </button>

        <p className="text-xs text-gray-400 mt-6">
          Powered by <span className="font-semibold">estruturadigital</span>
        </p>
      </div>
    </div>
  );
}
