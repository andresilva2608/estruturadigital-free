import { useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Search,
  Filter,
  Clock,
  Package,
  CheckCircle,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useStudentProducts, useStudentProgress } from "@/hooks/useStudent";

interface ProductDisplay {
  id: string;
  title: string;
  thumbnail: string;
  category: string;
  progress: number;
  duration: string;
  lessons: number;
  completedLessons: number;
  lastAccessed?: string;
  type?: string;
  internalRoute?: string;
}

import api from "@/lib/api/client";
import { toast } from "sonner";

function ProductCard({ product, index }: { product: ProductDisplay; index: number }) {
  const [isLoadingApp, setIsLoadingApp] = useState(false);

  const handleAppClick = async (e: React.MouseEvent) => {
    if (product.type === 'EXTERNAL_APP') {
      e.preventDefault();
      setIsLoadingApp(true);
      try {
        const { data } = await api.post('/student/apps/sso', { productId: product.id });
        if (data.url) {
           window.open(data.url, '_blank');
        } else {
           toast.error("Erro ao obter link de acesso");
        }
      } catch (err) {
        console.error(err);
        toast.error("Erro ao abrir aplicativo. Tente novamente.");
      } finally {
        setIsLoadingApp(false);
      }
    }
  };

  const getStatusBadge = () => {
    if (product.progress === 100) {
      return (
        <Badge className="bg-success/20 text-success border-success/30 gap-1">
          <CheckCircle className="h-3 w-3" />
          Concluído
        </Badge>
      );
    }
    if (product.progress > 0) {
      return (
        <Badge className="bg-primary/20 text-primary border-primary/30 gap-1">
          <Loader2 className="h-3 w-3" />
          Em andamento
        </Badge>
      );
    }
    return (
      <Badge className="bg-muted text-muted-foreground border-muted-foreground/30">
        Não iniciado
      </Badge>
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
    >
      <Link
        to={product.internalRoute ? product.internalRoute : product.type === 'EXTERNAL_APP' ? '#' : `/student/product/${product.id}`}
        onClick={handleAppClick}
        className={cn(
          "group/card flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card",
          "transition-all duration-200 hover:border-primary/50 hover:shadow-lg active:scale-[0.99]",
          "touch-manipulation select-none",
          isLoadingApp && "opacity-70 pointer-events-none"
        )}
      >
        {/* Capa */}
        <div className="relative aspect-video w-full overflow-hidden bg-muted">
          <img
            src={product.thumbnail}
            alt={product.title}
            className="h-full w-full object-cover transition-transform duration-300 group-hover/card:scale-105"
            loading="lazy"
          />
          {isLoadingApp && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/50">
              <Loader2 className="h-8 w-8 animate-spin text-white" />
            </div>
          )}
          <div className="absolute left-3 top-3">{getStatusBadge()}</div>
        </div>

        {/* Conteúdo */}
        <div className="flex flex-1 flex-col gap-3 p-4 sm:p-5">
          <h3 className="font-display text-lg font-bold leading-snug text-foreground line-clamp-2 sm:text-xl">
            {product.title}
          </h3>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            {product.duration && product.duration !== "—" && (
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-4 w-4" /> {product.duration}
              </span>
            )}
            {product.lessons > 0 && (
              <span className="inline-flex items-center gap-1.5">
                {product.completedLessons}/{product.lessons} conteúdos
              </span>
            )}
          </div>

          {product.progress > 0 && (
            <div className="mt-auto space-y-1.5 pt-1">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Progresso</span>
                <span className="font-semibold text-primary">{product.progress}%</span>
              </div>
              <Progress value={product.progress} className="h-2" />
            </div>
          )}
        </div>
      </Link>
    </motion.div>
  );
}

export default function StudentProducts() {
  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");

  const { data: productsData, isLoading: productsLoading, error: productsError } = useStudentProducts();
  const { data: progressData, isLoading: progressLoading, error: progressError } = useStudentProgress();
  
  const progressProducts = (progressData as any)?.products || [];
  const progressMap = new Map<string, any>(
    (progressProducts as any[]).map((p: any) => [p.productId || p.id, p])
  );
  
  // Transform API data — o backend já calcula progress/lessonsCount/completedLessons.
  // O progressMap (de /progress) entra só como fallback.
  const products: ProductDisplay[] = (productsData?.data || []).map((p: any) => {
    const progressInfo = progressMap.get(p.id);
    const lessons = p.lessonsCount ?? p.lessons ?? progressInfo?.totalLessons ?? 0;
    const completedLessons =
      typeof p.completedLessons === "number"
        ? p.completedLessons
        : Array.isArray(progressInfo?.completedLessons)
          ? progressInfo.completedLessons.length
          : 0;
    const progress =
      typeof p.progress === "number" && p.progress > 0
        ? p.progress
        : lessons > 0
          ? Math.round((completedLessons / lessons) * 100)
          : p.progress || 0;

    return {
      id: p.id,
      title: p.name || p.title,
      thumbnail: p.thumbnail || "/placeholder-thumbnail.svg",
      category: p.category || "Geral",
      progress,
      duration: p.duration || "—",
      lessons,
      completedLessons,
      lastAccessed: progressInfo?.lastAccessAt || p.lastAccessed || p.lastAccess,
      type: p.type,
      internalRoute: p.internalRoute,
    };
  });

  const filteredProducts = products.filter((product) => {
    const matchesSearch = product.title.toLowerCase().includes(searchTerm.toLowerCase());
    
    let matchesStatus = true;
    if (filterStatus === "completed") matchesStatus = product.progress === 100;
    if (filterStatus === "in_progress") matchesStatus = product.progress > 0 && product.progress < 100;
    if (filterStatus === "not_started") matchesStatus = product.progress === 0;

    return matchesSearch && matchesStatus;
  });

  if (productsLoading || progressLoading) {
    return (
      <div className="mx-auto w-full max-w-screen-2xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <div className="flex items-center justify-center h-64">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </div>
    );
  }

  if (productsError || progressError) {
    return (
      <div className="mx-auto w-full max-w-screen-2xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <div className="flex flex-col items-center justify-center h-64 gap-4">
          <AlertCircle className="h-16 w-16 text-destructive opacity-50" />
          <p className="text-muted-foreground">Erro ao carregar produtos ou progresso. Tente novamente.</p>
          <Button variant="outline" onClick={() => window.location.reload()}>
            Recarregar
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-screen-2xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8"
      >
        <div className="flex items-center gap-3 mb-2">
          <Package className="h-8 w-8 text-primary" />
          <h1 className="font-display text-2xl md:text-3xl font-bold">Meus Produtos</h1>
        </div>
        <p className="text-muted-foreground">
          Você possui {products.length} produto{products.length !== 1 ? 's' : ''} na sua biblioteca
        </p>
      </motion.div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-4 mb-8">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar produto..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-full md:w-[180px]">
            <Filter className="h-4 w-4 mr-2" />
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            <SelectItem value="in_progress">Em andamento</SelectItem>
            <SelectItem value="completed">Concluídos</SelectItem>
            <SelectItem value="not_started">Não iniciados</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Products Grid - 16:9 Cards */}
      {filteredProducts.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredProducts.map((product, index) => (
            <ProductCard key={product.id} product={product} index={index} />
          ))}
        </div>
      ) : (
        <div className="text-center py-12">
          <Package className="h-16 w-16 mx-auto mb-4 text-muted-foreground opacity-50" />
          <h3 className="text-lg font-semibold mb-2">Nenhum produto encontrado</h3>
          <p className="text-muted-foreground">
            {products.length === 0 
              ? "Você ainda não possui produtos. Explore a vitrine para adquirir!"
              : "Tente ajustar os filtros ou termos de busca"}
          </p>
        </div>
      )}
    </div>
  );
}
