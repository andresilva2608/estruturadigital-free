import { useState, useEffect } from "react";
import { Loader2, Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { useCompanyProfile, useUpdateCompanyProfile } from "@/hooks/useCompanyProfile";

interface CompanyProfileModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  companyId?: string;
}

const planLabels: Record<string, string> = {
  starter: "Starter",
  pro: "Pro",
  enterprise: "Enterprise",
};

// Plan limits are read from the company's `limits` field returned by the API

export function CompanyProfileModal({ open, onOpenChange, companyId }: CompanyProfileModalProps) {
  const { data: company, isLoading } = useCompanyProfile(companyId);
  const updateCompany = useUpdateCompanyProfile();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");

  useEffect(() => {
    if (company) {
      setName(company.name || "");
      setEmail(company.email || "");
      setPhone(company.phone || "");
    }
  }, [company]);

  const handleSave = () => {
    if (!companyId) return;
    updateCompany.mutate(
      { id: companyId, data: { name, email, phone } },
      { onSuccess: () => onOpenChange(false) }
    );
  };

  // Use limits from the company object returned by the API
  const limits = company?.limits;
  const maxProducts = limits?.maxProducts ?? -1;
  const maxCustomers = limits?.maxCustomers ?? -1;
  const maxStorage = limits?.maxStorage ?? -1;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-primary" />
            Dados da Empresa
          </DialogTitle>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : (
          <div className="space-y-4 py-2">
            <div className="flex items-center justify-between">
              <Badge variant="secondary" className="text-xs">
                Plano {planLabels[company?.plan || "starter"]}
              </Badge>
              <span className="text-xs text-muted-foreground">
                Status: {company?.status === "active" ? "Ativo" : company?.status || "—"}
              </span>
            </div>

            <div className="space-y-2">
              <Label htmlFor="company-name">Nome da Empresa</Label>
              <Input
                id="company-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="company-email">E-mail</Label>
              <Input
                id="company-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="company-phone">Telefone</Label>
              <Input
                id="company-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>

            {limits && (
              <div className="rounded-lg bg-muted p-3 text-xs space-y-1">
                <p className="font-medium text-muted-foreground">Limites do plano:</p>
                <p>Produtos: {maxProducts === -1 ? "Ilimitado" : maxProducts}</p>
                <p>Clientes: {maxCustomers === -1 ? "Ilimitado" : maxCustomers.toLocaleString("pt-BR")}</p>
                <p>Armazenamento: {maxStorage === -1 ? "Ilimitado" : `${maxStorage} GB`}</p>
              </div>
            )}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={handleSave} disabled={updateCompany.isPending || isLoading}>
            {updateCompany.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
