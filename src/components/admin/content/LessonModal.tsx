import { useState, useEffect, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Upload,
  Video,
  FileText,
  Headphones,
  Code,
  Download,
  Trash2,
  Plus,
  FileType,
  Presentation,
  Brain,
  Loader2,
} from "lucide-react";
import { Lesson, LessonContent, DownloadFile, Quiz } from "./ModuleModal";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { QuizBuilder } from "./QuizBuilder";
import { toast } from "sonner";
import { uploadsApi } from "@/lib/api/uploads";

interface LessonModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lesson: Lesson | null;
  onSave: (lesson: Partial<Lesson>) => void;
  productId: string;
}

function getEmbedUrl(url: string, type: "youtube" | "vimeo" | "upload"): string {
  if (!url) return "";

  if (type === "youtube") {
    const match = url.match(
      /(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
    );
    if (!match) return url;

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
      fs: "0",
      iv_load_policy: "3",
      cc_load_policy: "0",
      playsinline: "1",
      enablejsapi: "1",
      origin,
    });

    return `https://www.youtube.com/embed/${videoId}?${params.toString()}`;
  }

  if (type === "vimeo") {
    const match = url.match(/vimeo\.com\/(\d+)/);
    if (match) return `https://player.vimeo.com/video/${match[1]}`;
  }

  return url;
}

export function LessonModal({ open, onOpenChange, lesson, onSave, productId }: LessonModalProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [isPublished, setIsPublished] = useState(true);
  const [textContent, setTextContent] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [videoType, setVideoType] = useState<"youtube" | "vimeo" | "upload">("youtube");
  const [pdfUrl, setPdfUrl] = useState("");
  const [pptUrl, setPptUrl] = useState("");
  const [audioUrl, setAudioUrl] = useState("");
  const [embedCode, setEmbedCode] = useState("");
  const [downloads, setDownloads] = useState<DownloadFile[]>([]);
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [showQuizBuilder, setShowQuizBuilder] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);

  const draftKey = `lesson-draft-${productId}-${lesson?.id ?? "new"}`;

  const videoFileRef = useRef<HTMLInputElement>(null);
  const pdfFileRef = useRef<HTMLInputElement>(null);
  const pptFileRef = useRef<HTMLInputElement>(null);
  const audioFileRef = useRef<HTMLInputElement>(null);
  const downloadFileRef = useRef<HTMLInputElement>(null);
  const [pendingDownloadId, setPendingDownloadId] = useState<string | null>(null);

  const handleUpload = async (
    file: File,
    context: 'lesson-video' | 'lesson-pdf' | 'lesson-audio' | 'lesson-download' | 'general',
    setUrl: (url: string) => void,
    label: string
  ) => {
    setUploading(label);
    try {
      const { downloadUrl } = await uploadsApi.uploadFile(file, context);
      setUrl(downloadUrl);
      toast.success(`${label} carregado!`);
    } catch {
      toast.error(`Erro ao fazer upload do ${label}`);
    } finally {
      setUploading(null);
    }
  };

  // On open: load saved/default data, then restore draft if exists
  useEffect(() => {
    if (!open) return;
    if (lesson) {
      setTitle(lesson.title);
      setDescription(lesson.description);
      setIsPublished(lesson.isPublished);
      setTextContent(lesson.content.text || "");
      setVideoUrl(lesson.content.videoUrl || "");
      setVideoType(lesson.content.videoType || "youtube");
      setPdfUrl(lesson.content.pdfUrl || "");
      setPptUrl(lesson.content.pptUrl || "");
      setAudioUrl(lesson.content.audioUrl || "");
      setEmbedCode(lesson.content.embedCode || "");
      setDownloads(lesson.content.downloads || []);
      setQuiz(lesson.content.quiz || null);
    } else {
      resetForm();
    }
    // Restore draft if present
    try {
      const saved = localStorage.getItem(draftKey);
      if (saved) {
        const d = JSON.parse(saved) as Record<string, unknown>;
        setTitle((d.title as string) ?? "");
        setDescription((d.description as string) ?? "");
        setIsPublished((d.isPublished as boolean) ?? true);
        setTextContent((d.textContent as string) ?? "");
        setVideoUrl((d.videoUrl as string) ?? "");
        setVideoType((d.videoType as "youtube" | "vimeo" | "upload") ?? "youtube");
        setPdfUrl((d.pdfUrl as string) ?? "");
        setPptUrl((d.pptUrl as string) ?? "");
        setAudioUrl((d.audioUrl as string) ?? "");
        setEmbedCode((d.embedCode as string) ?? "");
        setDownloads((d.downloads as DownloadFile[]) ?? []);
        setQuiz((d.quiz as Quiz | null) ?? null);
        toast.info("Rascunho restaurado automaticamente.", { duration: 3000 });
      }
    } catch {
      // ignore corrupt draft
    }
  }, [open, lesson]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-save draft whenever any field changes while modal is open
  useEffect(() => {
    if (!open) return;
    const draft = { title, description, isPublished, textContent, videoUrl, videoType, pdfUrl, pptUrl, audioUrl, embedCode, downloads, quiz };
    try { localStorage.setItem(draftKey, JSON.stringify(draft)); } catch { /* ignore */ }
  }, [title, description, isPublished, textContent, videoUrl, videoType, pdfUrl, pptUrl, audioUrl, embedCode, downloads, quiz, open]); // eslint-disable-line react-hooks/exhaustive-deps

  const clearDraft = () => { try { localStorage.removeItem(draftKey); } catch { /* ignore */ } };

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setIsPublished(true);
    setTextContent("");
    setVideoUrl("");
    setVideoType("youtube");
    setPdfUrl("");
    setPptUrl("");
    setAudioUrl("");
    setEmbedCode("");
    setDownloads([]);
    setQuiz(null);
    setShowQuizBuilder(false);
  };

  const handleAddDownload = () => {
    const newDownload: DownloadFile = {
      id: `dl_${Date.now()}`,
      name: "",
      url: "",
      size: "",
      type: "",
    };
    setDownloads([...downloads, newDownload]);
  };

  const handleUpdateDownload = (id: string, field: keyof DownloadFile, value: string) => {
    setDownloads(downloads.map(d => d.id === id ? { ...d, [field]: value } : d));
  };

  const handleRemoveDownload = (id: string) => {
    setDownloads(downloads.filter(d => d.id !== id));
  };

  const handleSaveQuiz = (quizData: Quiz) => {
    setQuiz(quizData);
    setShowQuizBuilder(false);
    toast.success("Quiz salvo!");
  };

  const handleSave = () => {
    const content: LessonContent = {
      text: textContent || undefined,
      videoUrl: videoUrl || undefined,
      videoType: videoUrl ? videoType : undefined,
      pdfUrl: pdfUrl || undefined,
      pptUrl: pptUrl || undefined,
      audioUrl: audioUrl || undefined,
      embedCode: embedCode || undefined,
      // Descarta materiais sem URL: um download de url vazia vira <a href=""> no
      // app do aluno, que baixa o HTML da própria página em vez do arquivo.
      downloads: downloads.filter((d) => (d.url || "").trim()),
      quiz: quiz || undefined,
    };

    clearDraft();
    onSave({ title, description, isPublished, content });
    onOpenChange(false);
  };

  const handleDiscard = () => {
    clearDraft();
    resetForm();
    onOpenChange(false);
  };

  if (showQuizBuilder) {
    return (
      <QuizBuilder
        open={showQuizBuilder}
        onOpenChange={setShowQuizBuilder}
        quiz={quiz}
        onSave={handleSaveQuiz}
        lessonTitle={title}
        productId={productId}
      />
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="w-[95vw] max-w-5xl max-h-[90vh] flex flex-col overflow-hidden p-8"
        onInteractOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        <DialogHeader className="shrink-0">
          <DialogTitle className="font-display">
            {lesson ? "Editar Aula" : "Nova Aula"}
          </DialogTitle>
          <DialogDescription>
            Configure o conteúdo da aula: texto, vídeo, PDF, áudio e mais.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto pr-2 min-h-0">
          <div className="space-y-6">
            {/* Basic Info */}
            <Card className="border-border">
              <CardContent className="pt-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="grid gap-2">
                    <Label className="text-base font-medium">Nome da Aula</Label>
                    <Input
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Ex: Configurando o Firebase"
                    />
                  </div>
                  <div className="flex items-center gap-3">
                    <Switch checked={isPublished} onCheckedChange={setIsPublished} />
                    <Label className="text-base font-medium cursor-pointer" onClick={() => setIsPublished(!isPublished)}>Publicar aula</Label>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-border">
              <CardContent className="pt-4">
                <div className="grid gap-2">
                  <Label className="text-base font-medium">Descrição da Aula</Label>
                  <Textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="O que o aluno vai aprender nesta aula..."
                    rows={2}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Text Content */}
            <Card className="border-border">
              <CardContent className="pt-4">
                <div className="flex items-center gap-2 mb-3">
                  <FileText className="h-4 w-4 text-primary" />
                  <Label className="text-base font-medium">Conteúdo em Texto</Label>
                </div>
                <RichTextEditor
                  value={textContent}
                  onChange={setTextContent}
                  placeholder="Adicione conteúdo em texto — use a barra de ferramentas para negrito, itálico, links, listas..."
                />
              </CardContent>
            </Card>

            {/* Video */}
            <Card className="border-border">
              <CardContent className="pt-4">
                <div className="flex items-center gap-2 mb-3">
                  <Video className="h-4 w-4 text-primary" />
                  <Label className="text-base font-medium">Vídeo</Label>
                </div>
                <div className="space-y-3">
                  <div className="flex gap-2">
                    <select
                      value={videoType}
                      onChange={(e) => setVideoType(e.target.value as "youtube" | "vimeo" | "upload")}
                      className="px-3 py-2 border rounded-md bg-background text-sm"
                    >
                      <option value="youtube">YouTube</option>
                      <option value="vimeo">Vimeo</option>
                      <option value="upload">Upload</option>
                    </select>
                    <Input
                      value={videoUrl}
                      onChange={(e) => setVideoUrl(e.target.value)}
                      placeholder={videoType === "upload" ? "URL do vídeo ou faça upload" : "Cole a URL do vídeo"}
                      className="flex-1"
                    />
                    {videoType === "upload" && (
                      <>
                        <input
                          ref={videoFileRef}
                          type="file"
                          accept="video/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleUpload(f, 'lesson-video', setVideoUrl, 'Vídeo');
                            if (videoFileRef.current) videoFileRef.current.value = "";
                          }}
                        />
                        <Button
                          variant="outline"
                          size="icon"
                          onClick={() => videoFileRef.current?.click()}
                          disabled={uploading === 'Vídeo'}
                        >
                          {uploading === 'Vídeo' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                        </Button>
                      </>
                    )}
                  </div>
                  {videoUrl && (
                    <div
                      className="relative aspect-video rounded-lg overflow-hidden bg-muted"
                      onContextMenu={(e) => e.preventDefault()}
                    >
                      <iframe
                        src={getEmbedUrl(videoUrl, videoType)}
                        className="w-full h-full"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        sandbox={
                          videoType === "youtube"
                            ? "allow-scripts allow-same-origin allow-presentation"
                            : undefined
                        }
                        referrerPolicy={
                          videoType === "youtube" ? "strict-origin" : undefined
                        }
                        allowFullScreen={videoType !== "youtube"}
                        title={title || "Pré-visualização do vídeo"}
                      />
                      {videoType === "youtube" && (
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
                  )}
                </div>
              </CardContent>
            </Card>

            {/* PDF */}
            <Card className="border-border">
              <CardContent className="pt-4">
                <div className="flex items-center gap-2 mb-3">
                  <FileType className="h-4 w-4 text-red-500" />
                  <Label className="text-base font-medium">PDF (Visualização Integrada)</Label>
                </div>
                <div className="flex gap-3">
                  <Input
                    value={pdfUrl}
                    onChange={(e) => setPdfUrl(e.target.value)}
                    placeholder="URL do PDF ou faça upload"
                    className="flex-1"
                  />
                  <input
                    ref={pdfFileRef}
                    type="file"
                    accept=".pdf"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUpload(f, 'lesson-pdf', setPdfUrl, 'PDF');
                      if (pdfFileRef.current) pdfFileRef.current.value = "";
                    }}
                  />
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => pdfFileRef.current?.click()}
                    disabled={uploading === 'PDF'}
                  >
                    {uploading === 'PDF' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                  </Button>
                </div>
                {pdfUrl && (
                  <div className="mt-3 rounded-lg overflow-hidden border border-border">
                    <div className="flex items-center gap-2 px-3 py-2 bg-muted border-b border-border">
                      <FileType className="h-4 w-4 text-red-500 shrink-0" />
                      <span className="text-xs truncate flex-1 text-muted-foreground">{pdfUrl}</span>
                      <Badge variant="secondary">PDF</Badge>
                    </div>
                    <iframe
                      src={pdfUrl}
                      className="w-full h-[500px] bg-white"
                      title="Pré-visualização do PDF"
                    />
                  </div>
                )}
              </CardContent>
            </Card>

            {/* PPT */}
            <Card className="border-border">
              <CardContent className="pt-4">
                <div className="flex items-center gap-2 mb-3">
                  <Presentation className="h-4 w-4 text-orange-500" />
                  <Label className="text-base font-medium">Apresentação (PPT/PPTX)</Label>
                </div>
                <div className="flex gap-3">
                  <Input
                    value={pptUrl}
                    onChange={(e) => setPptUrl(e.target.value)}
                    placeholder="URL da apresentação (Google Slides, OneDrive, etc)"
                    className="flex-1"
                  />
                  <input
                    ref={pptFileRef}
                    type="file"
                    accept=".ppt,.pptx"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUpload(f, 'lesson-download', setPptUrl, 'PPT');
                      if (pptFileRef.current) pptFileRef.current.value = "";
                    }}
                  />
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => pptFileRef.current?.click()}
                    disabled={uploading === 'PPT'}
                  >
                    {uploading === 'PPT' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                  </Button>
                </div>
                {pptUrl && (
                  <div className="mt-3 p-3 rounded-lg bg-muted flex items-center gap-2">
                    <Presentation className="h-5 w-5 text-orange-500" />
                    <span className="text-sm truncate flex-1">{pptUrl}</span>
                    <Badge variant="secondary">PPT</Badge>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Audio */}
            <Card className="border-border">
              <CardContent className="pt-4">
                <div className="flex items-center gap-2 mb-3">
                  <Headphones className="h-4 w-4 text-purple-500" />
                  <Label className="text-base font-medium">Áudio</Label>
                </div>
                <div className="flex gap-3">
                  <Input
                    value={audioUrl}
                    onChange={(e) => setAudioUrl(e.target.value)}
                    placeholder="URL do áudio ou faça upload"
                    className="flex-1"
                  />
                  <input
                    ref={audioFileRef}
                    type="file"
                    accept="audio/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUpload(f, 'lesson-audio', setAudioUrl, 'Áudio');
                      if (audioFileRef.current) audioFileRef.current.value = "";
                    }}
                  />
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => audioFileRef.current?.click()}
                    disabled={uploading === 'Áudio'}
                  >
                    {uploading === 'Áudio' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                  </Button>
                </div>
                {audioUrl && (
                  <div className="mt-3 p-3 rounded-lg bg-muted flex items-center gap-2">
                    <Headphones className="h-5 w-5 text-purple-500" />
                    <audio controls className="flex-1 h-8">
                      <source src={audioUrl} />
                    </audio>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Embed */}
            <Card className="border-border">
              <CardContent className="pt-4">
                <div className="flex items-center gap-2 mb-3">
                  <Code className="h-4 w-4 text-blue-500" />
                  <Label className="text-base font-medium">Embed (Google Forms, Typeform, etc)</Label>
                </div>
                <Textarea
                  value={embedCode}
                  onChange={(e) => setEmbedCode(e.target.value)}
                  placeholder="Cole o código iframe ou embed aqui..."
                  rows={3}
                  className="font-mono text-sm"
                />
                {embedCode && (
                  <div className="mt-3 p-2 rounded-lg border border-dashed border-border bg-muted/50 text-center">
                    <Code className="h-6 w-6 mx-auto text-muted-foreground mb-1" />
                    <p className="text-xs text-muted-foreground">Embed configurado</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Downloads */}
            <Card className="border-border">
              <CardContent className="pt-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Download className="h-4 w-4 text-green-500" />
                    <Label className="text-base font-medium">Materiais para Download</Label>
                  </div>
                  <Button variant="outline" size="sm" className="gap-1" onClick={handleAddDownload}>
                    <Plus className="h-3 w-3" />
                    Adicionar
                  </Button>
                </div>
                <input
                  ref={downloadFileRef}
                  type="file"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f && pendingDownloadId) {
                      const dlId = pendingDownloadId;
                      setUploading(`Download-${dlId}`);
                      uploadsApi.uploadFile(f, 'lesson-download')
                        .then(({ downloadUrl }) => {
                          handleUpdateDownload(dlId, "url", downloadUrl);
                          handleUpdateDownload(dlId, "name", f.name);
                          toast.success("Arquivo carregado!");
                        })
                        .catch(() => toast.error("Erro ao fazer upload"))
                        .finally(() => {
                          setUploading(null);
                          setPendingDownloadId(null);
                        });
                    }
                    if (downloadFileRef.current) downloadFileRef.current.value = "";
                  }}
                />
                <div className="space-y-3">
                  {downloads.length === 0 ? (
                    <div className="text-center py-6 text-muted-foreground text-sm">
                      Nenhum material adicionado
                    </div>
                  ) : (
                    downloads.map((download) => (
                      <div key={download.id} className="flex gap-2 items-start p-3 rounded-lg bg-muted/50">
                        <div className="flex-1 grid gap-2 md:grid-cols-3">
                          <Input
                            value={download.name}
                            onChange={(e) => handleUpdateDownload(download.id, "name", e.target.value)}
                            placeholder="Nome do arquivo"
                          />
                          <div className="flex gap-2 md:col-span-2">
                            <Input
                              value={download.url}
                              onChange={(e) => handleUpdateDownload(download.id, "url", e.target.value)}
                              placeholder="URL do arquivo ou faça upload"
                              className="flex-1"
                            />
                            <Button
                              variant="outline"
                              size="icon"
                              className="shrink-0"
                              onClick={() => {
                                setPendingDownloadId(download.id);
                                downloadFileRef.current?.click();
                              }}
                              disabled={uploading === `Download-${download.id}`}
                            >
                              {uploading === `Download-${download.id}` ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                            </Button>
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-destructive shrink-0"
                          onClick={() => handleRemoveDownload(download.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Quiz */}
            <Card className="border-border">
              <CardContent className="pt-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Brain className="h-4 w-4 text-primary" />
                    <Label className="text-base font-medium">Quiz da Aula</Label>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1"
                    onClick={() => setShowQuizBuilder(true)}
                  >
                    {quiz ? "Editar Quiz" : "Criar Quiz"}
                  </Button>
                </div>
                {quiz ? (
                  <div className="p-4 rounded-lg bg-primary/10 border border-primary/20">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">{quiz.title}</p>
                        <p className="text-sm text-muted-foreground">
                          {quiz.questions.length} pergunta{quiz.questions.length !== 1 ? "s" : ""} • 
                          Nota mínima: {quiz.passingScore}%
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive"
                        onClick={() => setQuiz(null)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-6 text-muted-foreground text-sm">
                    Nenhum quiz configurado
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        <DialogFooter className="shrink-0">
          <Button variant="ghost" onClick={handleDiscard}>
            Descartar
          </Button>
          <Button onClick={handleSave} disabled={!title.trim()}>
            {lesson ? "Salvar Aula" : "Criar Aula"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
