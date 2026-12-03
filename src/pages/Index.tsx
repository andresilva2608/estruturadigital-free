import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Link, useNavigate } from "react-router-dom";
import { Crown, ArrowRight, Sparkles, Shield, Zap, Users, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isPlatformDefaultHost } from "@/lib/platform";

function isCustomDomain(): boolean {
  return !isPlatformDefaultHost(window.location.hostname);
}

export default function Index() {
  const navigate = useNavigate();
  const custom = isCustomDomain();
  const [domainChecked, setDomainChecked] = useState(!custom);

  useEffect(() => {
    if (!custom) return;
    const hostname = window.location.hostname;
    // Use absolute API URL — relative URLs hit Firebase Hosting which returns index.html
    const apiBase = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1';
    fetch(`${apiBase}/public/project-by-domain?domain=${encodeURIComponent(hostname)}`, { credentials: 'omit' })
      .then(r => r.ok ? r.json() : Promise.reject(r.status))
      .then((data) => {
        sessionStorage.setItem("projectSlug", data.slug);
        sessionStorage.setItem("projectContext", JSON.stringify(data));
        navigate(`/student/login?slug=${data.slug}`, { replace: true });
      })
      .catch(() => {
        setDomainChecked(true); // domain not configured — show normal landing
      });
  }, []);

  if (!domainChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background overflow-hidden">
      {/* Hero Section */}
      <div className="relative">
        {/* Background Effects */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-primary/20 via-background to-background" />
        <div className="absolute top-20 left-1/4 w-96 h-96 bg-primary/30 rounded-full blur-[120px] animate-pulse" />
        <div className="absolute top-40 right-1/4 w-80 h-80 bg-secondary/30 rounded-full blur-[100px] animate-pulse" style={{ animationDelay: '1s' }} />

        {/* Content */}
        <div className="relative z-10 container mx-auto px-6 pt-20 pb-32">
          {/* Nav */}
          <nav className="flex items-center justify-between mb-20">
            <div className="flex items-center gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-secondary">
                <img src="/estrutura-icon.svg" alt="" className="h-5 w-5" />
              </div>
              <span className="font-display text-xl font-bold gradient-text">
                ESTRUTURA DIGITAL
              </span>
            </div>
            <div className="flex items-center gap-4">
              <Link to="/admin">
                <Button variant="ghost" className="hidden sm:inline-flex">
                  Login
                </Button>
              </Link>
              <Link to="/admin">
                <Button className="bg-gradient-to-r from-primary to-secondary hover:opacity-90">
                  Começar Agora
                </Button>
              </Link>
            </div>
          </nav>

          {/* Hero Content */}
          <div className="max-w-4xl mx-auto text-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
            >
              <span className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-4 py-1.5 text-sm text-primary mb-6">
                <Sparkles className="h-4 w-4" />
                Plataforma Multi-Tenant de Produtos Digitais
              </span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="font-display text-4xl sm:text-5xl md:text-6xl font-bold leading-tight mb-6"
            >
              Sua área de membros{" "}
              <span className="gradient-text">profissional</span> em minutos
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="text-lg text-muted-foreground mb-10 max-w-2xl mx-auto"
            >
              Crie, gerencie e monetize seus cursos online, e-books e produtos
              digitais com uma plataforma completa, personalizada e integrada.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.3 }}
              className="flex flex-col sm:flex-row items-center justify-center gap-4"
            >
              <Link to="/admin">
                <Button
                  size="lg"
                  className="gap-2 bg-gradient-to-r from-primary to-secondary hover:opacity-90 shadow-lg shadow-primary/30 h-12 px-8"
                >
                  Acessar Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/admin/login">
                <Button
                  variant="outline"
                  size="lg"
                  className="gap-2 h-12 px-8"
                >
                  Ver Demonstração
                </Button>
              </Link>
            </motion.div>
          </div>

          {/* Dashboard Preview */}
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.4 }}
            className="mt-20 relative"
          >
            <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-transparent z-10 pointer-events-none" />
            <div className="rounded-xl border border-border overflow-hidden shadow-2xl shadow-primary/10 bg-card">
              <div className="flex items-center gap-2 px-4 py-3 border-b border-border bg-muted/50">
                <div className="flex gap-1.5">
                  <div className="w-3 h-3 rounded-full bg-destructive/80" />
                  <div className="w-3 h-3 rounded-full bg-warning/80" />
                  <div className="w-3 h-3 rounded-full bg-success/80" />
                </div>
                <div className="flex-1 flex justify-center">
                  <div className="px-4 py-1 rounded-md bg-muted text-xs text-muted-foreground">
                    localhost
                  </div>
                </div>
              </div>
              <div className="aspect-[16/9] bg-gradient-to-br from-card via-card to-muted flex items-center justify-center">
                <div className="text-center">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-secondary mx-auto mb-4">
                    <img src="/estrutura-icon.svg" alt="" className="h-8 w-8" />
                  </div>
                  <p className="text-muted-foreground">
                    <Link to="/admin" className="text-primary hover:underline">
                      Clique aqui
                    </Link>{" "}
                    para ver o dashboard completo
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Features Section */}
      <section className="py-24 bg-muted/30">
        <div className="container mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="font-display text-3xl font-bold mb-4">
              Tudo que você precisa em um só lugar
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Uma plataforma completa para criar, gerenciar e escalar seu negócio
              de produtos digitais
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: Zap,
                title: "Múltiplos Projetos",
                description:
                  "Crie áreas de membros ilimitadas com domínios personalizados e temas únicos.",
              },
              {
                icon: Users,
                title: "Gestão de Clientes",
                description:
                  "Acompanhe o progresso, engajamento e histórico completo de cada aluno.",
              },
              {
                icon: Shield,
                title: "Integração de Vendas",
                description:
                  "Conecte com Hotmart, Efi Pay, Stripe e receba clientes automaticamente.",
              },
              {
                icon: Sparkles,
                title: "Gamificação",
                description:
                  "Pontos, badges, certificados e rankings para engajar seus alunos.",
              },
              {
                icon: Crown,
                title: "Personalização Total",
                description:
                  "Cores, logos, fontes e layout personalizados para cada projeto.",
              },
              {
                icon: ArrowRight,
                title: "Automações",
                description:
                  "Envie credenciais por WhatsApp e email automaticamente via N8n.",
              },
            ].map((feature, index) => (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.1 }}
                className="group rounded-xl border border-border bg-card p-6 transition-all hover:border-primary/50 hover:shadow-lg"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 mb-4 group-hover:bg-primary/20 transition-colors">
                  <feature.icon className="h-6 w-6 text-primary" />
                </div>
                <h3 className="font-semibold mb-2">{feature.title}</h3>
                <p className="text-sm text-muted-foreground">
                  {feature.description}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-24">
        <div className="container mx-auto px-6">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary/20 via-secondary/10 to-background border border-primary/30 p-12 text-center"
          >
            <div className="absolute -top-20 -right-20 w-60 h-60 bg-primary/20 rounded-full blur-3xl" />
            <div className="absolute -bottom-20 -left-20 w-60 h-60 bg-secondary/20 rounded-full blur-3xl" />

            <div className="relative z-10">
              <h2 className="font-display text-3xl font-bold mb-4">
                Pronto para começar?
              </h2>
              <p className="text-muted-foreground mb-8 max-w-xl mx-auto">
                Crie sua área de membros profissional agora mesmo e comece a
                monetizar seus conhecimentos.
              </p>
              <Link to="/admin">
                <Button
                  size="lg"
                  className="gap-2 bg-gradient-to-r from-primary to-secondary hover:opacity-90"
                >
                  Acessar Plataforma
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border py-8">
        <div className="container mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-secondary">
              <img src="/estrutura-icon.svg" alt="" className="h-4 w-4" />
            </div>
            <span className="font-display font-bold gradient-text">
              ESTRUTURA DIGITAL
            </span>
          </div>
          <p className="text-sm text-muted-foreground">
            © 2024 Estrutura Digital. Todos os direitos reservados.
          </p>
        </div>
      </footer>
    </div>
  );
}
