import { useState, useEffect, useRef } from "react";
import {
  User,
  Mail,
  Phone,
  FileText,
  Camera,
  Edit,
  Save,
  Package,
  CreditCard,
  RefreshCw,
  Bell,
  Lock,
  Eye,
  EyeOff,
  Loader2,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useStudentProfile, useUpdateStudentProfile, useStudentPurchases, useStudentSubscriptions } from "@/hooks/useStudent";
import { authApi } from "@/lib/api/auth";
import { uploadsApi } from "@/lib/api/uploads";
import { disablePush, enablePush, isPushSubscribed, isPushSupported } from "@/lib/web-push";

interface ProfileFormData {
  name: string;
  email: string;
  phone: string;
  cpf: string;
}

const TABS = [
  { value: "personal", icon: User, label: "Perfil" },
  { value: "purchases", icon: CreditCard, label: "Compras" },
  { value: "subscriptions", icon: RefreshCw, label: "Assinaturas" },
  { value: "settings", icon: Lock, label: "Segurança" },
];

function ProfileSkeleton() {
  return (
    <div className="px-4 py-6 space-y-4">
      <Skeleton className="h-7 w-40 rounded-lg" />
      <Skeleton className="h-20 w-full rounded-2xl" />
      <Skeleton className="h-12 w-full rounded-xl" />
      <Skeleton className="h-48 w-full rounded-2xl" />
    </div>
  );
}

export default function StudentProfile() {
  const { data: profile, isLoading, refetch: fetchProfile } = useStudentProfile();
  const creatingPassword = profile?.hasPassword === false;
  const updateProfile = useUpdateStudentProfile();
  const { data: purchasesRes } = useStudentPurchases();
  const { data: subscriptionsRes } = useStudentSubscriptions();
  const purchases = purchasesRes?.data || [];
  const subscriptions = subscriptionsRes?.data || [];
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [emailNotif, setEmailNotif] = useState(true);
  const [pushNotif, setPushNotif] = useState(true);
  const [devicePushOn, setDevicePushOn] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);

  const [activeTab, setActiveTab] = useState("personal");
  const [isEditing, setIsEditing] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordData, setPasswordData] = useState({ current: "", new: "", confirm: "" });
  const [passwordErrors, setPasswordErrors] = useState<Record<string, string>>({});
  const [formData, setFormData] = useState<ProfileFormData>({
    name: "",
    email: "",
    phone: "",
    cpf: "",
  });

  useEffect(() => {
    if (profile) {
      setFormData({
        name: profile.name || "",
        email: profile.email || "",
        phone: profile.phone || "",
        cpf: (profile.metadata?.cpf as string) || "",
      });
      const prefs = (profile as { notificationPrefs?: { email?: boolean; push?: boolean } }).notificationPrefs;
      if (prefs) {
        setEmailNotif(prefs.email !== false);
        setPushNotif(prefs.push !== false);
      }
    }
  }, [profile]);

  useEffect(() => {
    if (!isPushSupported()) return;
    isPushSubscribed().then(setDevicePushOn);
  }, []);

  const handlePushToggle = async (checked: boolean) => {
    setPushBusy(true);
    try {
      if (checked) {
        const result = await enablePush();
        if (!result.ok) {
          if (result.reason === 'denied') toast.error('Permissão bloqueada. Libere as notificações nas configurações do navegador ou celular.');
          else if (result.reason === 'unsupported') toast.error('Neste iPhone, instale o app na Tela de Início para ativar notificações.');
          else toast.error('Não foi possível ativar as notificações neste aparelho.');
          return;
        }
        setPushNotif(true);
        setDevicePushOn(true);
        toast.success('Notificações ativadas neste aparelho!');
      } else {
        // Primeiro bloqueia a conta no servidor; mesmo que o navegador falhe ao
        // remover a assinatura local, nenhuma campanha volta a usar o aparelho.
        await updateProfile.mutateAsync({ notificationPrefs: { email: emailNotif, push: false } });
        await disablePush();
        setPushNotif(false);
        setDevicePushOn(false);
      }
    } finally {
      setPushBusy(false);
    }
  };

  const handleAvatarPick = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Envie uma imagem (JPG ou PNG).");
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      toast.error("A imagem deve ter no máximo 3 MB.");
      return;
    }
    setAvatarUploading(true);
    try {
      const uploaded = await uploadsApi.uploadFile(file, "avatar");
      updateProfile.mutate({ avatar: uploaded.downloadUrl });
    } catch {
      toast.error("Não foi possível enviar a foto.");
    } finally {
      setAvatarUploading(false);
    }
  };

  const handleSave = () => {
    updateProfile.mutate(
      { name: formData.name, phone: formData.phone },
      { onSuccess: () => setIsEditing(false) }
    );
  };

  const getInitials = (name: string) =>
    name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2);

  if (isLoading) return <ProfileSkeleton />;

  return (
    <div className="min-h-screen pb-28 px-4 max-w-2xl mx-auto">
      {/* Page Header */}
      <div className="pt-6 pb-5">
        <h1 className="text-2xl font-bold text-foreground">Meu Perfil</h1>
        <p className="text-muted-foreground text-sm mt-0.5">
          Gerencie suas informações e configurações
        </p>
      </div>

      {/* Compact Profile Card */}
      <div className="bg-card rounded-2xl p-4 flex items-center gap-3 mb-5 border border-border/60">
        <div className="relative flex-shrink-0">
          <Avatar className="h-14 w-14">
            <AvatarImage src={profile?.avatar} />
            <AvatarFallback className="text-base font-bold bg-primary/20 text-primary">
              {getInitials(formData.name || "U")}
            </AvatarFallback>
          </Avatar>
          {isEditing && (
            <>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleAvatarPick(e.target.files?.[0])}
              />
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                disabled={avatarUploading}
                className="absolute -bottom-0.5 -right-0.5 h-5 w-5 bg-muted rounded-full flex items-center justify-center border-2 border-background touch-manipulation active:opacity-70 disabled:opacity-50"
              >
                {avatarUploading ? (
                  <Loader2 className="h-2.5 w-2.5 animate-spin" />
                ) : (
                  <Camera className="h-2.5 w-2.5 text-foreground" />
                )}
              </button>
            </>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-foreground font-semibold text-base leading-tight truncate">
            {formData.name || "Usuário"}
          </h3>
          <p className="text-muted-foreground text-xs mt-0.5 truncate">{formData.email}</p>
          <span className="inline-block mt-1.5 px-2 py-0.5 bg-primary/15 text-primary text-[10px] font-bold rounded-full border border-primary/30 tracking-widest uppercase">
            Membro
          </span>
        </div>
      </div>

      {/* Segmented Control */}
      <div className="bg-muted/40 rounded-xl p-1 flex gap-0.5 mb-5 border border-border/50">
        {TABS.map((tab) => (
          <button
            key={tab.value}
            onClick={() => setActiveTab(tab.value)}
            className={cn(
              "flex-1 flex flex-col items-center justify-center gap-0.5 py-2 px-1 rounded-lg",
              "text-[10px] font-semibold tracking-wide transition-all duration-200",
              "touch-manipulation active:scale-95",
              activeTab === tab.value
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground"
            )}
          >
            <tab.icon className="h-4 w-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* ── TAB: Personal ── */}
      {activeTab === "personal" && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-semibold text-muted-foreground tracking-widest uppercase">
              Dados Pessoais
            </span>
            <button
              onClick={isEditing ? handleSave : () => setIsEditing(true)}
              disabled={updateProfile.isPending}
              className={cn(
                "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold",
                "transition-all touch-manipulation active:scale-95 disabled:opacity-50",
                isEditing
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted border border-border text-foreground"
              )}
            >
              {updateProfile.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : isEditing ? (
                <>
                  <Save className="h-3.5 w-3.5" />
                  Salvar
                </>
              ) : (
                <>
                  <Edit className="h-3.5 w-3.5" />
                  Editar
                </>
              )}
            </button>
          </div>

          <div className="bg-card rounded-2xl border border-border/60 overflow-hidden divide-y divide-border/60">
            {/* Name */}
            <div className="px-4 py-3.5">
              <label className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold block mb-1.5">
                Nome Completo
              </label>
              <div className="flex items-center gap-2.5">
                <User className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                <input
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  disabled={!isEditing}
                  placeholder="Seu nome completo"
                  className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground border-none outline-none disabled:opacity-60"
                />
              </div>
            </div>

            {/* Email */}
            <div className="px-4 py-3.5">
              <label className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold block mb-1.5">
                E-mail
              </label>
              <div className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                <input
                  value={formData.email}
                  type="email"
                  disabled
                  className="flex-1 bg-transparent text-sm text-foreground opacity-60 border-none outline-none"
                />
              </div>
            </div>

            {/* Phone */}
            <div className="px-4 py-3.5">
              <label className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold block mb-1.5">
                Telefone
              </label>
              <div className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                <input
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  disabled={!isEditing}
                  placeholder="(00) 00000-0000"
                  className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground border-none outline-none disabled:opacity-60"
                />
              </div>
            </div>

            {/* CPF */}
            <div className="px-4 py-3.5">
              <label className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold block mb-1.5">
                CPF
              </label>
              <div className="flex items-center gap-2.5">
                <FileText className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                <input
                  value={formData.cpf}
                  disabled
                  className="flex-1 bg-transparent text-sm text-foreground opacity-60 border-none outline-none"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── TAB: Purchases ── */}
      {activeTab === "purchases" && (
        <div>
          <span className="text-[11px] font-semibold text-muted-foreground tracking-widest uppercase block mb-3">
            Histórico de Compras
          </span>
          {purchases.length === 0 ? (
            <div className="bg-card rounded-2xl border border-border/60 p-8 flex flex-col items-center text-center">
              <div className="h-14 w-14 rounded-2xl bg-muted flex items-center justify-center mb-3">
                <Package className="h-7 w-7 text-muted-foreground" />
              </div>
              <p className="text-foreground font-medium text-sm">Nenhuma compra encontrada</p>
              <p className="text-muted-foreground text-xs mt-1">Suas compras aparecerão aqui</p>
            </div>
          ) : (
            <div className="bg-card rounded-2xl border border-border/60 divide-y divide-border/60 overflow-hidden">
              {purchases.map((p) => (
                <div key={p.id} className="px-4 py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{p.productName}</p>
                    <p className="text-xs text-muted-foreground">
                      {p.createdAt ? new Date(p.createdAt).toLocaleDateString("pt-BR") : ""} · {p.status}
                    </p>
                  </div>
                  <span className="text-sm font-semibold shrink-0">
                    {Number(p.amount || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── TAB: Subscriptions ── */}
      {activeTab === "subscriptions" && (
        <div>
          <span className="text-[11px] font-semibold text-muted-foreground tracking-widest uppercase block mb-3">
            Assinaturas Ativas
          </span>
          {subscriptions.length === 0 ? (
          <div className="bg-card rounded-2xl border border-border/60 p-8 flex flex-col items-center text-center">
            <div className="h-14 w-14 rounded-2xl bg-muted flex items-center justify-center mb-3">
              <RefreshCw className="h-7 w-7 text-muted-foreground" />
            </div>
            <p className="text-foreground font-medium text-sm">Sem assinaturas ativas</p>
            <p className="text-muted-foreground text-xs mt-1">Suas assinaturas aparecerão aqui</p>
          </div>
          ) : (
            <div className="bg-card rounded-2xl border border-border/60 divide-y divide-border/60 overflow-hidden">
              {subscriptions.map((s) => (
                <div key={s.id} className="px-4 py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{s.productName}</p>
                    <p className="text-xs text-muted-foreground">
                      {s.period || "recorrente"} · {s.status}
                    </p>
                  </div>
                  <span className="text-sm font-semibold shrink-0">
                    {Number(s.amount || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── TAB: Security ── */}
      {activeTab === "settings" && (
        <div className="space-y-5">
          {/* Password */}
          <div>
            <span className="text-[11px] font-semibold text-muted-foreground tracking-widest uppercase block mb-3">
              {creatingPassword ? "Criar senha" : "Alterar senha"}
            </span>
            <div className="bg-card rounded-2xl border border-border/60 overflow-hidden divide-y divide-border/60">
              {!creatingPassword && <div className="px-4 py-3.5">
                <label className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold block mb-1.5">
                  Senha Atual
                </label>
                <div className="flex items-center gap-2.5">
                  <Lock className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                  <input
                    type={showPassword ? "text" : "password"}
                    value={passwordData.current}
                    onChange={(e) => setPasswordData({ ...passwordData, current: e.target.value })}
                    placeholder="Digite sua senha atual"
                    className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground border-none outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="text-muted-foreground touch-manipulation active:opacity-70 p-1"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {passwordErrors.current && (
                  <p className="text-xs text-destructive mt-1.5">{passwordErrors.current}</p>
                )}
              </div>}

              {/* New Password */}
              <div className="px-4 py-3.5">
                <label className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold block mb-1.5">
                  Nova Senha
                </label>
                <div className="flex items-center gap-2.5">
                  <Lock className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                  <input
                    type={showPassword ? "text" : "password"}
                    value={passwordData.new}
                    onChange={(e) => setPasswordData({ ...passwordData, new: e.target.value })}
                    placeholder="Mínimo de 8 caracteres"
                    className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground border-none outline-none"
                  />
                </div>
                {passwordErrors.new && (
                  <p className="text-xs text-destructive mt-1.5">{passwordErrors.new}</p>
                )}
              </div>

              {/* Confirm Password */}
              <div className="px-4 py-3.5">
                <label className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold block mb-1.5">
                  Confirmar Senha
                </label>
                <div className="flex items-center gap-2.5">
                  <Lock className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                  <input
                    type={showPassword ? "text" : "password"}
                    value={passwordData.confirm}
                    onChange={(e) => setPasswordData({ ...passwordData, confirm: e.target.value })}
                    placeholder="Repita a nova senha"
                    className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground border-none outline-none"
                  />
                </div>
                {passwordErrors.confirm && (
                  <p className="text-xs text-destructive mt-1.5">{passwordErrors.confirm}</p>
                )}
              </div>
            </div>

            <button
              disabled={passwordLoading}
              onClick={async () => {
                const errs: Record<string, string> = {};
                if (!creatingPassword && !passwordData.current) errs.current = "Obrigatório";
                if (passwordData.new.length < 8) errs.new = "Mínimo de 8 caracteres";
                if (passwordData.new !== passwordData.confirm)
                  errs.confirm = "As senhas não coincidem";
                setPasswordErrors(errs);
                if (Object.keys(errs).length > 0) return;
                setPasswordLoading(true);
                try {
                  await authApi.changePassword({
                    currentPassword: creatingPassword ? undefined : passwordData.current,
                    newPassword: passwordData.new,
                  });
                  await fetchProfile();
                  toast.success("Senha salva com sucesso!");
                  setPasswordData({ current: "", new: "", confirm: "" });
                } catch (err: any) {
                  toast.error(err?.response?.data?.error || "Erro ao alterar senha");
                } finally {
                  setPasswordLoading(false);
                }
              }}
              className={cn(
                "w-full mt-3 py-3.5 rounded-xl text-sm font-semibold flex items-center justify-center gap-2",
                "bg-primary text-primary-foreground transition-all touch-manipulation active:scale-[0.98] disabled:opacity-50"
              )}
            >
              {passwordLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {passwordLoading ? "Salvando…" : creatingPassword ? "Criar senha" : "Atualizar senha"}
            </button>
          </div>

          {/* Notifications */}
          <div>
            <span className="text-[11px] font-semibold text-muted-foreground tracking-widest uppercase block mb-3">
              Notificações
            </span>
            <div className="bg-card rounded-2xl border border-border/60 overflow-hidden divide-y divide-border/60">
              <div className="flex items-center justify-between px-4 py-3.5">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-xl bg-primary/15 flex items-center justify-center flex-shrink-0">
                    <Bell className="h-4 w-4 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">Notificações por E-mail</p>
                    <p className="text-xs text-muted-foreground">Atualizações sobre seus cursos</p>
                  </div>
                </div>
                <Switch
                  checked={emailNotif}
                  onCheckedChange={(checked) => {
                    setEmailNotif(checked);
                    updateProfile.mutate({ notificationPrefs: { email: checked, push: pushNotif } });
                  }}
                />
              </div>
              <div className="flex items-center justify-between px-4 py-3.5">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-xl bg-primary/15 flex items-center justify-center flex-shrink-0">
                    <Bell className="h-4 w-4 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">Notificações Push</p>
                    <p className="text-xs text-muted-foreground">
                      {devicePushOn && pushNotif ? 'Ativas neste aparelho' : 'Toque para autorizar neste aparelho'}
                    </p>
                  </div>
                </div>
                <Switch
                  checked={pushNotif && devicePushOn}
                  disabled={pushBusy}
                  onCheckedChange={(checked) => void handlePushToggle(checked)}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
