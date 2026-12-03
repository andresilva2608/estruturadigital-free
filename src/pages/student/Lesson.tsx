import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Play,
  ChevronLeft,
  ChevronRight,
  Check,
  FileText,
  Download,
  Headphones,
  Star,
  Heart,
  MessageSquare,
  Send,
  Clock,
  ExternalLink,
  FileType,
  Presentation,
  Code,
  Brain,
  CheckCircle,
  Menu,
  X,
  Loader2,
  Printer,
} from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useStudentLesson, useStudentProduct, useCompleteLesson, useUncompleteLesson, useAddFavorite, useLessonRating, useRateLesson } from "@/hooks/useStudent";
import { useComments } from "@/hooks/useComments";
import { commentsApi } from "@/lib/api/comments";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";

function isYouTubeUrl(url: string): boolean {
  return /(?:youtube\.com|youtu\.be)/.test(url);
}

function buildYouTubeEmbedUrl(rawUrl: string): string {
  const match = rawUrl.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
  );

  if (!match) return rawUrl;

  const videoId = match[1];

  const origin =
    typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : "";

  const params = new URLSearchParams({
    rel: "0",
    modestbranding: "1",
    controls: "1",
    disablekb: "0",
    fs: "1",
    iv_load_policy: "3",
    cc_load_policy: "0",
    playsinline: "1",
    enablejsapi: "1",
    origin,
  });

  return `https://www.youtube.com/embed/${videoId}?${params.toString()}`;
}

function YouTubePlayer({ url, title, onEnded, onProgress }: { url: string; title: string; onEnded?: () => void; onProgress?: (percent: number) => void }) {
  const embedUrl = buildYouTubeEmbedUrl(url);

  useEffect(() => {
    if (!onEnded && !onProgress) return;
    const handleMessage = (e: MessageEvent) => {
      try {
        const data = typeof e.data === "string" ? JSON.parse(e.data) : e.data;
        // Progresso: o YouTube emite infoDelivery com currentTime/duration.
        if (data.event === "infoDelivery" && data.info && onProgress) {
          const { currentTime, duration } = data.info;
          if (typeof currentTime === "number" && typeof duration === "number" && duration > 0) {
            onProgress((currentTime / duration) * 100);
          }
        }
        if (
          (data.event === "onStateChange" && data.info === 0) ||
          (data.event === "infoDelivery" && data.info?.playerState === 0)
        ) {
          onEnded?.();
        }
      } catch (err) {
        void err;
      }
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [onEnded, onProgress]);

  return (
    <div
      className="relative w-full aspect-video rounded-lg overflow-hidden bg-black"
      onContextMenu={(e) => e.preventDefault()}
    >
      <iframe
        src={embedUrl}
        className="w-full h-full"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
        allowFullScreen
        sandbox="allow-scripts allow-same-origin allow-presentation"
        referrerPolicy="strict-origin"
        title={title}
      />
      {/* Block YouTube top branding overlay */}
      <div
        className="absolute top-0 left-0 right-0 h-[12%] z-10"
        style={{ pointerEvents: "all", cursor: "default" }}
        onContextMenu={(e) => e.preventDefault()}
      />
    </div>
  );
}

function VideoPlayer({ videoUrl, onEnded, onProgress }: { videoUrl: string; onEnded?: () => void; onProgress?: (percent: number) => void }) {
  if (isYouTubeUrl(videoUrl)) {
    return <YouTubePlayer url={videoUrl} title="Video da aula" onEnded={onEnded} onProgress={onProgress} />;
  }

  const isEmbed =
    videoUrl.includes("youtube.com") ||
    videoUrl.includes("vimeo.com") ||
    videoUrl.includes("youtu.be");

  if (isEmbed) {
    return (
      <div className="relative aspect-video bg-black rounded-lg overflow-hidden">
        <iframe
          src={videoUrl}
          className="w-full h-full"
          title="Video Player"
          allowFullScreen
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
        />
      </div>
    );
  }

  return (
    <div className="relative aspect-video bg-black rounded-lg overflow-hidden">
      <video
        src={videoUrl}
        className="w-full h-full object-contain"
        controls
        onEnded={onEnded}
        onTimeUpdate={(e) => {
          const v = e.currentTarget;
          if (onProgress && v.duration > 0) onProgress((v.currentTime / v.duration) * 100);
        }}
      />
    </div>
  );
}

// Audio Player Component
function AudioPlayer({ audioUrl }: { audioUrl: string }) {
  return (
    <div className="w-full p-4 md:p-6 rounded-xl bg-gradient-to-br from-primary/20 to-secondary/20 border border-primary/30">
      <div className="flex items-center gap-3 md:gap-4">
        <div className="flex h-12 w-12 md:h-14 md:w-14 items-center justify-center rounded-full bg-primary shadow-lg shadow-primary/30 flex-shrink-0">
          <Headphones className="h-5 w-5 md:h-6 md:w-6 text-primary-foreground" />
        </div>
        <div className="flex-1 min-w-0">
          <span className="text-sm font-medium flex items-center gap-2 truncate mb-2">
            <Headphones className="h-4 w-4 flex-shrink-0" />
            <span className="truncate">Audio da Aula</span>
          </span>
          <audio src={audioUrl} controls className="w-full" />
        </div>
      </div>
    </div>
  );
}

// PDF Viewer Component
function PDFViewer({ pdfUrl }: { pdfUrl: string }) {
  // Opens the PDF in a new tab — the browser/native PDF viewer provides
  // print and share options, which is the most reliable cross-platform approach.
  const handlePrint = () => {
    window.open(pdfUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="w-full rounded-xl border border-border bg-card overflow-hidden">
      {/* Header with actions */}
      <div className="flex items-center justify-between p-3 md:p-4 border-b border-border bg-muted/50">
        <span className="text-sm font-medium flex items-center gap-2 truncate">
          <FileType className="h-4 w-4 text-destructive flex-shrink-0" />
          <span className="truncate">Material de apoio</span>
        </span>
        <div className="flex items-center gap-2 flex-shrink-0">
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5 touch-manipulation"
            onClick={handlePrint}
          >
            <Printer className="h-4 w-4" />
            <span className="hidden sm:inline">Imprimir</span>
          </Button>
          <Button variant="outline" size="sm" className="gap-1.5" asChild>
            <a href={pdfUrl} download target="_blank" rel="noopener noreferrer">
              <Download className="h-4 w-4" />
              <span className="hidden sm:inline">Baixar</span>
            </a>
          </Button>
        </div>
      </div>

      {/* PDF display — <object> renders all pages with native scroll on desktop/Android.
          Falls back to a link-based view on iOS Safari which doesn't support PDF objects. */}
      <div className="w-full bg-neutral-100 dark:bg-neutral-900" style={{ height: '72vh' }}>
        <object
          data={pdfUrl}
          type="application/pdf"
          className="w-full h-full"
          aria-label="Visualizador de PDF"
        >
          {/* iOS Safari / unsupported browsers fallback */}
          <div className="flex flex-col items-center justify-center h-full gap-5 p-8 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10">
              <FileType className="h-8 w-8 text-destructive" />
            </div>
            <div>
              <p className="font-medium mb-1">Visualização inline indisponível</p>
              <p className="text-sm text-muted-foreground">
                Abra o PDF no seu leitor nativo para ver todas as páginas e imprimir.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 justify-center">
              <Button asChild>
                <a href={pdfUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-4 w-4 mr-2" />
                  Abrir PDF
                </a>
              </Button>
              <Button variant="outline" asChild>
                <a href={pdfUrl} download>
                  <Download className="h-4 w-4 mr-2" />
                  Baixar PDF
                </a>
              </Button>
            </div>
          </div>
        </object>
      </div>
    </div>
  );
}

// PPT Viewer Component
function PPTViewer({ pptUrl }: { pptUrl: string }) {
  return (
    <div className="w-full rounded-xl border border-border bg-card overflow-hidden">
      <div className="flex items-center justify-between p-3 md:p-4 border-b border-border bg-muted/50">
        <span className="text-sm font-medium flex items-center gap-2 truncate">
          <Presentation className="h-4 w-4 text-warning flex-shrink-0" />
          <span className="truncate">Slides da Aula</span>
        </span>
        <Button variant="outline" size="sm" className="gap-2 flex-shrink-0" asChild>
          <a href={pptUrl} target="_blank" rel="noopener noreferrer">
            <ExternalLink className="h-4 w-4" />
            <span className="hidden sm:inline">Abrir em Nova Aba</span>
          </a>
        </Button>
      </div>
      <div className="aspect-video">
        <iframe
          src={pptUrl}
          className="w-full h-full"
          title="PPT Viewer"
          allowFullScreen
        />
      </div>
    </div>
  );
}

// Embed Viewer Component
function EmbedViewer({ embedCode }: { embedCode: string }) {
  return (
    <div className="w-full rounded-xl border border-border bg-card overflow-hidden">
      <div className="flex items-center gap-2 p-3 md:p-4 border-b border-border bg-muted/50">
        <Code className="h-4 w-4 text-primary" />
        <span className="text-sm font-medium">Conteudo Integrado</span>
      </div>
      <div
        className="p-4 overflow-x-auto
          [&_iframe]:max-w-full [&_iframe]:w-full
          [&_img]:max-w-full [&_img]:h-auto
          [&_video]:max-w-full [&_video]:w-full"
        dangerouslySetInnerHTML={{ __html: embedCode }}
      />
    </div>
  );
}

// Text Content Component
function TextContent({ content }: { content: string }) {
  return (
    <div
      className="p-4 md:p-6 rounded-xl bg-card border border-border prose prose-invert max-w-none break-words
        [&_h1]:text-xl [&_h1]:md:text-2xl [&_h1]:font-bold [&_h1]:mb-4 [&_h1]:text-foreground
        [&_h2]:text-lg [&_h2]:md:text-xl [&_h2]:font-semibold [&_h2]:mb-3 [&_h2]:mt-6 [&_h2]:text-foreground
        [&_h3]:text-base [&_h3]:md:text-lg [&_h3]:font-medium [&_h3]:mb-2 [&_h3]:mt-4 [&_h3]:text-foreground
        [&_p]:mb-4 [&_p]:text-foreground/90 [&_p]:leading-relaxed [&_p:empty]:min-h-[1em]
        [&_strong]:text-foreground [&_em]:text-foreground/80
        [&_u]:underline
        [&_s]:line-through
        [&_a]:text-primary [&_a]:underline [&_a]:hover:opacity-80
        [&_ul]:list-disc [&_ul]:ml-5 [&_ul]:mb-3 [&_ul]:text-foreground/90
        [&_ol]:list-decimal [&_ol]:ml-5 [&_ol]:mb-3 [&_ol]:text-foreground/90
        [&_li]:mb-1
        [&_code]:bg-muted [&_code]:px-1 [&_code]:rounded [&_code]:text-sm [&_code]:font-mono
        [&_pre]:bg-muted [&_pre]:p-3 [&_pre]:rounded-lg [&_pre]:overflow-x-auto [&_pre]:my-4 [&_pre]:text-sm
        [&_hr]:border-border [&_hr]:my-4
        [&_blockquote]:border-l-4 [&_blockquote]:border-primary [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:text-foreground/80
        [&_img]:max-w-full [&_img]:h-auto [&_img]:rounded-lg
        [&_table]:w-full [&_table]:overflow-x-auto [&_table]:block
        [&_iframe]:max-w-full"
      dangerouslySetInnerHTML={{ __html: content }}
    />
  );
}

// Downloads Section Component
function DownloadsSection({ downloads }: { downloads: { id: string; name: string; url: string; size: string; type: string }[] }) {
  // Ignora materiais sem URL: um <a href=""> baixaria o HTML da própria página
  // em vez do arquivo. Se sobrar nenhum, não renderiza a seção.
  const valid = downloads.filter((f) => (f.url || "").trim());
  if (valid.length === 0) return null;
  return (
    <div className="w-full rounded-xl border border-border bg-card p-4 md:p-6">
      <h3 className="font-semibold mb-4 flex items-center gap-2">
        <Download className="h-5 w-5 text-success" />
        Materiais para Download
      </h3>
      <div className="space-y-3">
        {valid.map((file) => (
          <div
            key={file.id}
            className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/20 flex-shrink-0">
                <FileText className="h-5 w-5 text-primary" />
              </div>
              <div className="min-w-0">
                <p className="font-medium text-sm truncate">{file.name}</p>
                <p className="text-xs text-muted-foreground">{file.size}</p>
              </div>
            </div>
            <Button variant="outline" size="sm" className="gap-2 flex-shrink-0" asChild>
              <a href={file.url} target="_blank" rel="noopener noreferrer" download>
                <Download className="h-4 w-4" />
                <span className="hidden sm:inline">Baixar</span>
              </a>
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}

// Quiz Component
interface QuizProps {
  quiz: {
    id: string;
    title: string;
    passingScore: number;
    questions: {
      id: string;
      question: string;
      options: string[];
      correctAnswer: number;
      explanation?: string;
    }[];
  };
}

function QuizSection({ quiz }: QuizProps) {
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>(new Array(quiz.questions.length).fill(null));
  const [showResults, setShowResults] = useState(false);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  // Embaralha as alternativas de cada questão (ordem aleatória), preservando o
  // índice original para que a correção (correctAnswer = índice original) continue válida.
  // Re-embaralha a cada nova tentativa (attempt).
  const shuffledOptions = useMemo(
    () => quiz.questions.map((q) => {
      const arr = (q.options || []).map((text: string, originalIndex: number) => ({ text, originalIndex }));
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    }),
    [quiz, attempt]
  );

  const question = quiz.questions[currentQuestion];
  const isLastQuestion = currentQuestion === quiz.questions.length - 1;

  const handleAnswer = (value: string) => {
    setSelectedAnswer(value);
    const newAnswers = [...answers];
    newAnswers[currentQuestion] = parseInt(value);
    setAnswers(newAnswers);
  };

  const handleNext = () => {
    if (isLastQuestion) {
      setShowResults(true);
    } else {
      setCurrentQuestion(prev => prev + 1);
      setSelectedAnswer(answers[currentQuestion + 1]?.toString() || null);
    }
  };

  const handlePrevious = () => {
    if (currentQuestion > 0) {
      setCurrentQuestion(prev => prev - 1);
      setSelectedAnswer(answers[currentQuestion - 1]?.toString() || null);
    }
  };

  const calculateScore = () => {
    let correct = 0;
    answers.forEach((answer, index) => {
      if (answer === quiz.questions[index].correctAnswer) {
        correct++;
      }
    });
    return Math.round((correct / quiz.questions.length) * 100);
  };

  const restartQuiz = () => {
    setCurrentQuestion(0);
    setAnswers(new Array(quiz.questions.length).fill(null));
    setShowResults(false);
    setSelectedAnswer(null);
    setAttempt((a) => a + 1);
  };

  if (showResults) {
    const score = calculateScore();
    const passed = score >= quiz.passingScore;

    return (
      <div className="w-full rounded-xl border border-border bg-card p-4 md:p-6">
        <div className="text-center py-6 md:py-8">
          <div className={cn(
            "mx-auto w-20 h-20 md:w-24 md:h-24 rounded-full flex items-center justify-center mb-4",
            passed ? "bg-success/20" : "bg-destructive/20"
          )}>
            {passed ? (
              <CheckCircle className="h-10 w-10 md:h-12 md:w-12 text-success" />
            ) : (
              <X className="h-10 w-10 md:h-12 md:w-12 text-destructive" />
            )}
          </div>
          <h3 className="text-xl md:text-2xl font-bold mb-2">
            {passed ? "Parabéns!" : "Tente Novamente"}
          </h3>
          <p className="text-muted-foreground mb-4 text-sm md:text-base">
            Você acertou {score}% das questões
            {!passed && `. Mínimo necessário: ${quiz.passingScore}%`}
          </p>
          <Button onClick={restartQuiz} variant={passed ? "outline" : "default"}>
            {passed ? "Refazer Quiz" : "Tentar Novamente"}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full rounded-xl border border-border bg-card p-4 md:p-6">
      <div className="flex items-center justify-between mb-6">
        <h3 className="font-semibold flex items-center gap-2">
          <Brain className="h-5 w-5 text-primary" />
          {quiz.title}
        </h3>
        <Badge variant="outline">
          {currentQuestion + 1}/{quiz.questions.length}
        </Badge>
      </div>

      <div className="mb-6">
        <Progress value={((currentQuestion + 1) / quiz.questions.length) * 100} className="h-2" />
      </div>

      <div className="mb-6">
        <p className="font-medium mb-4 text-sm md:text-base break-words">{question.question}</p>
        <RadioGroup value={selectedAnswer || ""} onValueChange={handleAnswer}>
          {shuffledOptions[currentQuestion].map(({ text, originalIndex }, displayIndex) => (
            <div
              key={originalIndex}
              className="flex items-center space-x-3 p-3 rounded-lg border border-border hover:bg-muted/50 cursor-pointer transition-colors min-h-[44px] touch-manipulation active:bg-muted/70"
            >
              <RadioGroupItem value={originalIndex.toString()} id={`option-${originalIndex}`} />
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary" aria-hidden="true">
                {String.fromCharCode(65 + displayIndex)}
              </span>
              <Label htmlFor={`option-${originalIndex}`} className="flex-1 cursor-pointer text-sm md:text-base">
                {text}
              </Label>
            </div>
          ))}
        </RadioGroup>
      </div>

      <div className="flex justify-between">
        <Button
          variant="outline"
          onClick={handlePrevious}
          disabled={currentQuestion === 0}
        >
          <ChevronLeft className="h-4 w-4 mr-1" />
          <span className="hidden sm:inline">Anterior</span>
        </Button>
        <Button
          onClick={handleNext}
          disabled={selectedAnswer === null}
        >
          <span className="hidden sm:inline">{isLastQuestion ? "Finalizar" : "Próxima"}</span>
          <span className="sm:hidden">{isLastQuestion ? "Fim" : "Próx"}</span>
          <ChevronRight className="h-4 w-4 ml-1" />
        </Button>
      </div>
    </div>
  );
}

// Rating Section Component
function RatingSection({ lessonId, productId }: { lessonId: string; productId?: string }) {
  const [userRating, setUserRating] = useState(0);
  const [hoveredRating, setHoveredRating] = useState(0);
  const { data: saved } = useLessonRating(lessonId, productId || "");
  const rateLesson = useRateLesson();

  useEffect(() => {
    if (saved?.rating) setUserRating(saved.rating);
  }, [saved?.rating]);

  const handleRate = (rating: number) => {
    setUserRating(rating);
    if (!lessonId || !productId) {
      toast.error("Não foi possível salvar a avaliação desta aula.");
      return;
    }
    rateLesson.mutate({ lessonId, productId, rating });
  };

  return (
    <div className="rounded-xl border border-border bg-card p-3 md:p-5">
      <h3 className="font-semibold mb-2 md:mb-3 flex items-center gap-2 text-sm md:text-base">
        <Star className="h-4 w-4 md:h-5 md:w-5 text-warning" />
        Avalie esta aula
      </h3>
      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              onClick={() => handleRate(star)}
              onMouseEnter={() => setHoveredRating(star)}
              onMouseLeave={() => setHoveredRating(0)}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center transition-transform hover:scale-110 touch-manipulation"
            >
              <Star
                className={cn(
                  "h-6 w-6 md:h-7 md:w-7 transition-colors",
                  (hoveredRating || userRating) >= star
                    ? "fill-warning text-warning"
                    : "text-muted-foreground"
                )}
              />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// Comment Section Component - connected to real API
function CommentSection({ lessonId, productId }: { lessonId: string; productId?: string }) {
  const [newComment, setNewComment] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { data: commentsData, isLoading: commentsLoading, refetch } = useComments({ lessonId });

  const comments = commentsData?.data || [];

  // Auto-expand textarea as user types
  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setNewComment(e.target.value);
    const el = e.target;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  };

  const handleSubmit = async () => {
    if (!newComment.trim() || !productId) {
      if (!productId) toast.error("Erro: produto não encontrado");
      return;
    }
    setIsSubmitting(true);
    try {
      await commentsApi.create({ lessonId, productId, content: newComment });
      setNewComment("");
      if (textareaRef.current) textareaRef.current.style.height = "auto";
      toast.success("Comentário enviado!");
      refetch();
    } catch {
      toast.error("Erro ao enviar comentário");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Input area */}
      <div className="flex gap-3 items-start">
        <Avatar className="h-8 w-8 flex-shrink-0 mt-1">
          <AvatarFallback className="text-xs font-bold bg-primary/20 text-primary">U</AvatarFallback>
        </Avatar>
        <div className="flex-1 bg-muted/40 border border-border/60 rounded-2xl overflow-hidden focus-within:border-primary/50 transition-colors">
          <textarea
            ref={textareaRef}
            placeholder="Escreva seu comentário..."
            value={newComment}
            onChange={handleTextareaChange}
            rows={2}
            className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground px-4 pt-3 pb-2 resize-none border-none outline-none block"
            style={{ minHeight: "64px" }}
          />
          <div className="flex justify-end px-3 pb-2.5">
            <button
              onClick={handleSubmit}
              disabled={!newComment.trim() || isSubmitting}
              className={cn(
                "flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all",
                "touch-manipulation active:scale-95 disabled:opacity-40",
                "bg-primary text-primary-foreground"
              )}
            >
              {isSubmitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              Enviar
            </button>
          </div>
        </div>
      </div>

      <Separator />

      {/* Comments list */}
      {commentsLoading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="flex gap-3">
              <Skeleton className="h-8 w-8 rounded-full flex-shrink-0" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3 w-28" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-3/4" />
              </div>
            </div>
          ))}
        </div>
      ) : comments.length === 0 ? (
        <p className="text-center text-sm text-muted-foreground py-6">
          Nenhum comentário ainda. Seja o primeiro!
        </p>
      ) : (
        <div className="space-y-5">
          {comments.map((comment) => (
            <div key={comment.id} className="flex gap-3">
              <Avatar className="h-8 w-8 flex-shrink-0 mt-0.5">
                <AvatarImage src={comment.customerAvatar} />
                <AvatarFallback className="text-xs font-bold">
                  {(comment.customerName || "?")[0]}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-semibold text-sm text-foreground">
                    {comment.customerName || "Aluno"}
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    {new Date(comment.createdAt).toLocaleDateString("pt-BR")}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed">{comment.content}</p>

                {/* Admin reply with thread line */}
                {comment.reply && (
                  <div className="mt-3 flex gap-2.5">
                    <div className="flex flex-col items-center">
                      <div className="w-px flex-1 bg-primary/30 rounded-full" />
                    </div>
                    <div className="flex-1 bg-muted/50 rounded-xl px-3.5 py-2.5 border border-border/40 mb-1">
                      <p className="text-[11px] font-semibold text-primary mb-1">
                        {comment.replyAdminName || "Admin"}
                      </p>
                      <p className="text-sm text-foreground leading-relaxed">{comment.reply}</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// Loading skeleton
function LessonSkeleton() {
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur-sm">
        <div className="flex items-center justify-between h-14 px-3 md:px-4">
          <div className="flex items-center gap-3">
            <Skeleton className="h-9 w-9 rounded" />
            <div>
              <Skeleton className="h-3 w-24 mb-1" />
              <Skeleton className="h-4 w-48" />
            </div>
          </div>
        </div>
      </header>
      <div className="max-w-4xl mx-auto px-3 py-4 md:p-6 space-y-6">
        <Skeleton className="aspect-video w-full rounded-lg" />
        <Skeleton className="h-48 w-full rounded-xl" />
        <Skeleton className="h-32 w-full rounded-xl" />
      </div>
    </div>
  );
}

// Main Lesson Page
export default function StudentLesson() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [isFavorite, setIsFavorite] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);
  // No desktop a sidebar (lista de conteúdos) já abre por padrão — o aluno vê a
  // lista sem precisar descobrir o menu. No mobile fica fechada (vira overlay).
  const [sidebarOpen, setSidebarOpen] = useState(() => typeof window !== "undefined" && window.innerWidth >= 1024);
  const [autoplayNext, setAutoplayNext] = useState(() =>
    localStorage.getItem("student:autoplayNext") !== "false"
  );

  // API hooks
  const { data: lesson, isLoading, error } = useStudentLesson(id || "");
  const completeLessonMutation = useCompleteLesson();
  const uncompleteLessonMutation = useUncompleteLesson();
  const addFavoriteMutation = useAddFavorite();

  // Get product data for sidebar navigation
  const productId = lesson?.productId || "";
  const { data: product } = useStudentProduct(productId);

  // Build breadcrumb path: Início > Product > Module (> Submodule)
  const breadcrumb = useMemo(() => {
    const parts: { label: string; href?: string }[] = [];
    parts.push({ label: "Início", href: "/student" });
    const productTitle = (product as any)?.title || (product as any)?.name;
    if (productTitle && productId) parts.push({ label: productTitle, href: `/student/product/${productId}` });
    if (product && (lesson as any)?.moduleId) {
      const modules = (product as any).modules as any[] | undefined;
      const moduleId = (lesson as any).moduleId as string;
      const submoduleId = (lesson as any).submoduleId as string | undefined;
      if (Array.isArray(modules)) {
        const mod = modules.find((m: any) => m.id === moduleId);
        if (mod?.title) {
          // If lesson is inside a submodule, module link shows submodule list; otherwise go to product
          const modHref = submoduleId
            ? `/student/product/${productId}?module=${moduleId}`
            : `/student/product/${productId}`;
          parts.push({ label: mod.title, href: modHref });
        }
        if (submoduleId) {
          const sub = (mod?.submodules || []).find((s: any) => s.id === submoduleId);
          if (sub?.title) {
            // Submodule cover = product page with module filter (shows submodule list)
            parts.push({ label: sub.title, href: `/student/product/${productId}?module=${moduleId}` });
          }
        }
      }
    }
    return parts;
  }, [product, lesson, productId]);

  // Build structured sidebar (Module > Submodule > Lesson) for hierarchical rendering
  const sidebarModules = useMemo(() => {
    if (!product?.modules) return [];
    const completed = ((product as any).completedLessons as string[] | undefined) || [];
    const mapLesson = (l: any) => ({
      id: l.id as string,
      title: l.title as string,
      duration: l.duration ? `${Math.floor(l.duration / 60)}:${String(l.duration % 60).padStart(2, '0')}` : undefined as string | undefined,
      isCompleted: completed.includes(l.id),
      isCurrent: l.id === id,
    });
    return (product.modules as any[]).map((mod: any) => ({
      id: mod.id as string,
      title: mod.title as string,
      lessons: (mod.lessons || []).map(mapLesson),
      submodules: (mod.submodules || []).map((sub: any) => ({
        id: sub.id as string,
        title: sub.title as string,
        lessons: (sub.lessons || []).map(mapLesson),
      })),
    }));
  }, [product, id]);

  // Flat list derived from structured sidebar — used for prev/next navigation only
  const sidebarLessons = useMemo(() =>
    sidebarModules.flatMap(mod => [
      ...mod.lessons,
      ...mod.submodules.flatMap(sub => sub.lessons),
    ]),
  [sidebarModules]);

  useEffect(() => {
    if (!product || !id) return;
    const completed = ((product as any).completedLessons as string[] | undefined) || [];
    setIsCompleted(completed.includes(id));
  }, [product, id]);

  // Track ViewContent when lesson loads
  useEffect(() => {
    if (lesson) {
      const trackData = {
        content_type: 'lesson',
        content_id: lesson.id,
        content_name: lesson.title,
      };

      if ((window as any).ttq) {
        (window as any).ttq.track('ViewContent', trackData);
      }
      if ((window as any).kwaiq) {
        (window as any).kwaiq.track('ViewContent', trackData);
      }
    }
  }, [lesson]);

  // Find current lesson index and get prev/next
  const currentLessonIndex = useMemo(() =>
    sidebarLessons.findIndex(l => l.id === id),
    [sidebarLessons, id]
  );

  const prevLesson = currentLessonIndex > 0 ? sidebarLessons[currentLessonIndex - 1] : null;
  const nextLesson = currentLessonIndex < sidebarLessons.length - 1 ? sidebarLessons[currentLessonIndex + 1] : null;

  const handlePrevLesson = () => {
    if (prevLesson) navigate(`/student/lesson/${prevLesson.id}`);
  };

  const handleNextLesson = () => {
    if (nextLesson) navigate(`/student/lesson/${nextLesson.id}`);
  };

  const handleVideoEnded = useCallback(() => {
    if (autoplayNext && nextLesson) {
      setTimeout(() => navigate(`/student/lesson/${nextLesson.id}`), 1500);
    }
  }, [autoplayNext, nextLesson, navigate]);

  const handleToggleFavorite = async () => {
    if (!id) return;
    if (isFavorite) {
      setIsFavorite(false);
      toast.success("Removido dos favoritos");
    } else {
      await addFavoriteMutation.mutateAsync({ lessonId: id, productId });
      setIsFavorite(true);
    }
  };

  const handleToggleComplete = async () => {
    if (!id || !productId) return;
    if (!isCompleted) {
      await completeLessonMutation.mutateAsync({ lessonId: id, productId });
      setIsCompleted(true);

      // Track Completion
      if ((window as any).ttq) {
        (window as any).ttq.track('CompleteLesson', { 
          content_id: id, 
          content_name: lesson?.title 
        });
      }
      if ((window as any).kwaiq) {
        (window as any).kwaiq.track('CompleteLesson', { 
          content_id: id, 
          content_name: lesson?.title 
        });
      }
    } else {
      await uncompleteLessonMutation.mutateAsync({ lessonId: id, productId });
      setIsCompleted(false);
    }
  };

  // ── Auto-conclusão ───────────────────────────────────────────────────────
  // Marca a aula automaticamente quando: vídeo passa de 90%, ou o aluno rola
  // até o fim em aulas de texto/PDF. O botão "Marcar" continua funcionando.
  const autoCompletedRef = useRef(false);
  useEffect(() => {
    autoCompletedRef.current = false; // reseta ao trocar de aula
  }, [id]);

  const autoComplete = useCallback(() => {
    if (!id || !productId) return;
    if (isCompleted || autoCompletedRef.current) return;
    autoCompletedRef.current = true;
    completeLessonMutation
      .mutateAsync({ lessonId: id, productId })
      .then(() => {
        setIsCompleted(true);
        if ((window as any).ttq) (window as any).ttq.track('CompleteLesson', { content_id: id, content_name: lesson?.title });
        if ((window as any).kwaiq) (window as any).kwaiq.track('CompleteLesson', { content_id: id, content_name: lesson?.title });
      })
      .catch(() => {
        autoCompletedRef.current = false; // permite nova tentativa
      });
  }, [id, productId, isCompleted, completeLessonMutation, lesson?.title]);

  const handleVideoProgress = useCallback((percent: number) => {
    if (percent >= 90) autoComplete();
  }, [autoComplete]);

  // Aula de leitura (texto/PDF) → marca ao rolar até o fim da página.
  const readBlocks = (lesson as any)?.contentBlocks || [];
  const readLegacy = (lesson as any)?.content || {};
  const hasReadableContent = readBlocks.length > 0
    ? readBlocks.some((b: any) => b.type === 'text' || b.type === 'pdf')
    : !!(readLegacy.text || readLegacy.pdfUrl || readLegacy.pptUrl);

  useEffect(() => {
    if (!hasReadableContent || isCompleted) return;
    let enabled = false;
    const check = () => {
      if (!enabled) return;
      const el = document.scrollingElement || document.documentElement;
      if (el.scrollTop + window.innerHeight >= el.scrollHeight - 80) autoComplete();
    };
    // Pequeno atraso evita marcar instantaneamente conteúdos curtos que já cabem na tela.
    const t = window.setTimeout(() => { enabled = true; check(); }, 2500);
    window.addEventListener('scroll', check, { passive: true });
    return () => { window.clearTimeout(t); window.removeEventListener('scroll', check); };
  }, [hasReadableContent, isCompleted, autoComplete]);

  if (isLoading) return <LessonSkeleton />;

  if (error || !lesson) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-4">
        <X className="h-12 w-12 text-muted-foreground" />
        <h2 className="text-lg font-semibold">Aula não encontrada</h2>
        <p className="text-sm text-muted-foreground">A aula solicitada não existe ou você não tem acesso.</p>
        <Button variant="outline" onClick={() => navigate(-1)}>Voltar</Button>
      </div>
    );
  }

  // Extract content from lesson API data - prioritize contentBlocks over legacy content
  const contentBlocks = (lesson as any).contentBlocks || [];
  const legacyContent = lesson.content || {};

  // Render content blocks
  const renderContentBlocks = () => {
    if (contentBlocks.length > 0) {
      return contentBlocks
        .sort((a: any, b: any) => (a.order || 0) - (b.order || 0))
        .map((block: any, index: number) => {
          const { type, data } = block;
          switch (type) {
            case 'video':
              return data?.url && (
                <section key={block.id || index}><VideoPlayer videoUrl={data.url} onEnded={handleVideoEnded} onProgress={handleVideoProgress} /></section>
              );
            case 'text':
              return data?.content && (
                <section key={block.id || index}><TextContent content={data.content} /></section>
              );
            case 'pdf':
              return data?.storageUrl && (
                <section key={block.id || index}><PDFViewer pdfUrl={data.storageUrl} /></section>
              );
            case 'audio':
              return data?.storageUrl && (
                <section key={block.id || index}><AudioPlayer audioUrl={data.storageUrl} /></section>
              );
            case 'embed':
              return data?.html && (
                <section key={block.id || index}><EmbedViewer embedCode={data.html} /></section>
              );
            case 'download':
              return data?.files && data.files.length > 0 && (
                <section key={block.id || index}>
                  <DownloadsSection downloads={data.files.map((f: any) => ({
                    id: f.id || f.name,
                    name: f.fileName || f.name,
                    url: f.storageUrl || f.url,
                    size: f.fileSize ? `${(f.fileSize / 1024).toFixed(2)} KB` : '',
                    type: f.type || 'file'
                  }))} />
                </section>
              );
            case 'quiz':
              return data?.questions && data.questions.length > 0 && (
                <section key={block.id || index}>
                  <QuizSection quiz={{
                    id: block.id || '',
                    title: block.title || 'Quiz',
                    questions: data.questions.map((q: any) => ({
                      id: q.id || '',
                      question: q.question || q.text || '',
                      options: q.options || [],
                      correctAnswer: q.correctAnswer || q.correctIndex || 0,
                      explanation: q.explanation
                    })),
                    passingScore: data.passingScore || 70
                  }} />
                </section>
              );
            default:
              return null;
          }
        }).filter(Boolean);
    }
    
    // Fallback to legacy content format
    return (
      <>
        {legacyContent.videoUrl && (
          <section><VideoPlayer videoUrl={legacyContent.videoUrl} onEnded={handleVideoEnded} onProgress={handleVideoProgress} /></section>
        )}
        {legacyContent.text && (
          <section><TextContent content={legacyContent.text} /></section>
        )}
        {legacyContent.pdfUrl && (
          <section><PDFViewer pdfUrl={legacyContent.pdfUrl} /></section>
        )}
        {legacyContent.pptUrl && (
          <section><PPTViewer pptUrl={legacyContent.pptUrl} /></section>
        )}
        {legacyContent.audioUrl && (
          <section><AudioPlayer audioUrl={legacyContent.audioUrl} /></section>
        )}
        {legacyContent.embedCode && (
          <section><EmbedViewer embedCode={legacyContent.embedCode} /></section>
        )}
        {legacyContent.downloads && legacyContent.downloads.length > 0 && (
          <section><DownloadsSection downloads={legacyContent.downloads} /></section>
        )}
        {legacyContent.quiz && legacyContent.quiz.questions && legacyContent.quiz.questions.length > 0 && (
          <section><QuizSection quiz={legacyContent.quiz} /></section>
        )}
      </>
    );
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Top Bar */}
      <header className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur-sm pt-safe-header">
        <div className="flex items-center justify-between h-14 px-3 md:px-4">
          <div className="flex items-center gap-2 md:gap-3 min-w-0">
            <Button
              variant="ghost"
              size="icon"
              className="min-h-[44px] min-w-[44px] flex-shrink-0 touch-manipulation"
              onClick={() => navigate(-1)}
            >
              <ChevronLeft className="h-4 w-4 md:h-5 md:w-5" />
            </Button>
            <div className="min-w-0">
              <nav className="flex items-center gap-1 text-xs text-muted-foreground">
                {/* Mobile: only show the immediate navigable parent */}
                {(() => {
                  const parent = [...breadcrumb].reverse().find(b => b.href && b.label !== lesson?.title);
                  return parent ? (
                    <button
                      onClick={() => navigate(parent.href!)}
                      className="md:hidden flex items-center gap-0.5 hover:text-foreground transition-colors truncate max-w-[200px] active:opacity-70"
                    >
                      <ChevronLeft className="h-3 w-3 shrink-0" />
                      <span className="truncate">{parent.label}</span>
                    </button>
                  ) : null;
                })()}
                {/* Desktop: full breadcrumb chain */}
                <span className="hidden md:flex items-center gap-1">
                  {breadcrumb.map((item, i) => (
                    <span key={i} className="flex items-center gap-1 shrink-0">
                      {i > 0 && <span className="opacity-50">›</span>}
                      {item.href ? (
                        <button
                          onClick={() => navigate(item.href!)}
                          className="hover:text-foreground transition-colors truncate max-w-[140px]"
                        >
                          {item.label}
                        </button>
                      ) : (
                        <span className="truncate max-w-[140px]">{item.label}</span>
                      )}
                    </span>
                  ))}
                </span>
              </nav>
              <h1 className="font-medium text-sm md:text-base line-clamp-1">
                {lesson.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1 md:gap-2">
            <Button variant="ghost" size="icon" className="hidden md:inline-flex h-9 w-9" onClick={handlePrevLesson} disabled={!prevLesson}>
              <ChevronLeft className="h-5 w-5" />
            </Button>
            <Button variant="ghost" size="icon" className="hidden md:inline-flex h-9 w-9" onClick={handleNextLesson} disabled={!nextLesson}>
              <ChevronRight className="h-5 w-5" />
            </Button>
            <Button variant="ghost" size="icon" className="min-h-[44px] min-w-[44px] touch-manipulation" onClick={handleToggleFavorite} disabled={addFavoriteMutation.isPending}>
              <Heart className={cn("h-4 w-4 md:h-5 md:w-5", isFavorite && "fill-destructive text-destructive")} />
            </Button>
            <Button
              variant={isCompleted ? "default" : "outline"}
              size="sm"
              className="gap-1 md:gap-2 text-xs md:text-sm min-h-[44px] px-3 md:px-4 touch-manipulation"
              onClick={handleToggleComplete}
              disabled={completeLessonMutation.isPending}
            >
              {completeLessonMutation.isPending ? (
                <Loader2 className="h-3 w-3 md:h-4 md:w-4 animate-spin" />
              ) : (
                <Check className="h-3 w-3 md:h-4 md:w-4" />
              )}
              <span className="hidden sm:inline">{isCompleted ? "Concluída" : "Marcar"}</span>
            </Button>
            <Button variant="outline" size="icon" className="min-h-[44px] min-w-[44px] touch-manipulation" onClick={() => setSidebarOpen(!sidebarOpen)}>
              <Menu className="h-4 w-4 md:h-5 md:w-5" />
            </Button>
          </div>
        </div>
      </header>

      <div className="flex relative overflow-hidden">
        {/* Main Content — div nativo para momentum scroll iOS */}
        <div className="flex-1 min-w-0 overflow-y-auto h-screen-safe-top scroll-native">
          <div className="max-w-4xl mx-auto px-3 py-4 md:p-6 space-y-6 md:space-y-8">
            {renderContentBlocks()}

            <section><RatingSection lessonId={id || ""} productId={productId} /></section>

            {/* Autoplay Toggle */}
            {nextLesson && (
              <section className="flex items-center justify-between px-1 py-1">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Play className="h-4 w-4" />
                  <span>Próximo conteúdo automaticamente</span>
                </div>
                <Switch
                  checked={autoplayNext}
                  onCheckedChange={(val) => {
                    setAutoplayNext(val);
                    localStorage.setItem("student:autoplayNext", String(val));
                  }}
                />
              </section>
            )}

            {/* Navigation between lessons */}
            <section className="flex justify-between items-center gap-3 py-4 border-t border-border">
              {prevLesson ? (
                <Button variant="outline" className="gap-2 touch-manipulation active:scale-95" onClick={handlePrevLesson}>
                  <ChevronLeft className="h-4 w-4" />
                  Aula Anterior
                </Button>
              ) : <div />}
              {nextLesson ? (
                <Button className="gap-2 touch-manipulation active:scale-95" onClick={handleNextLesson}>
                  Próxima Aula
                  <ChevronRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button className="gap-2" disabled>
                  Módulo Concluído
                  <Check className="h-4 w-4" />
                </Button>
              )}
            </section>

            {/* Comments */}
            <section className="pb-24 lg:pb-8">
              <div className="rounded-xl border border-border bg-card p-4 md:p-6">
                <h3 className="font-semibold mb-6 flex items-center gap-2">
                  <MessageSquare className="h-5 w-5 text-primary" />
                  Comentários
                </h3>
                <CommentSection lessonId={id || ""} productId={productId} />
              </div>
            </section>
          </div>
        </div>

        {/* Mobile Overlay */}
        {sidebarOpen && (
          <div className="fixed inset-0 bg-black/50 z-30 md:hidden" onClick={() => setSidebarOpen(false)} />
        )}

        {/* Sidebar — positioned below header including PWA safe-area-inset-top */}
        {sidebarOpen && (
          <aside
            className="fixed md:relative right-0 w-full max-w-[320px] md:w-80 bg-card border-l border-border z-40 overflow-hidden"
            style={{
              top: 'calc(56px + env(safe-area-inset-top, 0px))',
              height: 'calc(100dvh - 56px - env(safe-area-inset-top, 0px))',
            }}
          >
            {/* Sidebar header */}
            <div className="p-4 border-b border-border flex items-center justify-between shrink-0">
              <div>
                <h3 className="font-semibold">Conteúdo do Curso</h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {sidebarLessons.filter(l => l.isCompleted).length} de {sidebarLessons.length} conteúdos concluídos
                </p>
              </div>
              <Button variant="ghost" size="icon" className="md:hidden min-h-[44px] min-w-[44px] touch-manipulation" onClick={() => setSidebarOpen(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>

            {/* Lesson list — hierarchical: Module > Submodule > Lesson */}
            <ScrollArea className="h-[calc(100%-72px)]">
              <div className="p-2 pb-6">
                {sidebarModules.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">Carregando conteúdos...</p>
                ) : (
                  sidebarModules.map((mod) => (
                    <div key={mod.id} className="mb-1">
                      {/* Module title */}
                      <div className="px-3 pt-3 pb-1.5">
                        <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider truncate">
                          {mod.title}
                        </p>
                      </div>

                      {/* Direct module lessons */}
                      {mod.lessons.map((sLesson) => (
                        <Link
                          key={sLesson.id}
                          to={`/student/lesson/${sLesson.id}`}
                          onClick={() => setSidebarOpen(false)}
                          className={cn(
                            "flex items-center gap-3 p-3 rounded-lg transition-colors touch-manipulation select-none active:scale-[0.98]",
                            sLesson.isCurrent ? "bg-primary/10 border border-primary/30" : "hover:bg-muted"
                          )}
                        >
                          <div className={cn(
                            "flex h-7 w-7 items-center justify-center rounded-full shrink-0",
                            sLesson.isCompleted ? "bg-success text-success-foreground"
                              : sLesson.isCurrent ? "bg-primary text-primary-foreground"
                              : "bg-muted"
                          )}>
                            {sLesson.isCompleted ? <Check className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className={cn("text-sm font-medium truncate", sLesson.isCurrent && "text-primary")}>
                              {sLesson.title}
                            </p>
                            {sLesson.duration && (
                              <p className="text-xs text-muted-foreground flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                {sLesson.duration}
                              </p>
                            )}
                          </div>
                        </Link>
                      ))}

                      {/* Submodules */}
                      {mod.submodules.map((sub) => (
                        <div key={sub.id} className="mt-1">
                          {/* Submodule title */}
                          <div className="flex items-center gap-2 px-3 py-1.5">
                            <div className="h-px flex-1 bg-border/60" />
                            <p className="text-[10px] font-semibold text-muted-foreground/70 uppercase tracking-wide truncate max-w-[140px]">
                              {sub.title}
                            </p>
                            <div className="h-px flex-1 bg-border/60" />
                          </div>
                          {/* Submodule lessons — indented */}
                          <div className="pl-2">
                            {sub.lessons.map((sLesson) => (
                              <Link
                                key={sLesson.id}
                                to={`/student/lesson/${sLesson.id}`}
                                onClick={() => setSidebarOpen(false)}
                                className={cn(
                                  "flex items-center gap-3 p-3 rounded-lg transition-colors touch-manipulation select-none active:scale-[0.98]",
                                  sLesson.isCurrent ? "bg-primary/10 border border-primary/30" : "hover:bg-muted"
                                )}
                              >
                                <div className={cn(
                                  "flex h-7 w-7 items-center justify-center rounded-full shrink-0",
                                  sLesson.isCompleted ? "bg-success text-success-foreground"
                                    : sLesson.isCurrent ? "bg-primary text-primary-foreground"
                                    : "bg-muted"
                                )}>
                                  {sLesson.isCompleted ? <Check className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className={cn("text-sm font-medium truncate", sLesson.isCurrent && "text-primary")}>
                                    {sLesson.title}
                                  </p>
                                  {sLesson.duration && (
                                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                                      <Clock className="h-3 w-3" />
                                      {sLesson.duration}
                                    </p>
                                  )}
                                </div>
                              </Link>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  ))
                )}
              </div>
            </ScrollArea>
          </aside>
        )}
      </div>
    </div>
  );
}
