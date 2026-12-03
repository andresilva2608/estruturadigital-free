import { useEffect } from "react";
import { useParams, useLocation } from "react-router-dom";
import { Loader2 } from "lucide-react";
import api from "@/lib/api/client";
import { useState } from "react";

interface ProjectPublicConfig {
  name?: string;
  theme?: {
    logo?: string;
    logoDark?: string;
  };
  branding?: {
    name?: string;
    description?: string;
  };
  settings?: {
    checkout?: {
      termsContent?: string;
      privacyContent?: string;
    };
  };
}

export default function ProjectLegalPage() {
  const { slug, page } = useParams();
  const location = useLocation();
  const [loading, setLoading] = useState(true);
  const [project, setProject] = useState<ProjectPublicConfig | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!slug) return;

    setLoading(true);
    setError(false);

    api
      .get(`/public/project-by-slug/${slug}`)
      .then(({ data }) => {
        setProject(data);
      })
      .catch(() => {
        setError(true);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [slug]);

  const isTerms = page === "terms";
  const title = isTerms ? "Termos de Compra" : "Política de Privacidade";
  const projectName = project?.branding?.name || project?.name || "estruturadigital";
  const logo = project?.theme?.logo;

  const content =
    (isTerms
      ? project?.settings?.checkout?.termsContent
      : project?.settings?.checkout?.privacyContent) || "";

  if (!slug || page !== "terms" && page !== "privacy") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-4">
        <div className="max-w-xl text-center space-y-4">
          <h1 className="text-2xl font-bold">Página não encontrada</h1>
          <p className="text-muted-foreground">
            A página que você tentou acessar não existe.
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Carregando {title.toLowerCase()}...</p>
        </div>
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-4">
        <div className="max-w-xl text-center space-y-4">
          <h1 className="text-2xl font-bold">Projeto não encontrado</h1>
          <p className="text-muted-foreground">
            Não foi possível carregar as informações deste projeto.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-background/80 backdrop-blur-sm">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center gap-3">
          {logo ? (
            <img src={logo} alt={projectName} className="h-8 w-auto object-contain" />
          ) : (
            <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-white font-bold">
              {projectName.charAt(0)}
            </div>
          )}
          <div>
            <p className="text-sm font-semibold">{projectName}</p>
            <p className="text-xs text-muted-foreground">{title}</p>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8">
        <h1 className="text-2xl font-bold mb-4">{title}</h1>
        {content ? (
          <div className="prose prose-sm sm:prose-base max-w-none whitespace-pre-wrap">
            {content}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            O administrador deste projeto ainda não configurou o conteúdo de {title.toLowerCase()}.
          </p>
        )}
      </main>
    </div>
  );
}

