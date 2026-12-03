import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import api from "@/lib/api/client";

export default function ProjectSlug() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!slug) {
      setError(true);
      return;
    }

    api.get(`/public/project-by-slug/${slug}`)
      .then(({ data }) => {
        // Store project context for the login page
        sessionStorage.setItem("projectSlug", slug);
        sessionStorage.setItem("projectContext", JSON.stringify(data));
        
        // Preserve query params (UTMs, etc)
        const currentSearch = window.location.search;
        const separator = currentSearch ? '&' : '?';
        const targetUrl = `/student/login${currentSearch}${separator}slug=${slug}`;
        
        navigate(targetUrl, { replace: true });
      })
      .catch(() => {
        setError(true);
      });
  }, [slug, navigate]);

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-4">
          <h1 className="text-2xl font-bold">Projeto não encontrado</h1>
          <p className="text-muted-foreground">
            O projeto "{slug}" não existe ou está desativado.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="flex flex-col items-center gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-muted-foreground">Carregando projeto...</p>
      </div>
    </div>
  );
}
