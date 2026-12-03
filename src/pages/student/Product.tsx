import { useState, useRef, useEffect } from "react";
import { useParams, Link, useNavigate, useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useStudentProduct } from "@/hooks/useStudent";
import trackingApi from "@/lib/api/tracking";
import {
  Play,
  Clock,
  ChevronLeft,
  ChevronRight,
  Check,
  Lock,
  FileText,
  Headphones,
  Download,
  Star,
  Calendar,
  Home,
  Loader2,
  Zap,
} from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { cn } from "@/lib/utils";

interface Lesson {
  id: string;
  title: string;
  duration: string;
  type: "video" | "text" | "pdf" | "audio";
  isCompleted: boolean;
  isLocked: boolean;
  lockReason?: string;
  thumbnail?: string;
}

interface Submodule {
  id: string;
  title: string;
  thumbnail: string;
  lessons: Lesson[];
  isLocked: boolean;
  lockReason?: string;
}

interface Module {
  id: string;
  title: string;
  thumbnail: string;
  submodules: Submodule[];
  lessons: Lesson[];
  isLocked: boolean;
  lockReason?: string;
}

// Texto do cadeado para módulos com liberação programada (drip)
const fmtRelease = (iso?: string | null) =>
  iso ? `Disponível em ${new Date(iso).toLocaleDateString('pt-BR')}` : 'Conteúdo bloqueado';

// Removed mocked data - now fetching real data from API

function LessonIcon({ type }: { type: string }) {
  switch (type) {
    case "video":
      return <Play className="h-4 w-4" />;
    case "text":
      return <FileText className="h-4 w-4" />;
    case "pdf":
      return <Download className="h-4 w-4" />;
    case "audio":
      return <Headphones className="h-4 w-4" />;
    default:
      return <Play className="h-4 w-4" />;
  }
}

// Carousel Component with proper padding
function Carousel({ 
  children, 
  className 
}: { 
  children: React.ReactNode;
  className?: string;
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

  return (
    <div className={cn("relative group", className)}>
      {/* Navigation Buttons */}
      <Button
        variant="ghost"
        size="icon"
        className="absolute left-2 top-1/2 -translate-y-1/2 z-10 bg-background/80 backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity hidden md:flex"
        onClick={() => scroll("left")}
      >
        <ChevronLeft className="h-5 w-5" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="absolute right-2 top-1/2 -translate-y-1/2 z-10 bg-background/80 backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity hidden md:flex"
        onClick={() => scroll("right")}
      >
        <ChevronRight className="h-5 w-5" />
      </Button>

      {/* Scrollable Container */}
      <div
        ref={scrollRef}
        className="flex gap-4 overflow-x-auto pb-4 pl-4 pr-4 md:pl-10 md:pr-10 scrollbar-hide snap-x snap-mandatory"
      >
        {children}
      </div>
    </div>
  );
}

// Module Card - Format 4:5
function ModuleCard({ 
  module, 
  index, 
  onClick 
}: { 
  module: Module; 
  index: number;
  onClick: () => void;
}) {
  const getModuleProgress = () => {
    const allLessons = [...module.lessons, ...module.submodules.flatMap(s => s.lessons)];
    const completed = allLessons.filter(l => l.isCompleted).length;
    return allLessons.length > 0 ? Math.round((completed / allLessons.length) * 100) : 0;
  };

  const totalLessons = module.lessons.length + module.submodules.reduce((acc, s) => acc + s.lessons.length, 0);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: index * 0.05 }}
      className="cursor-pointer flex-shrink-0 w-[280px] md:w-[360px] select-none touch-manipulation active:scale-[0.98] transition-transform duration-150"
      onClick={onClick}
    >
      <div className="relative aspect-[4/5] rounded-xl overflow-hidden border border-border bg-card group/card hover:border-primary/50 transition-all hover:shadow-lg hover:shadow-primary/10">
        <img
          src={module.thumbnail}
          alt={module.title}
          className="w-full h-full object-cover transition-transform duration-500 group-hover/card:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />

        {/* Lock Overlay */}
        {module.isLocked && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/70 backdrop-blur-sm">
            <Lock className="h-10 w-10 text-white mb-3" />
            <span className="text-white text-sm font-medium flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              {module.lockReason}
            </span>
          </div>
        )}

        {/* Progress Bar */}
        {!module.isLocked && getModuleProgress() > 0 && (
          <div className="absolute top-4 left-4 right-4">
            <Progress value={getModuleProgress()} className="h-1.5" />
          </div>
        )}

        {/* Content */}
        <div className="absolute bottom-0 left-0 right-0 p-5">
          <h4 className="font-semibold text-white text-lg line-clamp-2 mb-2">{module.title}</h4>
          <div className="flex items-center gap-3 text-sm text-white/70">
            <span>{totalLessons} conteúdos</span>
            {!module.isLocked && getModuleProgress() > 0 && (
              <>
                <span>•</span>
                <span className="text-primary font-medium">{getModuleProgress()}%</span>
              </>
            )}
          </div>
          {module.submodules.length > 0 && (
            <Badge className="mt-2 bg-white/20 text-white border-none text-xs">
              {module.submodules.length} sub-módulos
            </Badge>
          )}
        </div>
      </div>
    </motion.div>
  );
}

// Submodule Card - Same format as Module (4:5)
function SubmoduleCard({ 
  submodule, 
  index,
  onClick 
}: { 
  submodule: Submodule; 
  index: number;
  onClick: () => void;
}) {
  const getProgress = () => {
    const completed = submodule.lessons.filter(l => l.isCompleted).length;
    return submodule.lessons.length > 0 ? Math.round((completed / submodule.lessons.length) * 100) : 0;
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: index * 0.05 }}
      className="cursor-pointer flex-shrink-0 w-[280px] md:w-[360px] select-none touch-manipulation active:scale-[0.98] transition-transform duration-150"
      onClick={onClick}
    >
      <div className="relative aspect-[4/5] rounded-xl overflow-hidden border border-border bg-card group/card hover:border-primary/50 transition-all hover:shadow-lg hover:shadow-primary/10">
        <img
          src={submodule.thumbnail}
          alt={submodule.title}
          className="w-full h-full object-cover transition-transform duration-500 group-hover/card:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />

        {submodule.isLocked && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/70 backdrop-blur-sm">
            <Lock className="h-10 w-10 text-white mb-3" />
            {submodule.lockReason && (
              <span className="text-white text-sm font-medium">{submodule.lockReason}</span>
            )}
          </div>
        )}

        {!submodule.isLocked && getProgress() > 0 && (
          <div className="absolute top-4 left-4 right-4">
            <Progress value={getProgress()} className="h-1.5" />
          </div>
        )}

        <div className="absolute bottom-0 left-0 right-0 p-5">
          <h5 className="font-semibold text-white text-lg line-clamp-2 mb-2">{submodule.title}</h5>
          <div className="flex items-center gap-3 text-sm text-white/70">
            <span>{submodule.lessons.length} conteúdos</span>
            {!submodule.isLocked && getProgress() > 0 && (
              <>
                <span>•</span>
                <span className="text-primary font-medium">{getProgress()}%</span>
              </>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

type ViewState = 
  | { type: "modules" }
  | { type: "submodules"; module: Module }
  | { type: "lessons"; module: Module; submodule?: Submodule };

export default function StudentProduct() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [viewState, setViewState] = useState<ViewState>({ type: "modules" });

  // Fetch product data with modules and lessons
  const { data: productData, isLoading, error } = useStudentProduct(id || "");

  useEffect(() => {
    if (productData) {
      // Track ViewContent
      const trackData = {
        content_type: 'product',
        content_id: productData.id,
        content_name: productData.name,
      };

      if ((window as any).ttq) {
        (window as any).ttq.track('ViewContent', trackData);
      }
      if ((window as any).kwaiq) {
        (window as any).kwaiq.track('ViewContent', trackData);
      }
      
      // Also track internally if needed
      // trackingApi.trackPageView(productData.id);
    }
  }, [productData]);

  const handleModuleClick = (module: Module) => {
    if (module.isLocked) return;

    // Com submódulos → mostra a lista de submódulos.
    // Sem submódulos → mostra a LISTA de conteúdos (o aluno escolhe qual abrir).
    if (module.submodules.length > 0) {
      setViewState({ type: "submodules", module });
    } else {
      setViewState({ type: "lessons", module });
    }
  };

  const handleSubmoduleClick = (module: Module, submodule: Submodule) => {
    if (submodule.isLocked) return;
    // Mostra a lista de conteúdos do submódulo para o aluno escolher.
    setViewState({ type: "lessons", module, submodule });
  };

  const handleBackToModules = () => {
    setViewState({ type: "modules" });
  };

  const handleBackToSubmodules = (module: Module) => {
    setViewState({ type: "submodules", module });
  };

  // Restore submodule view from ?module= query param
  useEffect(() => {
    if (!productData) return;
    const moduleId = searchParams.get("module");
    if (!moduleId) return;
    const rawModules: any[] = (productData as any)?.modules || [];
    const mod = rawModules.find((m: any) => m.id === moduleId);
    if (!mod) return;
    const builtModule: Module = {
      id: mod.id,
      title: mod.title || mod.name || 'Módulo sem título',
      thumbnail: mod.coverImage || mod.thumbnail || '/placeholder-thumbnail.svg',
      isLocked: !!mod.locked,
      lockReason: mod.locked ? fmtRelease(mod.releaseAt) : undefined,
      submodules: (mod.submodules || []).map((sub: any) => ({
        id: sub.id,
        title: sub.title || sub.name || 'Sub-módulo sem título',
        thumbnail: sub.coverImage || sub.thumbnail || '/placeholder-thumbnail.svg',
        isLocked: !!mod.locked || !!sub.locked,
        lessons: (sub.lessons || []).map((l: any) => ({ id: l.id, title: l.title, duration: l.duration || '0:00', type: l.type || 'video', isCompleted: false, isLocked: !!mod.locked || !!sub.locked || !!l.locked, thumbnail: l.thumbnail || l.coverImage || '/placeholder-thumbnail.svg' })),
      })),
      lessons: (mod.lessons || []).map((l: any) => ({ id: l.id, title: l.title, duration: l.duration || '0:00', type: l.type || 'video', isCompleted: false, isLocked: !!mod.locked || !!l.locked, thumbnail: l.thumbnail || l.coverImage || '/placeholder-thumbnail.svg' })),
    };
    setViewState({ type: "submodules", module: builtModule });
  }, [productData, searchParams]);

  // Transform API modules to UI format
  const completedLessons: string[] = (productData as any)?.completedLessons || [];

  const modules: Module[] = (productData?.modules as any[] || []).map((mod: any) => ({
    id: mod.id,
    title: mod.title || mod.name || 'Módulo sem título',
    thumbnail: mod.coverImage || mod.thumbnail || '/placeholder-thumbnail.svg',
    isLocked: !!mod.locked,
    lockReason: mod.locked ? fmtRelease(mod.releaseAt) : undefined,
    submodules: (mod.submodules || []).map((sub: any) => ({
      id: sub.id,
      title: sub.title || sub.name || 'Sub-módulo sem título',
      thumbnail: sub.coverImage || sub.thumbnail || sub.coverImage || '/placeholder-thumbnail.svg',
      isLocked: !!mod.locked || !!sub.locked,
      lessons: (sub.lessons || []).map((lesson: any) => ({
        id: lesson.id,
        title: lesson.title,
        duration: lesson.duration || '0:00',
        type: lesson.type || 'video',
        isCompleted: completedLessons.includes(lesson.id),
        isLocked: !!mod.locked || !!sub.locked || !!lesson.locked,
        lockReason: (mod.locked || sub.locked || lesson.locked) ? fmtRelease(lesson.releaseAt) : undefined,
        thumbnail: lesson.thumbnail || lesson.coverImage || '/placeholder-thumbnail.svg',
      })),
    })),
    lessons: (mod.lessons || []).map((lesson: any) => ({
      id: lesson.id,
      title: lesson.title,
      duration: lesson.duration || '0:00',
      type: lesson.type || 'video',
      isCompleted: completedLessons.includes(lesson.id),
      isLocked: !!mod.locked || !!lesson.locked,
      lockReason: (mod.locked || lesson.locked) ? fmtRelease(lesson.releaseAt) : undefined,
      thumbnail: lesson.thumbnail || lesson.coverImage || '/placeholder-thumbnail.svg',
    })),
  }));

  const completedLessonsIds = ((productData as any)?.completedLessons as string[] | undefined) || [];
  // Conta TODAS as aulas: as do módulo + as dos sub-módulos.
  const allLessonsFlat = modules.flatMap((m) => [...m.lessons, ...m.submodules.flatMap((s) => s.lessons)]);
  const totalLessons = allLessonsFlat.length;

  // Soma a duração real das aulas (formato "mm:ss" ou "hh:mm:ss") → "Xh Ymin"
  const totalDurationLabel = (() => {
    let totalSeconds = 0;
    {
      for (const l of allLessonsFlat) {
        const parts = String(l.duration || '').split(':').map(Number);
        if (parts.some(isNaN) || parts.length < 2) continue;
        if (parts.length === 3) totalSeconds += parts[0] * 3600 + parts[1] * 60 + parts[2];
        else totalSeconds += parts[0] * 60 + parts[1];
      }
    }
    if (totalSeconds <= 0) return null;
    const h = Math.floor(totalSeconds / 3600);
    const min = Math.round((totalSeconds % 3600) / 60);
    return h > 0 ? `${h}h ${min}min` : `${min}min`;
  })();

  const courseData = {
    id: productData?.id || '',
    title: productData?.name || 'Carregando...',
    description: productData?.description || '',
    thumbnail: productData?.banner || productData?.thumbnail || '/placeholder-thumbnail.svg',
    duration: totalDurationLabel,
    totalLessons,
    completedLessons: completedLessonsIds.length,
    progress: totalLessons > 0 ? Math.round((completedLessonsIds.length / totalLessons) * 100) : ((productData as any)?.progress || 0),
  };

  // Créditos de uso (se o produto cobra) e pacotes disponíveis na área de membros
  const credits = (productData as any)?.credits as { balance: number; totalGranted: number; totalUsed: number } | null | undefined;
  const memberOffers = ((productData as any)?.memberOffers || []) as Array<{
    id: string; name: string; description?: string; price: number | null; billingType: string; creditsGranted: number;
  }>;
  const creditsUsagePct = credits && credits.totalGranted > 0
    ? Math.min(100, Math.round((credits.totalUsed / credits.totalGranted) * 100))
    : 0;

  // Loading state
  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">Carregando produto...</p>
      </div>
    );
  }

  // Acesso expirado (plano/assinatura pré-pago) → tela amigável com renovação.
  const expiredData =
    (error as any)?.response?.status === 403 &&
    (error as any)?.response?.data?.error === "subscription_expired"
      ? (error as any).response.data
      : null;
  if (expiredData) {
    const renewOfferId = expiredData.renewalOfferId;
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-5 p-6 text-center">
        <div className="h-16 w-16 rounded-full bg-amber-100 flex items-center justify-center">
          <Lock className="h-8 w-8 text-amber-600" />
        </div>
        <div className="space-y-2 max-w-md">
          <h1 className="text-2xl font-bold">Seu acesso expirou</h1>
          <p className="text-muted-foreground">
            O período do seu acesso a este produto chegou ao fim. Renove para continuar de onde parou.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          {renewOfferId ? (
            <Button size="lg" className="gap-2" onClick={() => navigate(`/checkout/${renewOfferId}`)}>
              Renovar acesso
            </Button>
          ) : null}
          <Button size="lg" variant="outline" onClick={() => navigate("/student")}>
            Voltar ao início
          </Button>
        </div>
      </div>
    );
  }

  // Error state
  if (error || !productData) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4">
        <p className="text-sm text-destructive">Erro ao carregar produto</p>
        <Button onClick={() => navigate('/student')}>Voltar ao início</Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-24 lg:pb-8">
      {/* Hero Section */}
      <div className="relative h-[200px] md:h-[300px]">
        <img
          src={courseData.thumbnail}
          alt={courseData.title}
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/70 to-transparent" />
        
        <div className="absolute bottom-0 left-0 right-0 p-4 md:p-8">
          <Badge className="mb-3 bg-primary/20 text-primary border-primary/30">
            {courseData.progress}% concluído
          </Badge>
          <h1 className="font-display text-xl md:text-3xl font-bold mb-2">
            {courseData.title}
          </h1>
          <div className="flex items-center gap-4 mt-3 text-sm text-muted-foreground">
            <span>{courseData.totalLessons} {courseData.totalLessons === 1 ? 'conteúdo' : 'conteúdos'}</span>
            {courseData.duration && (
              <>
                <span>•</span>
                <span>{courseData.duration}</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Conteúdo abaixo do banner — container padrão da área do aluno */}
      <div className="mx-auto w-full max-w-screen-2xl">
      {/* Progress Bar */}
      <div className="px-4 md:px-10 py-4 border-b border-border bg-card/50">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm text-muted-foreground">
            {courseData.completedLessons} de {courseData.totalLessons} conteúdos concluídos
          </span>
          <span className="text-sm font-medium text-primary">
            {courseData.progress}%
          </span>
        </div>
        <Progress value={courseData.progress} className="h-2" />
      </div>

      {/* Créditos de uso + pacotes (só quando o produto usa créditos) */}
      {credits && (
        <div className="px-4 md:px-10 py-4 border-b border-border">
          <div className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-primary" />
                <span className="font-semibold">Seus créditos</span>
              </div>
              <span className="text-lg font-bold text-primary">{credits.balance}</span>
            </div>
            {credits.totalGranted > 0 && (
              <>
                <Progress value={creditsUsagePct} className="h-2" />
                <p className="text-xs text-muted-foreground mt-1">
                  {credits.totalUsed} de {credits.totalGranted} créditos usados
                </p>
              </>
            )}
            {credits.balance <= 0 && (
              <p className="text-xs text-destructive mt-2">
                Seus créditos acabaram. Adquira um pacote abaixo para continuar.
              </p>
            )}

            {memberOffers.length > 0 && (
              <div className="mt-4 space-y-2">
                <p className="text-sm font-medium">Adquira mais</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {memberOffers.map((o) => (
                    <button
                      key={o.id}
                      onClick={() => navigate(`/checkout/${o.id}`)}
                      className="text-left p-3 rounded-lg border border-border hover:border-primary/50 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-sm">{o.name}</span>
                        {o.price != null && (
                          <span className="text-sm font-bold text-success whitespace-nowrap">
                            {Number(o.price) === 0 ? "Grátis" : `R$ ${o.price}`}
                          </span>
                        )}
                      </div>
                      {o.creditsGranted > 0 && (
                        <p className="text-xs text-muted-foreground mt-0.5">+{o.creditsGranted} créditos</p>
                      )}
                      {o.description && (
                        <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{o.description}</p>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Breadcrumb Navigation */}
      <div className="px-4 md:px-10 py-4">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link to="/student" className="flex items-center gap-1">
                  <Home className="h-4 w-4" />
                  <span className="hidden sm:inline">Início</span>
                </Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            
            {viewState.type === "modules" ? (
              <BreadcrumbItem>
                <BreadcrumbPage>{courseData.title}</BreadcrumbPage>
              </BreadcrumbItem>
            ) : viewState.type === "submodules" ? (
              <>
                <BreadcrumbItem>
                  <BreadcrumbLink className="cursor-pointer" onClick={handleBackToModules}>
                    {courseData.title}
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbPage>{viewState.module.title}</BreadcrumbPage>
                </BreadcrumbItem>
              </>
            ) : (
              <>
                <BreadcrumbItem>
                  <BreadcrumbLink className="cursor-pointer" onClick={handleBackToModules}>
                    {courseData.title}
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
                {viewState.submodule ? (
                  <>
                    <BreadcrumbItem>
                      <BreadcrumbLink className="cursor-pointer" onClick={() => handleBackToSubmodules(viewState.module)}>
                        {viewState.module.title}
                      </BreadcrumbLink>
                    </BreadcrumbItem>
                    <BreadcrumbSeparator />
                    <BreadcrumbItem>
                      <BreadcrumbPage>{viewState.submodule.title}</BreadcrumbPage>
                    </BreadcrumbItem>
                  </>
                ) : (
                  <BreadcrumbItem>
                    <BreadcrumbPage>{viewState.module.title}</BreadcrumbPage>
                  </BreadcrumbItem>
                )}
              </>
            )}
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* Content */}
      <div className="py-4">
        <AnimatePresence mode="wait">
          {viewState.type === "modules" && (
            <motion.div
              key="modules"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              transition={{ duration: 0.2 }}
            >
              <div className="px-4 md:px-10">
                <div className="flex flex-wrap gap-4 md:gap-6">
                  {modules.map((module, index) => (
                    <ModuleCard 
                      key={module.id} 
                      module={module} 
                      index={index}
                      onClick={() => handleModuleClick(module)}
                    />
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {viewState.type === "submodules" && (
            <motion.div
              key="submodules"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2 }}
            >
              <div className="px-4 md:px-10">
                <div className="flex flex-wrap gap-4 md:gap-6">
                  {viewState.module.submodules.map((submodule, index) => (
                    <SubmoduleCard
                      key={submodule.id}
                      submodule={submodule}
                      index={index}
                      onClick={() => handleSubmoduleClick(viewState.module, submodule)}
                    />
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {viewState.type === "lessons" && (
            <motion.div
              key="lessons"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2 }}
            >
              <div className="px-4 md:px-10">
                {(() => {
                  const lessonsToShow = viewState.submodule?.lessons ?? viewState.module.lessons;
                  if (lessonsToShow.length === 0) {
                    return (
                      <p className="text-sm text-muted-foreground py-8">
                        Nenhum conteúdo disponível aqui ainda.
                      </p>
                    );
                  }
                  return (
                    <div className="max-w-3xl space-y-2">
                      {lessonsToShow.map((lesson, index) => (
                        <Link
                          key={lesson.id}
                          to={lesson.isLocked ? "#" : `/student/lesson/${lesson.id}`}
                          className={cn(
                            "flex items-center gap-4 rounded-xl border border-border bg-card p-4 transition-all touch-manipulation",
                            lesson.isLocked
                              ? "opacity-60 pointer-events-none"
                              : "hover:border-primary/50 hover:shadow-sm active:scale-[0.99]",
                          )}
                        >
                          <div
                            className={cn(
                              "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold",
                              lesson.isCompleted ? "bg-success text-success-foreground" : "bg-muted text-muted-foreground",
                            )}
                          >
                            {lesson.isLocked ? (
                              <Lock className="h-4 w-4" />
                            ) : lesson.isCompleted ? (
                              <Check className="h-4 w-4" />
                            ) : (
                              index + 1
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="font-medium leading-snug line-clamp-2">{lesson.title}</p>
                            <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                              <span className="inline-flex items-center gap-1">
                                <LessonIcon type={lesson.type} />
                              </span>
                              {lesson.duration && lesson.duration !== "0:00" && (
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="h-3 w-3" /> {lesson.duration}
                                </span>
                              )}
                              {lesson.isLocked && lesson.lockReason && (
                                <span className="inline-flex items-center gap-1">
                                  <Calendar className="h-3 w-3" /> {lesson.lockReason}
                                </span>
                              )}
                            </div>
                          </div>
                          {!lesson.isLocked && <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />}
                        </Link>
                      ))}
                    </div>
                  );
                })()}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      </div>
    </div>
  );
}
