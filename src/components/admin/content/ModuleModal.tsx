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
import { Upload, Image as ImageIcon, Lock, Calendar, Clock, Loader2 } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { uploadsApi } from "@/lib/api/uploads";
import { toast } from "sonner";

export type ReleaseType = "released" | "days_after" | "specific_date";

export interface Module {
  id: string;
  title: string;
  description: string;
  coverImage?: string;
  order: number;
  isPublished: boolean;
  releaseType: ReleaseType;
  releaseDays?: number;
  releaseDate?: string;
  submodules: Submodule[];
  lessons: Lesson[];
}

export interface Submodule {
  id: string;
  title: string;
  description: string;
  coverImage?: string;
  order: number;
  isPublished: boolean;
  releaseType: ReleaseType;
  releaseDays?: number;
  releaseDate?: string;
  lessons: Lesson[];
}

export interface Lesson {
  id: string;
  title: string;
  description: string;
  order: number;
  isPublished: boolean;
  content: LessonContent;
}

export interface LessonContent {
  text?: string;
  videoUrl?: string;
  videoType?: "youtube" | "vimeo" | "upload";
  pdfUrl?: string;
  pptUrl?: string;
  audioUrl?: string;
  embedCode?: string;
  downloads: DownloadFile[];
  quiz?: Quiz;
}

export interface DownloadFile {
  id: string;
  name: string;
  url: string;
  size: string;
  type: string;
}

export interface Quiz {
  id: string;
  title: string;
  questions: QuizQuestion[];
  passingScore: number;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctAnswer: number;
  explanation?: string;
}

interface ModuleModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  module: Module | null;
  onSave: (module: Partial<Module>) => void;
}

export function ModuleModal({ open, onOpenChange, module, onSave }: ModuleModalProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [coverImage, setCoverImage] = useState("");
  const [isPublished, setIsPublished] = useState(true);
  const [releaseType, setReleaseType] = useState<ReleaseType>("released");
  const [releaseDays, setReleaseDays] = useState<number>(7);
  const [releaseDate, setReleaseDate] = useState("");
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const draftKey = `module-draft-${module?.id ?? "new"}`;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const { downloadUrl } = await uploadsApi.uploadFile(file, 'general');
      setCoverImage(downloadUrl);
      toast.success("Imagem carregada!");
    } catch {
      toast.error("Erro ao fazer upload da imagem");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const resetForm = () => {
    setTitle(""); setDescription(""); setCoverImage("");
    setIsPublished(true); setReleaseType("released"); setReleaseDays(7); setReleaseDate("");
  };

  const clearDraft = () => { try { localStorage.removeItem(draftKey); } catch { /* ignore */ } };

  useEffect(() => {
    if (!open) return;
    if (module) {
      setTitle(module.title); setDescription(module.description);
      setCoverImage(module.coverImage || ""); setIsPublished(module.isPublished);
      setReleaseType(module.releaseType || "released");
      setReleaseDays(module.releaseDays || 7); setReleaseDate(module.releaseDate || "");
    } else {
      resetForm();
    }
    try {
      const saved = localStorage.getItem(draftKey);
      if (saved) {
        const d = JSON.parse(saved) as Record<string, unknown>;
        setTitle((d.title as string) ?? "");
        setDescription((d.description as string) ?? "");
        setCoverImage((d.coverImage as string) ?? "");
        setIsPublished((d.isPublished as boolean) ?? true);
        setReleaseType((d.releaseType as ReleaseType) ?? "released");
        setReleaseDays((d.releaseDays as number) ?? 7);
        setReleaseDate((d.releaseDate as string) ?? "");
        toast.info("Rascunho restaurado automaticamente.", { duration: 3000 });
      }
    } catch { /* ignore */ }
  }, [open, module]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return;
    try { localStorage.setItem(draftKey, JSON.stringify({ title, description, coverImage, isPublished, releaseType, releaseDays, releaseDate })); } catch { /* ignore */ }
  }, [title, description, coverImage, isPublished, releaseType, releaseDays, releaseDate, open]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSave = () => {
    clearDraft();
    onSave({
      title, description, coverImage, isPublished, releaseType,
      releaseDays: releaseType === "days_after" ? releaseDays : undefined,
      releaseDate: releaseType === "specific_date" ? releaseDate : undefined,
    });
    onOpenChange(false);
  };

  const handleDiscard = () => { clearDraft(); resetForm(); onOpenChange(false); };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto" onInteractOutside={(e) => e.preventDefault()} onEscapeKeyDown={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle className="font-display">
            {module ? "Editar Módulo" : "Novo Módulo"}
          </DialogTitle>
          <DialogDescription>
            Configure o nome, capa e liberação do módulo.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid gap-2">
            <Label>Nome do Módulo</Label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex: Introdução ao Firebase"
            />
          </div>

          <div className="grid gap-2">
            <Label>Descrição</Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Breve descrição do módulo..."
              rows={3}
            />
          </div>

          <div className="grid gap-2">
            <Label>Capa do Módulo</Label>
            <div className="flex gap-3">
              <Input
                value={coverImage}
                onChange={(e) => setCoverImage(e.target.value)}
                placeholder="URL da imagem ou faça upload"
                className="flex-1"
              />
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFileUpload}
              />
              <Button
                variant="outline"
                size="icon"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
              >
                {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              </Button>
            </div>
            {coverImage ? (
              <div className="aspect-video rounded-lg overflow-hidden border border-border">
                <img
                  src={coverImage}
                  alt="Cover preview"
                  className="w-full h-full object-cover"
                />
              </div>
            ) : (
              <div className="aspect-video rounded-lg border border-dashed border-border bg-muted flex items-center justify-center">
                <div className="text-center">
                  <ImageIcon className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                  <p className="text-sm text-muted-foreground">Nenhuma capa selecionada</p>
                </div>
              </div>
            )}
          </div>

          {/* Release Configuration */}
          <div className="space-y-3 p-4 rounded-lg border border-border bg-muted/30">
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-primary" />
              <Label className="font-medium">Configuração de Liberação</Label>
            </div>
            
            <Select value={releaseType} onValueChange={(v) => setReleaseType(v as ReleaseType)}>
              <SelectTrigger>
                <SelectValue placeholder="Tipo de liberação" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="released">
                  <div className="flex items-center gap-2">
                    <div className="h-2 w-2 rounded-full bg-success" />
                    Liberado Imediatamente
                  </div>
                </SelectItem>
                <SelectItem value="days_after">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4" />
                    Liberar após X dias
                  </div>
                </SelectItem>
                <SelectItem value="specific_date">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4" />
                    Liberar em data específica
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>

            {releaseType === "days_after" && (
              <div className="flex items-center gap-2">
                <Label className="text-sm whitespace-nowrap">Liberar após</Label>
                <Input
                  type="number"
                  min={1}
                  value={releaseDays}
                  onChange={(e) => setReleaseDays(parseInt(e.target.value) || 1)}
                  className="w-20"
                />
                <span className="text-sm text-muted-foreground">dias da compra</span>
              </div>
            )}

            {releaseType === "specific_date" && (
              <div className="grid gap-2">
                <Label className="text-sm">Data de liberação</Label>
                <Input
                  type="date"
                  value={releaseDate}
                  onChange={(e) => setReleaseDate(e.target.value)}
                />
              </div>
            )}
          </div>

          <div className="flex items-center justify-between">
            <Label>Publicar módulo</Label>
            <Switch checked={isPublished} onCheckedChange={setIsPublished} />
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={handleDiscard}>Descartar</Button>
          <Button onClick={handleSave} disabled={!title.trim()}>
            {module ? "Salvar" : "Criar Módulo"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
