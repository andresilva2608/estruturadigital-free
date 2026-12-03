import { useState, useEffect } from "react";
import { X, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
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
import { toast } from "sonner";
import { z } from "zod";
import { useProducts } from "@/hooks/useProducts";
import { Skeleton } from "@/components/ui/skeleton";

const customerSchema = z.object({
  cpf: z.string().min(14, "CPF inválido"),
  name: z.string().trim().min(1, "Nome é obrigatório").max(100, "Máximo 100 caracteres"),
  email: z.string().trim().email("Email inválido").max(255, "Máximo 255 caracteres"),
  phone: z.string().optional(),
  status: z.string(),
});

interface Customer {
  id: number;
  cpf: string;
  name: string;
  email: string;
  phone: string;
  avatar: string;
  products: string[];
  totalSpent: string;
  progress: number;
  engagement: string;
  status: string;
  firstAccess: string;
  lastAccess: string;
  password?: string;
}

interface CustomerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customer?: Customer | null;
  onSave: (customer: Partial<Customer>) => void;
}

export function CustomerModal({ open, onOpenChange, customer, onSave }: CustomerModalProps) {
  const { data: productsData, isLoading: productsLoading } = useProducts();
  const availableProducts = (productsData?.data || []).map((p: any) => ({
    id: p.id,
    name: p.name || p.title || p.id,
    price: p.price ? `R$ ${Number(p.price).toFixed(2).replace('.', ',')}` : "",
  }));
  const [formData, setFormData] = useState({
    cpf: "",
    name: "",
    email: "",
    phone: "",
    status: "active",
    password: "",
  });
  
  const [selectedProducts, setSelectedProducts] = useState<string[]>([]);

  // Atualiza o form quando o modal abre ou o cliente muda
  useEffect(() => {
    if (open) {
      if (customer) {
        setFormData({
          cpf: customer.cpf || "",
          name: customer.name || "",
          email: customer.email || "",
          phone: customer.phone || "",
          status: customer.status || "active",
          password: "",
        });
        setSelectedProducts(customer.products || []);
      } else {
        setFormData({
          cpf: "",
          name: "",
          email: "",
          phone: "",
          status: "active",
          password: "",
        });
        setSelectedProducts([]);
      }
    }
  }, [open, customer]);

  const handleProductToggle = (productId: string) => {
    setSelectedProducts(prev =>
      prev.includes(productId)
        ? prev.filter(p => p !== productId)
        : [...prev, productId]
    );
  };

  const formatCPF = (value: string) => {
    const numbers = value.replace(/\D/g, '');
    if (numbers.length <= 3) return numbers;
    if (numbers.length <= 6) return `${numbers.slice(0, 3)}.${numbers.slice(3)}`;
    if (numbers.length <= 9) return `${numbers.slice(0, 3)}.${numbers.slice(3, 6)}.${numbers.slice(6)}`;
    return `${numbers.slice(0, 3)}.${numbers.slice(3, 6)}.${numbers.slice(6, 9)}-${numbers.slice(9, 11)}`;
  };

  const handleCPFChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatCPF(e.target.value);
    setFormData({ ...formData, cpf: formatted });
  };

  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleSubmit = () => {
    const result = customerSchema.safeParse(formData);
    if (!result.success) {
      const fieldErrors: Record<string, string> = {};
      result.error.errors.forEach((err) => {
        if (err.path[0]) fieldErrors[err.path[0] as string] = err.message;
      });
      setErrors(fieldErrors);
      return;
    }
    // Senha é opcional na edição; só valida/envia se preenchida
    if (formData.password && formData.password.length < 8) {
      setErrors({ password: "Mínimo de 8 caracteres" });
      return;
    }
    setErrors({});

    onSave({
      ...customer,
      cpf: formData.cpf,
      name: formData.name,
      email: formData.email,
      phone: formData.phone,
      status: formData.status,
      products: selectedProducts,
      ...(formData.password ? { password: formData.password } : {}),
    });

    toast.success(customer ? "Cliente atualizado!" : "Cliente adicionado!");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">
            {customer ? "Editar Cliente" : "Adicionar Cliente"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Dados Básicos */}
          <div className="space-y-4">
            <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">
              Dados do Cliente
            </h3>
            
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="cpf">CPF *</Label>
                <Input
                  id="cpf"
                  value={formData.cpf}
                  onChange={(e) => { handleCPFChange(e); setErrors({ ...errors, cpf: "" }); }}
                  placeholder="000.000.000-00"
                  maxLength={14}
                  className={errors.cpf ? "border-destructive" : ""}
                />
                {errors.cpf && <p className="text-xs text-destructive">{errors.cpf}</p>}
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="name">Nome completo *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => { setFormData({ ...formData, name: e.target.value }); setErrors({ ...errors, name: "" }); }}
                  placeholder="João da Silva"
                  className={errors.name ? "border-destructive" : ""}
                />
                {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="email">Email *</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => { setFormData({ ...formData, email: e.target.value }); setErrors({ ...errors, email: "" }); }}
                  placeholder="joao@example.invalid"
                  className={errors.email ? "border-destructive" : ""}
                />
                {errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="phone">Telefone</Label>
                <Input
                  id="phone"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="(11) 99999-0000"
                />
              </div>
              
              {customer && (
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="password">Nova senha</Label>
                  <Input
                    id="password"
                    type="text"
                    autoComplete="new-password"
                    value={formData.password}
                    onChange={(e) => { setFormData({ ...formData, password: e.target.value }); setErrors({ ...errors, password: "" }); }}
                    placeholder="Deixe em branco para manter a senha atual"
                    className={errors.password ? "border-destructive" : ""}
                  />
                  {errors.password ? (
                    <p className="text-xs text-destructive">{errors.password}</p>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Preencha apenas se quiser redefinir a senha do cliente (mín. 8 caracteres).
                    </p>
                  )}
                </div>
              )}

              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="status">Status</Label>
                <Select
                  value={formData.status} 
                  onValueChange={(value) => setFormData({ ...formData, status: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Ativo</SelectItem>
                    <SelectItem value="inactive">Inativo</SelectItem>
                    <SelectItem value="blocked">Bloqueado</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {/* Atribuição de Produtos */}
          <div className="space-y-4">
            <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">
              Atribuir Produtos Manualmente
            </h3>
            <p className="text-xs text-muted-foreground">
              Selecione os produtos que este cliente terá acesso
            </p>

            <div className="space-y-2 rounded-lg border border-border p-4">
              {productsLoading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map(i => <Skeleton key={i} className="h-12 w-full" />)}
                </div>
              ) : availableProducts.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">Nenhum produto encontrado</p>
              ) : availableProducts.map((product: { id: string; name: string; price: string }) => (
                <div
                  key={product.id}
                  className="flex items-center justify-between rounded-lg p-3 hover:bg-muted/50 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <Checkbox
                      id={product.id}
                      checked={selectedProducts.includes(product.id)}
                      onCheckedChange={() => handleProductToggle(product.id)}
                    />
                    <div>
                      <Label htmlFor={product.id} className="cursor-pointer font-medium">
                        {product.name}
                      </Label>
                      <p className="text-xs text-muted-foreground font-mono">
                        ID: {product.id}
                      </p>
                    </div>
                  </div>
                  <span className="text-sm text-muted-foreground">{product.price}</span>
                </div>
              ))}
            </div>

            {selectedProducts.length > 0 && (
              <div className="flex flex-wrap gap-2">
                <span className="text-sm text-muted-foreground">Selecionados:</span>
                {selectedProducts.map((productId) => {
                  const prod = availableProducts.find((p: any) => p.id === productId);
                  return (
                    <Badge key={productId} variant="secondary" className="gap-1">
                      {prod?.name || productId}
                      <button
                        onClick={() => handleProductToggle(productId)}
                        className="ml-1 hover:text-destructive"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button 
            onClick={handleSubmit}
            className="bg-gradient-to-r from-primary to-secondary hover:opacity-90"
          >
            {customer ? "Salvar Alterações" : "Adicionar Cliente"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}