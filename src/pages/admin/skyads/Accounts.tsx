import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Wifi,
  WifiOff,
  Trash2,
  Loader2,
  Building2,
  ChevronDown,
  Check,
  ExternalLink,
  Facebook,
  RefreshCw,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  useSkyAdsAccounts,
  useDeleteSkyAdsAccount,
  useSkyAdsMetaBusinesses,
  useSkyAdsMetaDirectAccounts,
  useSkyAdsBusinessAdAccounts,
  useConnectSelectedAccounts,
  useSyncSkyAdsAccount,
} from "@/hooks/useSkyAds";
import { skyadsApi } from "@/lib/api/skyads";
import { toast } from "sonner";

interface SelectedAccount {
  accountId: string;
  name: string;
  businessId?: string;
  currency?: string;
  timezone?: string;
}

// Sub-component: list ad accounts for a specific BM
function BMAdAccounts({
  businessId,
  selected,
  onToggle,
}: {
  businessId: string;
  selected: Map<string, SelectedAccount>;
  onToggle: (acc: SelectedAccount) => void;
}) {
  const { data, isLoading } = useSkyAdsBusinessAdAccounts(businessId);
  const accounts = data?.data || [];

  if (isLoading) return <Loader2 className="h-4 w-4 animate-spin mx-auto my-2 text-muted-foreground" />;
  if (accounts.length === 0) return <p className="text-sm text-muted-foreground py-2">Nenhuma conta de anúncio encontrada neste BM.</p>;

  return (
    <div className="space-y-2">
      {accounts.map((acc: any) => {
        const key = acc.accountId;
        const isSelected = selected.has(key);
        return (
          <label
            key={key}
            className="flex items-center gap-3 p-3 rounded-lg border border-border bg-background hover:bg-muted/50 cursor-pointer transition-colors"
          >
            <Checkbox
              checked={isSelected}
              onCheckedChange={() =>
                onToggle({
                  accountId: acc.accountId,
                  name: acc.name,
                  businessId,
                  currency: acc.currency,
                  timezone: acc.timezone,
                })
              }
            />
            <div className="flex-1 min-w-0">
              <p className="font-medium text-sm truncate">{acc.name}</p>
              <p className="text-xs text-muted-foreground">ID: {acc.accountId}</p>
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span>{acc.currency}</span>
              <Badge variant={acc.accountStatus === 1 ? "default" : "destructive"} className="text-[10px]">
                {acc.accountStatus === 1 ? "Ativo" : "Inativo"}
              </Badge>
            </div>
          </label>
        );
      })}
    </div>
  );
}

export default function EstruturaDigitalAdsAccounts() {
  const [searchParams, setSearchParams] = useSearchParams();
  const justConnected = searchParams.get("connected") === "1";
  const oauthError = searchParams.get("error");

  const [showDiscovery, setShowDiscovery] = useState(justConnected);
  const [selected, setSelected] = useState<Map<string, SelectedAccount>>(new Map());
  const [connectingOAuth, setConnectingOAuth] = useState(false);

  const { data: accountsData, isLoading } = useSkyAdsAccounts();
  const deleteAccount = useDeleteSkyAdsAccount();
  const syncAccount = useSyncSkyAdsAccount();
  const connectSelected = useConnectSelectedAccounts();

  const { data: businessesData, isLoading: loadingBMs } = useSkyAdsMetaBusinesses(showDiscovery);
  const { data: directAccountsData, isLoading: loadingDirect } = useSkyAdsMetaDirectAccounts(showDiscovery);

  const accounts = accountsData?.data || [];
  const businesses = businessesData?.data || [];
  const directAccounts = directAccountsData?.data || [];

  // Show error toast if OAuth failed
  useEffect(() => {
    if (oauthError) {
      toast.error(`Erro na conexão: ${oauthError}`);
      setSearchParams({}, { replace: true });
    }
  }, [oauthError, setSearchParams]);

  // Clean connected param after loading discovery
  useEffect(() => {
    if (justConnected) {
      setSearchParams({}, { replace: true });
    }
  }, [justConnected, setSearchParams]);

  const handleConnectOAuth = async () => {
    setConnectingOAuth(true);
    try {
      const { url } = await skyadsApi.getMetaAuthUrl();
      if (url) {
        window.location.href = url;
      } else {
        toast.error("Não foi possível gerar o link de autenticação.");
        setConnectingOAuth(false);
      }
    } catch (error) {
      const message = (error as { response?: { data?: { error?: string } } }).response?.data?.error;
      toast.error(message || "Erro ao iniciar conexão com Meta.");
      setConnectingOAuth(false);
    }
  };

  const toggleAccount = (acc: SelectedAccount) => {
    setSelected((prev) => {
      const next = new Map(prev);
      if (next.has(acc.accountId)) {
        next.delete(acc.accountId);
      } else {
        next.set(acc.accountId, acc);
      }
      return next;
    });
  };

  const handleConnectSelected = () => {
    if (selected.size === 0) return;
    connectSelected.mutate(Array.from(selected.values()), {
      onSuccess: () => {
        setSelected(new Map());
        setShowDiscovery(false);
      },
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold">Contas Meta Ads</h1>
          <p className="text-muted-foreground">Conecte e gerencie suas contas de anúncio via Facebook Login.</p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          {accounts.length > 0 && !showDiscovery && (
            <Button variant="outline" className="gap-2" onClick={() => setShowDiscovery(true)}>
              <RefreshCw className="h-4 w-4" />
              Descobrir mais contas
            </Button>
          )}
          <Button className="gap-2" onClick={handleConnectOAuth} disabled={connectingOAuth}>
            {connectingOAuth ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Facebook className="h-4 w-4" />
            )}
            {connectingOAuth ? "Redirecionando..." : "Conectar com Meta Ads"}
          </Button>
        </div>
      </motion.div>

      {/* Discovery Panel */}
      {showDiscovery && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <Card className="border-primary/30 bg-primary/5">
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold flex items-center gap-2">
                    <Building2 className="h-5 w-5 text-primary" />
                    Selecionar Contas de Anúncio
                  </h2>
                  <p className="text-sm text-muted-foreground mt-1">
                    Escolha as contas que deseja conectar ao Estrutura Digital Ads.
                  </p>
                </div>
                {selected.size > 0 && (
                  <Button onClick={handleConnectSelected} disabled={connectSelected.isPending} className="gap-2">
                    {connectSelected.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Check className="h-4 w-4" />
                    )}
                    Conectar {selected.size} conta{selected.size > 1 ? "s" : ""}
                  </Button>
                )}
              </div>

              {(loadingBMs || loadingDirect) ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                  <span className="ml-2 text-muted-foreground">Carregando contas do Meta...</span>
                </div>
              ) : businesses.length === 0 && directAccounts.length === 0 ? (
                <div className="text-center py-8">
                  <WifiOff className="h-12 w-12 text-muted-foreground mx-auto mb-3 opacity-50" />
                  <p className="text-muted-foreground">
                    Nenhum Business Manager ou conta de anúncio encontrada.
                  </p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Verifique se sua conta Meta tem acesso a contas de anúncio.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {/* BMs with accordion */}
                  {businesses.length > 0 && (
                    <Accordion type="multiple" className="space-y-2">
                      {businesses.map((bm: any) => (
                        <AccordionItem key={bm.id} value={bm.id} className="border rounded-lg bg-background px-4">
                          <AccordionTrigger className="hover:no-underline py-3">
                            <div className="flex items-center gap-3">
                              <Building2 className="h-5 w-5 text-primary" />
                              <div className="text-left">
                                <p className="font-medium">{bm.name}</p>
                                <p className="text-xs text-muted-foreground">BM ID: {bm.id}</p>
                              </div>
                            </div>
                          </AccordionTrigger>
                          <AccordionContent className="pb-4">
                            <BMAdAccounts
                              businessId={bm.id}
                              selected={selected}
                              onToggle={toggleAccount}
                            />
                          </AccordionContent>
                        </AccordionItem>
                      ))}
                    </Accordion>
                  )}

                  {/* Direct accounts (fallback) */}
                  {directAccounts.length > 0 && (
                    <div>
                      <h3 className="text-sm font-medium text-muted-foreground mb-2">
                        Contas diretas (sem Business Manager)
                      </h3>
                      <div className="space-y-2">
                        {directAccounts.map((acc: any) => {
                          const isSelected = selected.has(acc.accountId);
                          return (
                            <label
                              key={acc.accountId}
                              className="flex items-center gap-3 p-3 rounded-lg border border-border bg-background hover:bg-muted/50 cursor-pointer transition-colors"
                            >
                              <Checkbox
                                checked={isSelected}
                                onCheckedChange={() =>
                                  toggleAccount({
                                    accountId: acc.accountId,
                                    name: acc.name,
                                    currency: acc.currency,
                                    timezone: acc.timezone,
                                  })
                                }
                              />
                              <div className="flex-1 min-w-0">
                                <p className="font-medium text-sm truncate">{acc.name}</p>
                                <p className="text-xs text-muted-foreground">ID: {acc.accountId}</p>
                              </div>
                              <span className="text-xs text-muted-foreground">{acc.currency}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-end pt-2">
                <Button variant="ghost" onClick={() => { setShowDiscovery(false); setSelected(new Map()); }}>
                  Fechar
                </Button>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Connected Accounts List */}
      {accounts.length === 0 && !showDiscovery ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-16 gap-4">
            <WifiOff className="h-16 w-16 text-muted-foreground opacity-50" />
            <h3 className="text-lg font-semibold">Nenhuma conta conectada</h3>
            <p className="text-muted-foreground text-center max-w-md">
              Clique em "Conectar com Meta Ads" para autenticar via Facebook e selecionar suas contas de anúncio.
            </p>
          </CardContent>
        </Card>
      ) : accounts.length > 0 && (
        <div className="grid gap-4">
          {accounts.map((account: any, index: number) => (
            <motion.div key={account.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.05 }}>
              <Card className="border-border bg-card hover:border-primary/30 transition-colors">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/20">
                        <Wifi className="h-6 w-6 text-primary" />
                      </div>
                      <div>
                        <h3 className="font-semibold">{account.name}</h3>
                        <p className="text-sm text-muted-foreground">
                          ID: {account.accountId}
                          {account.businessId && <span className="ml-2">· BM: {account.businessId}</span>}
                        </p>
                      </div>
                      <Badge className={
                        account.status === 'connected' || account.status === 'active'
                          ? 'bg-success/20 text-success'
                          : account.status === 'disconnected'
                          ? 'bg-muted text-muted-foreground'
                          : 'bg-destructive/20 text-destructive'
                      }>
                        {account.status === 'connected' || account.status === 'active' ? 'Conectado' : account.status === 'disconnected' ? 'Desconectado' : 'Erro'}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-muted-foreground">{account.currency} · {account.timezone}</span>
                      {account.lastSyncAt && (
                        <span className="text-xs text-muted-foreground">
                          Sync: {new Date(account.lastSyncAt).toLocaleDateString("pt-BR")}
                        </span>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1"
                        onClick={() => syncAccount.mutate(account.id)}
                        disabled={syncAccount.isPending}
                      >
                        <RefreshCw className={`h-3.5 w-3.5 ${syncAccount.isPending ? 'animate-spin' : ''}`} />
                        Sincronizar
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          if (confirm('Desconectar esta conta?')) {
                            skyadsApi.metaDisconnect(account.id).then(() => {
                              toast.success('Conta desconectada');
                              window.location.reload();
                            }).catch(() => toast.error('Erro ao desconectar'));
                          }
                        }}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
