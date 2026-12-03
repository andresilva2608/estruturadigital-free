import { motion } from "framer-motion";
import {
  TrendingUp,
  Clock,
  CheckCircle,
  Target,
  Flame,
  Award,
  Play,
  BarChart3,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { useStudentProgress } from "@/hooks/useStudent";
import type { ProductProgress } from "@/lib/types";

interface ProgressData {
  overall: number;
  products: ProductProgress[];
  weeklyStudyTime?: { day: string; hours: number }[];
  streak?: number;
  achievements?: { id: string; name: string; icon: string; unlocked: boolean }[];
}

const defaultWeeklyData = [
  { day: "Seg", hours: 0 },
  { day: "Ter", hours: 0 },
  { day: "Qua", hours: 0 },
  { day: "Qui", hours: 0 },
  { day: "Sex", hours: 0 },
  { day: "Sáb", hours: 0 },
  { day: "Dom", hours: 0 },
];

const defaultAchievements: { id: string; name: string; icon: string; unlocked: boolean }[] = [];

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  play: Play,
  flame: Flame,
  award: Award,
  target: Target,
};

function ProgressSkeleton() {
  return (
    <div className="mx-auto w-full max-w-screen-2xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <TrendingUp className="h-8 w-8 text-primary" />
          <h1 className="font-display text-2xl md:text-3xl font-bold">Meu Progresso</h1>
        </div>
        <Skeleton className="h-5 w-64" />
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mb-8">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-24" />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Skeleton className="h-80 lg:col-span-2" />
        <Skeleton className="h-80" />
      </div>
    </div>
  );
}

export default function StudentProgress() {
  const { data, isLoading } = useStudentProgress();

  if (isLoading) {
    return <ProgressSkeleton />;
  }

  const progressData: ProgressData = data || { overall: 0, products: [] };
  const weeklyData = progressData.weeklyStudyTime || defaultWeeklyData;
  const achievements = progressData.achievements || defaultAchievements;
  const streak = progressData.streak || 0;
  const products = progressData.products || [];

  const totalHours = weeklyData.reduce((acc, d) => acc + d.hours, 0);
  const totalCompleted = products.reduce((acc, p: any) => {
    if (Array.isArray(p.completedLessons)) {
      return acc + p.completedLessons.length;
    }
    if (typeof p.completedLessons === "number") {
      return acc + p.completedLessons;
    }
    return acc;
  }, 0);
  const totalLessons = products.reduce((acc, p: any) => acc + (p.totalLessons || 0), 0);
  const overallProgress =
    typeof progressData.overallPercent === "number"
      ? progressData.overallPercent
      : totalLessons > 0
        ? Math.round((totalCompleted / totalLessons) * 100)
        : 0;

  return (
    <div className="mx-auto w-full max-w-screen-2xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8"
      >
        <div className="flex items-center gap-3 mb-2">
          <TrendingUp className="h-8 w-8 text-primary" />
          <h1 className="font-display text-2xl md:text-3xl font-bold">Meu Progresso</h1>
        </div>
        <p className="text-muted-foreground">
          Acompanhe sua evolução e mantenha a consistência
        </p>
      </motion.div>

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mb-8">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.1 }}
        >
          <Card className="border-border bg-card">
            <CardContent className="flex items-center gap-4 p-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/20">
                <Clock className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold font-display">{totalHours.toFixed(1)}h</p>
                <p className="text-sm text-muted-foreground">Esta semana</p>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.15 }}
        >
          <Card className="border-border bg-card">
            <CardContent className="flex items-center gap-4 p-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-warning/20">
                <Flame className="h-6 w-6 text-warning" />
              </div>
              <div>
                <p className="text-2xl font-bold font-display">{streak}</p>
                <p className="text-sm text-muted-foreground">Dias seguidos</p>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.2 }}
        >
          <Card className="border-border bg-card">
            <CardContent className="flex items-center gap-4 p-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-success/20">
                <CheckCircle className="h-6 w-6 text-success" />
              </div>
              <div>
                <p className="text-2xl font-bold font-display">{totalCompleted}</p>
                <p className="text-sm text-muted-foreground">Conteúdos concluídos</p>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.25 }}
        >
          <Card className="border-border bg-card">
            <CardContent className="flex items-center gap-4 p-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-secondary/20">
                <Target className="h-6 w-6 text-secondary-foreground" />
              </div>
              <div>
                <p className="text-2xl font-bold font-display">{overallProgress}%</p>
                <p className="text-sm text-muted-foreground">Progresso geral</p>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Weekly Chart */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="lg:col-span-2"
        >
          <Card className="border-border bg-card">
            <CardHeader>
              <CardTitle className="font-display flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-primary" />
                Tempo de Estudo Semanal
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[250px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={weeklyData}>
                    <defs>
                      <linearGradient id="colorHours" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="day" className="text-xs" />
                    <YAxis className="text-xs" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "8px",
                      }}
                      formatter={(value: number) => [`${value}h`, "Tempo"]}
                    />
                    <Area
                      type="monotone"
                      dataKey="hours"
                      stroke="hsl(var(--primary))"
                      strokeWidth={2}
                      fill="url(#colorHours)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Achievements */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
        >
          <Card className="border-border bg-card">
            <CardHeader>
              <CardTitle className="font-display flex items-center gap-2">
                <Award className="h-5 w-5 text-warning" />
                Conquistas
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-3">
                {achievements.map((achievement) => {
                  const Icon = iconMap[achievement.icon] || Award;
                  return (
                    <div
                      key={achievement.id}
                      className={`flex flex-col items-center p-3 rounded-lg border transition-colors ${
                        achievement.unlocked
                          ? "border-warning/50 bg-warning/10"
                          : "border-border bg-muted/30 opacity-50"
                      }`}
                    >
                      <Icon
                        className={`h-8 w-8 mb-2 ${
                          achievement.unlocked ? "text-warning" : "text-muted-foreground"
                        }`}
                      />
                      <span className="text-xs text-center font-medium">{achievement.name}</span>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Progress by Product */}
      {products.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="mt-6"
        >
          <Card className="border-border bg-card">
            <CardHeader>
              <CardTitle className="font-display">Progresso por Produto</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {products.map((product, index) => {
                  const productAny = product as any;
                  const completedValue = productAny.completedLessons;
                  const completedCount = Array.isArray(completedValue)
                    ? completedValue.length
                    : typeof completedValue === "number"
                      ? completedValue
                      : 0;
                  const totalLessonsCount = productAny.totalLessons || 0;

                  return (
                    <motion.div
                      key={product.productId}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.45 + index * 0.05 }}
                      className="space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">
                            {productAny.productName || product.productId}
                          </span>
                          {product.progress === 100 && (
                            <Badge className="bg-success/20 text-success border-success/30 text-xs">
                              Concluído
                            </Badge>
                          )}
                        </div>
                        <span className="text-sm text-muted-foreground">
                          {completedCount}/{totalLessonsCount} conteúdos
                        </span>
                      </div>
                      <Progress value={product.progress} className="h-2" />
                    </motion.div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}
    </div>
  );
}
