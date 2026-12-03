import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useCreateProduct } from "@/hooks/useProducts";
import { useProjects } from "@/hooks/useProjects";
import { useCompanyProfile } from "@/hooks/useCompanyProfile";
import { useAuth } from "@/contexts/AuthContext";
import { z } from "zod";

const productSchema = z.object({
  name: z.string().trim().min(1, "Nome é obrigatório").max(100, "Máximo 100 caracteres"),
  description: z.string().max(1000, "Máximo 1000 caracteres").optional(),
  type: z.enum(["course", "ebook", "community", "mentorship", "file", "EXTERNAL_APP"]),
  category: z.string().max(50, "Máximo 50 caracteres").optional(),
  price: z.number().min(0, "Preço não pode ser negativo"),
  billingType: z.enum(["one_time", "subscription"]),
  trialDays: z.number().min(0).optional(),
  showInShowcase: z.boolean(),
});

interface ProductModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ProductModal({ open, onOpenChange }: ProductModalProps) {
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    type: "course" as "course" | "ebook" | "community" | "mentorship" | "file" | "EXTERNAL_APP",
    category: "",
    price: 0,
    billingType: "one_time" as "one_time" | "subscription",
    trialDays: 0,
    showInShowcase: true,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const createProduct = useCreateProduct();
  const { data: projectsData } = useProjects();
  const { user } = useAuth();
  const { data: currentCompany } = useCompanyProfile(user?.companyId);

  const hasExternalAppFeature = (currentCompany as any)?.modules?.external_apps?.enabled === true;

  const handleSubmit = () => {
    const result = productSchema.safeParse(formData);
    if (!result.success) {
      const fieldErrors: Record<string, string> = {};
      result.error.errors.forEach((err) => {
        if (err.path[0]) fieldErrors[err.path[0] as string] = err.message;
      });
      setErrors(fieldErrors);
      return;
    }
    setErrors({});
    createProduct.mutate(result.data as any, {
      onSuccess: () => {
        onOpenChange(false);
        setFormData({
          name: "", description: "", type: "course", category: "",
          price: 0, billingType: "one_time", trialDays: 0, showInShowcase: true,
        });
      },
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[550px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">Novo Produto</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="grid gap-2">
            <Label htmlFor="prod-name">Nome do Produto *</Label>
            <Input
              id="prod-name"
              value={formData.name}
              onChange={(e) => { setFormData({ ...formData, name: e.target.value }); setErrors({ ...errors, name: "" }); }}
              placeholder="Ex: Curso de React Avançado"
              className={errors.name ? "border-destructive" : ""}
            />
            {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
          </div>

          <div className="grid gap-2">
            <Label htmlFor="prod-desc">Descrição</Label>
            <Textarea
              id="prod-desc"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Descreva o produto..."
              rows={3}
            />
            {errors.description && <p className="text-xs text-destructive">{errors.description}</p>}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label>Tipo</Label>
              <Select onValueChange={(v: any) => setFormData({ ...formData, type: v })} defaultValue={formData.type}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="course">Curso (aulas, módulos)</SelectItem>
                  <SelectItem value="ebook">E-book</SelectItem>
                  <SelectItem value="file">Arquivo / Download</SelectItem>
                  <SelectItem value="community">Comunidade</SelectItem>
                  <SelectItem value="mentorship">Mentoria</SelectItem>
                  {hasExternalAppFeature && <SelectItem value="EXTERNAL_APP">App Externo (SSO)</SelectItem>}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label>Categoria</Label>
              <Input
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                placeholder="Ex: Marketing Digital"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label>Preço (centavos)</Label>
              <Input
                type="number"
                value={formData.price}
                onChange={(e) => { setFormData({ ...formData, price: Number(e.target.value) }); setErrors({ ...errors, price: "" }); }}
                placeholder="29700"
                className={errors.price ? "border-destructive" : ""}
              />
              <p className="text-xs text-muted-foreground">
                {formData.price > 0 ? `R$ ${(formData.price / 100).toFixed(2).replace('.', ',')}` : 'Grátis'}
              </p>
              {errors.price && <p className="text-xs text-destructive">{errors.price}</p>}
            </div>

            <div className="grid gap-2">
              <Label>Cobrança</Label>
              <Select value={formData.billingType} onValueChange={(v: typeof formData.billingType) => setFormData({ ...formData, billingType: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="one_time">Pagamento único</SelectItem>
                  <SelectItem value="subscription">Assinatura</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border p-3">
            <div>
              <Label>Exibir na Vitrine</Label>
              <p className="text-xs text-muted-foreground">Mostrar na área do aluno</p>
            </div>
            <Switch
              checked={formData.showInShowcase}
              onCheckedChange={(checked) => setFormData({ ...formData, showInShowcase: checked })}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={handleSubmit} disabled={createProduct.isPending}>
            {createProduct.isPending ? "Criando..." : "Criar Produto"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
