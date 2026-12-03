import { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import {
  Play,
  Clock,
  Lock,
  TrendingUp,
  Award,
  ChevronRight,
  ChevronLeft,
  Heart,
  ShoppingCart,
  Eye,
  RefreshCw,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useStudentHome, useStudentProjectConfig } from "@/hooks/useStudent";
import { useAuth } from "@/contexts/AuthContext";

interface ProductCardData {
  id: string;
  title: string;
  thumbnail: string;
  category: string;
  progress?: number;
  duration: string;
  lessons: number;
  isLocked?: boolean;
  price?: string;
  isFavorite?: boolean;
  isPurchased?: boolean;
  isFree?: boolean;
  showInShowcase?: boolean;
  checkoutUrl?: string;
  billingType?: 'one_time' | 'subscription';
  subscriptionPeriod?: 'monthly' | 'quarterly' | 'semiannual' | 'annual';
  trialDays?: number;
  type?: string;
  internalRoute?: string;
  expired?: boolean;
  renewalOfferId?: string | null;
}

import api from "@/lib/api/client";
import { toast } from "sonner";

function ProductCard({ product, index }: { product: ProductCardData; index: number }) {
  const [isFavorite, setIsFavorite] = useState(product.isFavorite || false);
  const [isLoadingApp, setIsLoadingApp] = useState(false);

  // Produto grátis não é "compra": qualquer aluno acessa o conteúdo direto.
  const isAvailableForPurchase = !product.isPurchased && product.showInShowcase && !product.isFree;

  const handleAppClick = async (e: React.MouseEvent) => {
    if (product.type === 'EXTERNAL_APP' && product.isPurchased) {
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

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3, delay: index * 0.05 }}
      className="group/card relative flex-shrink-0 w-[280px] md:w-[360px] snap-start select-none"
    >
      <Link
        to={isAvailableForPurchase ? (product.checkoutUrl || "#") : (product.internalRoute ? product.internalRoute : product.type === 'EXTERNAL_APP' ? '#' : `/student/product/${product.id}`)}
        onClick={handleAppClick}
        className={cn(
          "block touch-manipulation active:scale-[0.98] transition-transform duration-150",
          isLoadingApp && "opacity-70 pointer-events-none"
        )}
      >
        <div className="relative aspect-video overflow-hidden rounded-xl border border-border bg-card transition-all duration-300 hover:border-primary/50 hover:shadow-xl hover:shadow-primary/10">
          {/* Thumbnail */}
          <img
            src={product.thumbnail}
            alt={product.title}
            className="h-full w-full object-cover transition-transform duration-500 group-hover/card:scale-110"
          />

          {/* Overlay */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />

          {/* Loading Spinner for App */}
          {isLoadingApp && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/50 z-20">
              <Loader2 className="h-8 w-8 animate-spin text-white" />
            </div>
          )}

          {/* Selo de acesso expirado */}
          {product.expired && (
            <span className="absolute left-2 top-2 z-10 inline-flex items-center rounded-full bg-amber-500 px-2.5 py-1 text-xs font-semibold text-white shadow">
              Acesso expirado · Renovar
            </span>
          )}

          {/* Selo de produto grátis */}
          {product.isFree && !product.isPurchased && (
            <span className="absolute left-2 top-2 z-10 inline-flex items-center rounded-full bg-emerald-500 px-2.5 py-1 text-xs font-semibold text-white shadow">
              Grátis
            </span>
          )}

          {/* Lock Overlay for showcase products */}
          {isAvailableForPurchase && (
            <div className="absolute inset-0 flex flex-col bg-black/70 backdrop-blur-sm">
              {/* Title + metrics at top */}
              <div className="p-4 pb-2">
                <h3 className="font-semibold text-white line-clamp-2 text-sm mb-1.5">
                  {product.title}
                </h3>
                <div className="flex items-center gap-3 text-xs text-white/60">
                  <div className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    <span>{product.duration}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span>{product.lessons} conteúdos</span>
                  </div>
                </div>
              </div>
              {/* Lock + buy in center */}
              <div className="flex-1 flex flex-col items-center justify-center gap-3">
                <Lock className="h-8 w-8 text-white" />
                {product.billingType === 'subscription' && (
                  <Badge className="bg-primary/80 text-primary-foreground">
                    <RefreshCw className="h-3 w-3 mr-1" />
                    Assinatura
                  </Badge>
                )}
                {product.price && (
                  <p className="text-white font-semibold text-sm">{product.price}</p>
                )}
                <Button size="sm" className="bg-primary hover:bg-primary/90 gap-2">
                  <ShoppingCart className="h-4 w-4" />
                  {product.billingType === 'subscription' ? 'Assinar Agora' : 'Adquirir Agora'}
                </Button>
              </div>
            </div>
          )}

          {/* Favorite Button for owned products — 44×44 touch target */}
          {product.isPurchased && (
            <button
              onClick={(e) => {
                e.preventDefault();
                setIsFavorite(!isFavorite);
              }}
              className="absolute right-2 top-2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full bg-black/60 backdrop-blur-sm hover:bg-black/80 transition-colors touch-manipulation active:scale-90"
            >
              <Heart
                className={cn(
                  "h-4 w-4 transition-colors",
                  isFavorite ? 'fill-red-500 text-red-500' : 'text-white'
                )}
              />
            </button>
          )}

          {/* Preview Button for showcase products — 44×44 touch target */}
          {isAvailableForPurchase && (
            <button
              onClick={(e) => {
                e.preventDefault();
              }}
              className="absolute right-2 top-2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full bg-black/60 backdrop-blur-sm hover:bg-black/80 transition-colors touch-manipulation active:scale-90"
            >
              <Eye className="h-4 w-4 text-white" />
            </button>
          )}

          {/* Content */}
          <div className="absolute bottom-0 left-0 right-0 p-4">
            <h3 className="font-semibold text-white line-clamp-2 mb-2">
              {product.title}
            </h3>

            <div className="flex items-center gap-3 text-xs text-white/70">
              <div className="flex items-center gap-1">
                <Clock className="h-3 w-3" />
                <span>{product.duration}</span>
              </div>
              <div className="flex items-center gap-1">
                <span>{product.lessons} conteúdos</span>
              </div>
            </div>

            {/* Progress for owned/free products */}
            {product.progress !== undefined && (product.isPurchased || product.isFree) && (
              <div className="mt-3 space-y-1">
                <div className="flex items-center justify-between text-xs text-white/70">
                  <span>Progresso</span>
                  <span className="text-primary font-medium">{product.progress}%</span>
                </div>
                <Progress value={product.progress} className="h-1.5" />
              </div>
            )}
          </div>
        </div>
      </Link>
    </motion.div>
  );
}

function ProductRow({
  title,
  products,
  icon: Icon,
  showViewAll = true,
  emptyMessage,
  isLoading = false,
}: {
  title: string;
  products: ProductCardData[];
  icon?: React.ElementType;
  showViewAll?: boolean;
  emptyMessage?: string;
  isLoading?: boolean;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);

  const scroll = (direction: "left" | "right") => {
    if (scrollRef.current) {
      const scrollAmount = 380;
      scrollRef.current.scrollBy({
        left: direction === "left" ? -scrollAmount : scrollAmount,
        behavior: "smooth",
      });
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 px-4 md:px-10">
          {Icon && <Icon className="h-5 w-5 text-primary" />}
          <h2 className="font-display text-xl font-bold">{title}</h2>
        </div>
        <div className="px-4 md:px-10">
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        </div>
      </div>
    );
  }

  if (products.length === 0 && emptyMessage) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 px-4 md:px-10">
          {Icon && <Icon className="h-5 w-5 text-primary" />}
          <h2 className="font-display text-xl font-bold">{title}</h2>
        </div>
        <div className="px-4 md:px-10">
          <div className="py-8 text-center text-muted-foreground">
            {emptyMessage}
          </div>
        </div>
      </div>
    );
  }

  if (products.length === 0) return null;

  return (
    <div className="space-y-4 group/row">
      <div className="flex items-center justify-between px-4 md:px-10">
        <div className="flex items-center gap-2">
          {Icon && <Icon className="h-5 w-5 text-primary" />}
          <h2 className="font-display text-xl font-bold">{title}</h2>
        </div>
        <div className="flex items-center gap-2">
          {/* Navigation Buttons */}
          <div className="hidden md:flex items-center gap-1 opacity-0 group-hover/row:opacity-100 transition-opacity">
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => scroll("left")}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => scroll("right")}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          {showViewAll && (
            <Button variant="ghost" size="sm" className="gap-1 text-muted-foreground hover:text-foreground">
              Ver todos
              <ChevronRight className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      <div className="relative">
        <div
          ref={scrollRef}
          className="flex gap-4 overflow-x-auto pb-4 pl-4 pr-4 md:pl-10 md:pr-10 scrollbar-hide snap-x snap-mandatory"
        >
          {products.map((product, index) => (
            <ProductCard key={product.id} product={product} index={index} />
          ))}
        </div>

        {/* Fade edges */}
        <div className="absolute left-0 top-0 bottom-4 w-4 md:w-8 bg-gradient-to-r from-background to-transparent pointer-events-none" />
        <div className="absolute right-0 top-0 bottom-4 w-4 md:w-8 bg-gradient-to-l from-background to-transparent pointer-events-none" />
      </div>
    </div>
  );
}

export default function StudentHome() {
  const { user } = useAuth();
  return <GenericHome />;
}

function GenericHome() {
  const { data: homeData, isLoading, error } = useStudentHome();
  const { data: projectConfig } = useStudentProjectConfig();

  // Transform API data to card format
  const transformProduct = (p: any, isPurchased: boolean, showInShowcase: boolean = false): ProductCardData => ({
    id: p.id,
    title: p.name || p.title,
    thumbnail: p.thumbnail || "/placeholder-thumbnail.svg",
    category: p.category || "Geral",
    progress: p.progress,
    duration: p.duration || "—",
    lessons: p.lessonsCount || p.lessons || 0,
    isPurchased,
    isFree: p.isFree === true,
    showInShowcase,
    price: p.isFree ? "Grátis" : (p.price ? `R$ ${(p.price / 100).toFixed(2).replace('.', ',')}` : undefined),
    billingType: p.billingType,
    checkoutUrl: p.checkoutUrl,
    type: p.type,
    internalRoute: p.internalRoute,
    expired: p.expired,
    renewalOfferId: p.renewalOfferId,
  });

  const continueWatching = (homeData?.continueWatching || []).map((p: any) =>
    transformProduct(p, true),
  );

  const myProducts = (homeData?.myProducts || []).map((p: any) =>
    transformProduct(p, true),
  );

  const showcaseProducts = (homeData?.showcase || []).map((p: any) =>
    transformProduct(p, false, true),
  );

  const banner = (projectConfig?.theme as any)?.banner;
  const bannerType = banner?.type || "image";
  const [currentCarouselIndex, setCurrentCarouselIndex] = useState(0);

  useEffect(() => {
    if (bannerType === "carousel" && banner?.autoplay && banner?.images?.length > 0) {
      const interval = setInterval(() => {
        setCurrentCarouselIndex((prev) =>
          prev === banner.images.length - 1 ? 0 : prev + 1,
        );
      }, (banner.interval || 5) * 1000);
      return () => clearInterval(interval);
    }
  }, [bannerType, banner]);

  const heroProduct = continueWatching[0] || myProducts[0];

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <AlertCircle className="h-16 w-16 text-destructive opacity-50" />
        <p className="text-muted-foreground">Erro ao carregar dados. Tente novamente.</p>
        <Button variant="outline" onClick={() => window.location.reload()}>
          Recarregar
        </Button>
      </div>
    );
  }

  const renderBanner = () => {
    const defaultImage = heroProduct?.thumbnail || "/placeholder-thumbnail.svg";

    if (bannerType === 'video' && banner?.videoUrl) {
      let videoEmbedUrl = banner.videoUrl;

      const isYouTube =
        banner.videoUrl.includes('youtube.com') ||
        banner.videoUrl.includes('youtu.be');
      const isVimeo = banner.videoUrl.includes('vimeo.com');

      const autoplay = banner.autoplay ? '1' : '0';
      const loop =
        typeof banner.loop === 'boolean' ? (banner.loop ? '1' : '0') : '1';

      if (banner.videoUrl.includes('youtube.com') || banner.videoUrl.includes('youtu.be')) {
        const match = banner.videoUrl.match(
          /(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
        );
        const videoId = match?.[1];

        if (videoId) {
          const origin =
            typeof window !== 'undefined' && window.location?.origin
              ? window.location.origin
              : '';

          const params = new URLSearchParams({
            autoplay,
            mute: '1',
            controls: '0',
            rel: '0',
            modestbranding: '1',
            iv_load_policy: '3',
            playsinline: '1',
            fs: '0',
            enablejsapi: '1',
            origin,
          });

          if (loop === '1') {
            params.set('loop', '1');
            params.set('playlist', videoId);
          }

          videoEmbedUrl = `https://www.youtube.com/embed/${videoId}?${params.toString()}`;
        }
      } else if (isVimeo) {
        const videoId = banner.videoUrl.match(/vimeo\.com\/(\d+)/)?.[1];
        const vimeoLoop = loop === '1' ? '1' : '0';
        videoEmbedUrl = `https://player.vimeo.com/video/${videoId}?autoplay=${autoplay}&muted=1&loop=${vimeoLoop}&background=1`;
      }

      return (
        <div
          className="relative w-full h-full"
          onContextMenu={(e) => e.preventDefault()}
        >
          <iframe
            src={videoEmbedUrl}
            className="w-full h-full object-cover"
            allow={
              isYouTube
                ? "autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                : "autoplay; fullscreen"
            }
            sandbox={
              isYouTube
                ? "allow-scripts allow-same-origin allow-presentation"
                : undefined
            }
            referrerPolicy={isYouTube ? "strict-origin" : undefined}
            allowFullScreen={!isYouTube}
            title="Vídeo do banner"
          />
          {isYouTube && (
            <>
              <div
                className="absolute top-0 left-0 right-0 h-[15%] z-10"
                style={{ pointerEvents: "all", cursor: "default" }}
                onContextMenu={(e) => e.preventDefault()}
              />
              <div
                className="absolute bottom-0 right-0 w-[40%] h-[30%] z-10"
                style={{ pointerEvents: "all", cursor: "default" }}
                onContextMenu={(e) => e.preventDefault()}
              />
            </>
          )}
        </div>
      );
    }

    if (bannerType === 'carousel' && banner?.images?.length > 0) {
      return (
        <div className="relative w-full h-full">
          <img
            src={banner.images[currentCarouselIndex]}
            alt={`Banner ${currentCarouselIndex + 1}`}
            className="w-full h-full object-cover transition-opacity duration-500"
          />
          {banner.images.length > 1 && (
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1">
              {banner.images.map((_: any, idx: number) => (
                <button
                  key={idx}
                  onClick={() => setCurrentCarouselIndex(idx)}
                  className="flex items-center justify-center p-2 min-h-[44px] min-w-[44px] touch-manipulation"
                  aria-label={`Slide ${idx + 1}`}
                >
                  <span
                    className={cn(
                      "block h-2 rounded-full transition-all duration-300",
                      idx === currentCarouselIndex
                        ? "w-8 bg-white"
                        : "w-2 bg-white/50 hover:bg-white/75"
                    )}
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      );
    }

    // Default: single image
    return (
      <img
        src={banner?.singleImage || defaultImage}
        alt="Banner"
        className="w-full h-full object-cover"
      />
    );
  };

  return (
    <div className="min-h-screen pb-8">
      {/* Hero Banner */}
      <div className="relative h-[300px] md:h-[400px] mb-8">
        {renderBanner()}
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/60 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-r from-background/80 via-transparent to-transparent" />

        <div className="absolute bottom-0 left-0 right-0 p-4 md:p-8">
          <Badge className="mb-3 bg-primary/20 text-primary border-primary/30">
            {isLoading ? "Carregando..." : "Continue assistindo"}
          </Badge>
          <h1 className="font-display text-2xl md:text-4xl font-bold mb-2 max-w-2xl">
            {heroProduct?.title || "Bem-vindo à sua área de membros"}
          </h1>
          <p className="text-muted-foreground mb-4 max-w-xl hidden md:block">
            {heroProduct
              ? "Continue de onde parou e avance nos seus estudos."
              : "Explore seus produtos e comece sua jornada de aprendizado."}
          </p>
          {heroProduct && (
            <>
              <div className="flex items-center gap-4 mb-4">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Clock className="h-4 w-4" />
                  <span>{heroProduct.duration}</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <span>{heroProduct.lessons} conteúdos</span>
                </div>
              </div>
              <div className="flex items-center gap-4 flex-wrap">
                <Link to={`/student/product/${heroProduct.id}`}>
                  <Button className="gap-2 bg-primary hover:bg-primary/90 active:scale-95 transition-transform touch-manipulation">
                    <Play className="h-4 w-4" fill="currentColor" />
                    Continuar
                  </Button>
                </Link>
                {heroProduct.progress !== undefined && (
                  <Button variant="outline" className="gap-2">
                    <TrendingUp className="h-4 w-4" />
                    {heroProduct.progress}% concluído
                  </Button>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Content Rows */}
      <div className="space-y-10">
        <ProductRow
          title={(projectConfig?.settings as any)?.vitrineSectionTitles?.continueWatching || "Continue de onde parou"}
          products={continueWatching.filter((p: ProductCardData) => p.progress && p.progress > 0 && p.progress < 100)}
          icon={Play}
          isLoading={isLoading}
        />

        <ProductRow
          title={(projectConfig?.settings as any)?.vitrineSectionTitles?.myProducts || "Meus Produtos"}
          products={myProducts}
          icon={Award}
          isLoading={isLoading}
          emptyMessage="Você ainda não possui produtos. Explore a vitrine abaixo!"
        />

        <ProductRow
          title={(projectConfig?.settings as any)?.vitrineSectionTitles?.showcase || "Vitrine - Disponíveis para você"}
          products={showcaseProducts}
          icon={ShoppingCart}
          showViewAll={false}
          isLoading={isLoading}
        />
      </div>
    </div>
  );
}
