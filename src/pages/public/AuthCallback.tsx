import { useEffect, useState, useRef } from "react";
import { useParams, useSearchParams, useNavigate } from "react-router-dom";
import { Loader2, CheckCircle2, XCircle } from "lucide-react";
import { authApi } from "@/lib/api/auth";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAuth, User } from "@/contexts/AuthContext";

type CallbackStatus = "verifying" | "success" | "error";

function homeForRole(role?: string): string {
  if (role === "superadmin") return "/superadmin";
  if (role === "admin") return "/admin";
  return "/student";
}

/** Só path interno `/student/...` — campanhas (teste de 7 dias) caem na a área de membros. */
function safeStudentRedirect(raw: string | null): string | null {
  if (!raw || raw.length > 200) return null;
  if (raw.startsWith("//") || raw.includes("://") || raw.includes("\\") || raw.includes("?")) return null;
  if (!/^\/student(\/[A-Za-z0-9_-]+)*\/?$/.test(raw)) return null;
  return raw;
}

export default function AuthCallback() {
  const [searchParams] = useSearchParams();
  const { code } = useParams();
  const navigate = useNavigate();
  const [status, setStatus] = useState<CallbackStatus>("verifying");
  const [error, setError] = useState("");
  const { setSession } = useAuth();
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;

    const token = (code || searchParams.get("token") || searchParams.get("code") || "").trim();
    if (!token) {
      setStatus("error");
      setError("Link incompleto. Entre com e-mail e senha ou peça um novo acesso.");
      return;
    }

    (async () => {
      try {
        const response = await authApi.verifyMagicLink(token);
        const { token: authToken, user, redirect } = response.data;
        setSession(authToken, user as User);
        setStatus("success");
        // Hard navigation: evita corrida React (setState + navigate) que
        // mandava o aluno autenticado de volta ao login no WebView.
        window.location.replace(
          (user.role === "student" && safeStudentRedirect(searchParams.get("redirect") || redirect || null))
            || homeForRole(user.role),
        );
      } catch (err: any) {
        console.error("Magic link verification failed:", err);
        setStatus("error");
        setError(
          err.response?.data?.message ||
            err.response?.data?.error ||
            "Não foi possível validar este link. Entre com e-mail e senha ou peça um novo acesso.",
        );
      }
    })();
  }, [code, searchParams, setSession]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md border-border">
        <CardContent className="flex flex-col items-center gap-6 py-12">
          {status === "verifying" && (
            <>
              <Loader2 className="h-12 w-12 animate-spin text-primary" />
              <div className="text-center">
                <h2 className="text-xl font-bold">Verificando acesso...</h2>
                <p className="text-sm text-muted-foreground mt-2">
                  Aguarde enquanto validamos seu link de acesso.
                </p>
              </div>
            </>
          )}

          {status === "success" && (
            <>
              <CheckCircle2 className="h-12 w-12 text-success" />
              <div className="text-center">
                <h2 className="text-xl font-bold text-success">Acesso verificado!</h2>
                <p className="text-sm text-muted-foreground mt-2">
                  Redirecionando para sua área...
                </p>
              </div>
            </>
          )}

          {status === "error" && (
            <>
              <XCircle className="h-12 w-12 text-destructive" />
              <div className="text-center">
                <h2 className="text-xl font-bold text-destructive">Falha na verificação</h2>
                <p className="text-sm text-muted-foreground mt-2">{error}</p>
              </div>
              <div className="flex gap-3 mt-4">
                <Button variant="outline" onClick={() => navigate("/student/login")}>
                  Ir para Login
                </Button>
                <Button variant="outline" onClick={() => navigate("/")}>
                  Página Inicial
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
