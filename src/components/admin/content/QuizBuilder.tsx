import { useState, useEffect } from "react";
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
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Plus,
  Trash2,
  Brain,
  Sparkles,
  Check,
  GripVertical,
} from "lucide-react";
import { Quiz, QuizQuestion } from "./ModuleModal";
import { toast } from "sonner";

interface QuizBuilderProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  quiz: Quiz | null;
  onSave: (quiz: Quiz) => void;
  lessonTitle: string;
  productId: string;
}

export function QuizBuilder({
  open,
  onOpenChange,
  quiz,
  onSave,
  lessonTitle,
  productId,
}: QuizBuilderProps) {
  const [title, setTitle] = useState("");
  const [passingScore, setPassingScore] = useState(70);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [isGeneratingWithAI, setIsGeneratingWithAI] = useState(false);

  useEffect(() => {
    if (open) {
      if (quiz) {
        setTitle(quiz.title);
        setPassingScore(quiz.passingScore);
        setQuestions(quiz.questions);
      } else {
        setTitle(`Quiz - ${lessonTitle}`);
        setPassingScore(70);
        setQuestions([]);
      }
    }
  }, [open, quiz, lessonTitle]);

  const handleAddQuestion = () => {
    const newQuestion: QuizQuestion = {
      id: `q_${Date.now()}`,
      question: "",
      options: ["", "", "", ""],
      correctAnswer: 0,
      explanation: "",
    };
    setQuestions([...questions, newQuestion]);
  };

  const handleUpdateQuestion = (id: string, field: keyof QuizQuestion, value: any) => {
    setQuestions(questions.map(q => q.id === id ? { ...q, [field]: value } : q));
  };

  const handleUpdateOption = (questionId: string, optionIndex: number, value: string) => {
    setQuestions(questions.map(q => {
      if (q.id === questionId) {
        const newOptions = [...q.options];
        newOptions[optionIndex] = value;
        return { ...q, options: newOptions };
      }
      return q;
    }));
  };

  const handleRemoveQuestion = (id: string) => {
    setQuestions(questions.filter(q => q.id !== id));
  };

  const handleGenerateWithAI = async () => {
    setIsGeneratingWithAI(true);

    try {
      const { default: api } = await import("@/lib/api/client");
      const { data } = await api.post("/agents/generate-quiz", {
        lessonTitle,
        productId,
        count: 3,
      });

      const generatedQuestions: QuizQuestion[] = (data.questions || []).map((q: any, i: number) => ({
        id: `q_${Date.now()}_${i}`,
        question: q.question,
        options: q.options,
        correctAnswer: q.correctAnswer,
        explanation: q.explanation || "",
      }));

      if (generatedQuestions.length > 0) {
        setQuestions(prev => [...prev, ...generatedQuestions]);
        toast.success(`${generatedQuestions.length} perguntas geradas com IA!`);
      } else {
        toast.error("Nenhuma pergunta foi gerada. Tente novamente.");
      }
    } catch {
      toast.error("Erro ao gerar perguntas com IA. Tente adicionar manualmente.");
    } finally {
      setIsGeneratingWithAI(false);
    }
  };

  const handleSave = () => {
    if (questions.length === 0) {
      toast.error("Adicione pelo menos uma pergunta!");
      return;
    }

    const validQuestions = questions.filter(q => 
      q.question.trim() && 
      q.options.every(opt => opt.trim())
    );

    if (validQuestions.length === 0) {
      toast.error("Preencha todas as perguntas e opções!");
      return;
    }

    onSave({
      id: quiz?.id || `quiz_${Date.now()}`,
      title,
      questions: validQuestions,
      passingScore,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl max-h-[90vh] overflow-y-auto mx-4">
        <DialogHeader>
          <DialogTitle className="font-display flex items-center gap-2">
            <Brain className="h-5 w-5 text-primary" />
            Construtor de Quiz
          </DialogTitle>
          <DialogDescription>
            Crie perguntas e configure a nota mínima do quiz.
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="max-h-[calc(90vh-180px)] pr-4">
          <div className="space-y-6">
            {/* Quiz Settings */}
            <div className="grid gap-4 md:grid-cols-2">
              <div className="grid gap-2">
                <Label>Título do Quiz</Label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex: Quiz - Introdução ao Firebase"
                />
              </div>
              <div className="grid gap-2">
                <Label>Nota Mínima para Aprovação (%)</Label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={passingScore}
                  onChange={(e) => setPassingScore(Number(e.target.value))}
                />
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-3">
              <Button variant="outline" className="gap-2" onClick={handleAddQuestion}>
                <Plus className="h-4 w-4" />
                Adicionar Pergunta
              </Button>
              <Button
                variant="outline"
                className="gap-2"
                onClick={handleGenerateWithAI}
                disabled={isGeneratingWithAI}
              >
                <Sparkles className="h-4 w-4" />
                {isGeneratingWithAI ? "Gerando..." : "Gerar com IA"}
              </Button>
            </div>

            {/* Questions */}
            <div className="space-y-4">
              {questions.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <Brain className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>Nenhuma pergunta adicionada</p>
                  <p className="text-sm">Adicione manualmente ou gere com IA</p>
                </div>
              ) : (
                questions.map((question, index) => (
                  <Card key={question.id} className="border-border">
                    <CardContent className="pt-4">
                      <div className="flex items-start gap-3">
                        <div className="flex items-center gap-2 pt-2">
                          <GripVertical className="h-4 w-4 text-muted-foreground cursor-grab" />
                          <Badge variant="secondary">{index + 1}</Badge>
                        </div>
                        <div className="flex-1 space-y-4">
                          <div className="grid gap-2">
                            <Label>Pergunta</Label>
                            <Textarea
                              value={question.question}
                              onChange={(e) => handleUpdateQuestion(question.id, "question", e.target.value)}
                              placeholder="Digite a pergunta..."
                              rows={2}
                            />
                          </div>

                          <div className="grid gap-3">
                            <Label>Opções (clique para marcar a correta)</Label>
                            {question.options.map((option, optIndex) => (
                              <div key={optIndex} className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleUpdateQuestion(question.id, "correctAnswer", optIndex)}
                                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                                    question.correctAnswer === optIndex
                                      ? "border-success bg-success text-success-foreground"
                                      : "border-muted-foreground/30 hover:border-muted-foreground/50"
                                  }`}
                                >
                                  {question.correctAnswer === optIndex && (
                                    <Check className="h-3 w-3" />
                                  )}
                                </button>
                                <Input
                                  value={option}
                                  onChange={(e) => handleUpdateOption(question.id, optIndex, e.target.value)}
                                  placeholder={`Opção ${optIndex + 1}`}
                                  className="flex-1"
                                />
                              </div>
                            ))}
                          </div>

                          <div className="grid gap-2">
                            <Label className="text-muted-foreground">Explicação (opcional)</Label>
                            <Input
                              value={question.explanation || ""}
                              onChange={(e) => handleUpdateQuestion(question.id, "explanation", e.target.value)}
                              placeholder="Por que essa é a resposta correta..."
                            />
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-destructive shrink-0"
                          onClick={() => handleRemoveQuestion(question.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          </div>
        </ScrollArea>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={handleSave} disabled={questions.length === 0}>
            Salvar Quiz
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
