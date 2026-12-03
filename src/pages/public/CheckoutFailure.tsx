import { useSearchParams, useNavigate } from "react-router-dom";
import { XCircle, ArrowLeft } from "lucide-react";

export default function CheckoutFailure() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const orderId = searchParams.get("orderId");

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4" style={{ colorScheme: "light" }}>
      <div className="bg-white rounded-lg shadow-sm border p-8 text-center max-w-md w-full">
        <div className="h-16 w-16 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-6">
          <XCircle className="h-8 w-8 text-red-600" />
        </div>

        <h1 className="text-2xl font-bold text-gray-900 mb-2">
          Pagamento não aprovado
        </h1>

        <p className="text-gray-600 mb-6">
          Houve um problema com seu pagamento. Verifique os dados do cartão ou tente outro método de pagamento.
        </p>

        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
          <p className="text-red-600 text-sm">
            Possíveis motivos: dados incorretos, limite insuficiente ou cartão bloqueado para compras online.
          </p>
        </div>

        {orderId && (
          <p className="text-xs text-gray-400 mb-6">
            Pedido: #{orderId}
          </p>
        )}

        <button
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-2 bg-gray-800 text-white px-6 py-3 rounded-lg font-medium hover:bg-gray-700 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Tentar novamente
        </button>

        <p className="text-xs text-gray-400 mt-6">
          Powered by <span className="font-semibold">estruturadigital</span>
        </p>
      </div>
    </div>
  );
}
