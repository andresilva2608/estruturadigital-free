import { motion } from "framer-motion";
import { Users, Clock, Star, Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import { Progress } from "@/components/ui/progress";

interface ProductCardProps {
  title: string;
  thumbnail: string;
  students?: number;
  duration?: string;
  rating?: number;
  progress?: number;
  isLocked?: boolean;
  price?: string;
  delay?: number;
}

export function ProductCard({
  title,
  thumbnail,
  students,
  duration,
  rating,
  progress,
  isLocked,
  price,
  delay = 0,
}: ProductCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.4, delay }}
      whileHover={{ scale: 1.03, y: -4 }}
      className={cn(
        "group relative overflow-hidden rounded-xl border border-border bg-card transition-all duration-300",
        "hover:border-primary/50 hover:shadow-xl hover:shadow-primary/5",
        isLocked && "opacity-80"
      )}
    >
      {/* Thumbnail */}
      <div className="relative aspect-video overflow-hidden">
        <img
          src={thumbnail}
          alt={title}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
        />
        
        {/* Overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-60 transition-opacity group-hover:opacity-80" />
        
        {/* Lock Overlay */}
        {isLocked && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 backdrop-blur-sm">
            <Lock className="h-8 w-8 text-white mb-2" />
            <span className="text-white font-medium">{price}</span>
          </div>
        )}

        {/* Rating */}
        {rating && (
          <div className="absolute right-3 top-3 flex items-center gap-1 rounded-full bg-black/50 px-2 py-1 backdrop-blur-sm">
            <Star className="h-3 w-3 fill-warning text-warning" />
            <span className="text-xs font-medium text-white">{rating}</span>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="p-4 space-y-3">
        <h3 className="font-semibold line-clamp-2 group-hover:text-primary transition-colors">
          {title}
        </h3>

        {/* Stats */}
        <div className="flex items-center gap-4 text-sm text-muted-foreground">
          {students !== undefined && (
            <div className="flex items-center gap-1">
              <Users className="h-4 w-4" />
              <span>{students} alunos</span>
            </div>
          )}
          {duration && (
            <div className="flex items-center gap-1">
              <Clock className="h-4 w-4" />
              <span>{duration}</span>
            </div>
          )}
        </div>

        {/* Progress */}
        {progress !== undefined && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Progresso</span>
              <span className="font-medium text-primary">{progress}%</span>
            </div>
            <Progress value={progress} className="h-1.5" />
          </div>
        )}
      </div>
    </motion.div>
  );
}
