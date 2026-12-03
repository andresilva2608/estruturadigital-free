import { motion, AnimatePresence } from "framer-motion";
import { Link } from "react-router-dom";
import { Heart, Trash2, BookOpen, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useStudentFavorites, useRemoveFavorite, useStudentLesson } from "@/hooks/useStudent";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

interface FavoriteLesson {
  id: string;
  lessonId?: string;
  productId?: string;
  type: 'product' | 'lesson';
  title?: string;
  thumbnail?: string;
  courseName?: string;
  moduleName?: string;
  duration?: string;
  createdAt?: Date;
}

function FavoriteCard({ favorite, onRemove, isRemoving }: { 
  favorite: FavoriteLesson; 
  onRemove: () => void;
  isRemoving: boolean;
}) {
  const lessonId = favorite.lessonId || favorite.id;
  const { data: lesson } = useStudentLesson(lessonId);
  const title = favorite.title || lesson?.title || `Conteúdo ${lessonId}`;
  const thumbnail = favorite.thumbnail || "/placeholder-thumbnail.svg";
  const courseName = favorite.courseName || "Curso";
  const moduleName = favorite.moduleName || "Módulo";
  const duration = favorite.duration || "00:00";

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="group"
    >
      <div className="flex gap-4 p-4 rounded-xl bg-card border border-border hover:border-primary/30 transition-colors">
        {/* Thumbnail */}
        <Link to={`/student/lesson/${lessonId}`} className="relative flex-shrink-0 touch-manipulation">
          <div className="relative w-28 sm:w-40 aspect-video rounded-lg overflow-hidden">
            <img
              src={thumbnail}
              alt={title}
              className="w-full h-full object-cover transition-transform group-hover:scale-105"
            />
            <Badge
              variant="secondary" 
              className="absolute bottom-2 right-2 bg-black/70 text-white text-xs"
            >
              {duration}
            </Badge>
          </div>
        </Link>

        {/* Content */}
        <div className="flex-1 min-w-0 flex flex-col justify-between">
          <div>
            <Link to={`/student/lesson/${lessonId}`}>
              <h3 className="font-semibold hover:text-primary transition-colors line-clamp-1">
                {title}
              </h3>
            </Link>
            <p className="text-sm text-muted-foreground line-clamp-1 mt-1">
              {courseName} • {moduleName}
            </p>
          </div>

          <div className="flex items-center justify-between mt-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Heart className="h-3 w-3 fill-red-500 text-red-500" />
              <span>
                {favorite.createdAt 
                  ? `Adicionado em ${new Date(favorite.createdAt).toLocaleDateString("pt-BR")}`
                  : "Favorito"
                }
              </span>
            </div>
            
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-muted-foreground hover:text-destructive h-11 w-11 touch-manipulation"
                  disabled={isRemoving}
                >
                  {isRemoving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Trash2 className="h-4 w-4" />
                  )}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Remover dos favoritos?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Você pode adicionar este conteúdo novamente aos favoritos quando quiser.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction onClick={onRemove}>Remover</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function FavoritesSkeleton() {
  return (
    <div className="space-y-4">
      {[1, 2, 3].map((i) => (
        <div key={i} className="flex gap-4 p-4 rounded-xl bg-card border border-border">
          <Skeleton className="w-40 aspect-video rounded-lg" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <div className="flex justify-between mt-4">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-8 w-8" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function StudentFavorites() {
  const { data, isLoading } = useStudentFavorites();
  const removeFavorite = useRemoveFavorite();

  const favorites = data?.data || [];

  const handleRemove = (id: string) => {
    removeFavorite.mutate(id);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen p-4 md:p-8">
        <div className="mx-auto w-full max-w-screen-2xl">
          <div className="mb-8">
            <div className="flex items-center gap-3 mb-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-500/20">
                <Heart className="h-5 w-5 text-red-500" />
              </div>
              <h1 className="font-display text-2xl font-bold">Meus Favoritos</h1>
            </div>
            <Skeleton className="h-5 w-24" />
          </div>
          <FavoritesSkeleton />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-4 md:p-8">
      <div className="mx-auto w-full max-w-screen-2xl">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-500/20">
              <Heart className="h-5 w-5 text-red-500" />
            </div>
            <h1 className="font-display text-2xl font-bold">Meus Favoritos</h1>
          </div>
          <p className="text-muted-foreground">
            {favorites.length} conteúdo{favorites.length !== 1 ? "s" : ""} salvo{favorites.length !== 1 ? "s" : ""}
          </p>
        </div>

        {/* Favorites List */}
        {favorites.length > 0 ? (
          <AnimatePresence mode="popLayout">
            <div className="space-y-4">
              {favorites.map((favorite: FavoriteLesson) => (
                <FavoriteCard
                  key={favorite.id}
                  favorite={favorite}
                  onRemove={() => handleRemove(favorite.id)}
                  isRemoving={removeFavorite.isPending}
                />
              ))}
            </div>
          </AnimatePresence>
        ) : (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center py-20"
          >
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-muted mx-auto mb-6">
              <Heart className="h-10 w-10 text-muted-foreground" />
            </div>
            <h2 className="font-display text-xl font-bold mb-2">
              Nenhum conteúdo favoritado
            </h2>
            <p className="text-muted-foreground mb-6 max-w-md mx-auto">
              Favorite seus conteúdos preferidos para acessá-los rapidamente aqui.
            </p>
            <Link to="/student">
              <Button className="gap-2">
                <BookOpen className="h-4 w-4" />
                Explorar Cursos
              </Button>
            </Link>
          </motion.div>
        )}
      </div>
    </div>
  );
}
