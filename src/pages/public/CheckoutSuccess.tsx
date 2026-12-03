import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { CheckCircle, Mail, ArrowRight } from "lucide-react";

export default function CheckoutSuccess() {
  const [searchParams] = useSearchParams();
  const orderId = searchParams.get("orderId");
  const slug = searchParams.get("slug");
  const clarityId = searchParams.get("clarityId");
  
  useEffect(() => {
    if (clarityId && !window.clarity) {
      (function(c,l,a,r,i,t,y){
        c[a]=c[a]||function(...args){(c[a].q=c[a].q||[]).push(args)};
        t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
        y=l.getElementsByTagName(r)[0];
        y.parentNode.insertBefore(t,y);
      })(window, document, "clarity", "script", clarityId);
    }
  }, [clarityId]);

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4" style={{ colorScheme: "light" }}>
      <div className="bg-white rounded-lg shadow-sm border p-8 text-center max-w-md w-full">
        <div className="h-16 w-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-6">
          <CheckCircle className="h-8 w-8 text-green-600" />
        </div>

        <h1 className="text-2xl font-bold text-gray-900 mb-2">
          Compra confirmada!
        </h1>

        <p className="text-gray-600 mb-6">
          Procure o link de acesso no e-mail informado na compra.
        </p>

        <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6">
          <div className="flex items-center justify-center gap-2 text-green-700 mb-1">
            <Mail className="h-4 w-4" />
            <span className="font-medium text-sm">Verifique seu email</span>
          </div>
          <p className="text-green-600 text-xs">
            Confira também a caixa de spam. Se precisar, solicite um novo link na área do aluno.
          </p>
        </div>

        {orderId && (
          <p className="text-xs text-gray-400 mb-6">
            Pedido: #{orderId}
          </p>
        )}

        <a
          href={slug ? `/student/login?slug=${encodeURIComponent(slug)}` : "/student/login"}
          className="inline-flex items-center gap-2 bg-green-600 text-white px-6 py-3 rounded-lg font-medium hover:bg-green-700 transition-colors"
        >
          Ir para a área do aluno
          <ArrowRight className="h-4 w-4" />
        </a>

        <p className="text-xs text-gray-400 mt-6">
          Powered by <span className="font-semibold">estruturadigital</span>
        </p>
      </div>
    </div>
  );
}
