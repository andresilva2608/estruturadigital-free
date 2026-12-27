import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CreditCard, Mail } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useDisconnectMercadoPago, useDisconnectStripe, useStripeConfig, useSaveStripeConfig, useMercadoPagoConfig, useSaveMercadoPagoConfig, useTestMercadoPagoConfig } from '@/hooks/usePayments';
import api from '@/lib/api/client';

type Provider = 'resend' | 'brevo';
type Connection = { fromEmail: string; fromName: string; hasApiKey: boolean; verifiedAt: string | null };
type EmailSettings = { provider: Provider | null; connections: Record<Provider, Connection | null> };
const providers: { id: Provider; name: string }[] = [{ id: 'resend', name: 'Resend' }, { id: 'brevo', name: 'Brevo' }];
const emailKey = ['free-email-settings'];

function errorMessage(error: unknown) {
  return (error as { response?: { data?: { error?: string } } }).response?.data?.error || 'Não foi possível concluir. Tente novamente.';
}

function PaymentConnection() {
  const config = useMercadoPagoConfig();
  const save = useSaveMercadoPagoConfig();
  const disconnect = useDisconnectMercadoPago();
  const test = useTestMercadoPagoConfig();
  const [key, setKey] = useState('');
  const [publicKey, setPublicKey] = useState<string>();
  const [sandbox, setSandbox] = useState<boolean>();
  const publicValue = publicKey ?? config.data?.publicKey ?? '';
  const sandboxValue = sandbox ?? config.data?.sandbox ?? true;

  async function submit(event: FormEvent) {
    event.preventDefault();
    try {
      const result = await test.mutateAsync(key.trim() || undefined);
      if (!result.valid) throw new Error(result.error || 'Credenciais recusadas pelo Mercado Pago.');
      if (key.trim()) await save.mutateAsync({ accessToken: key.trim(), publicKey: publicValue.trim(), sandbox: sandboxValue });
      setKey('');
      setPublicKey(undefined);
      setSandbox(undefined);
      toast.success('Conexão com Mercado Pago verificada.');
    } catch (error) {
      toast.error(error instanceof Error && !('response' in error) ? error.message : errorMessage(error));
    }
  }

  return <Card>
    <CardHeader><CardTitle className="flex items-center gap-2"><CreditCard className="size-5 text-primary" />Mercado Pago</CardTitle></CardHeader>
    <CardContent>
      <form className="grid gap-4" onSubmit={submit}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2"><Label htmlFor="mp-public">Public Key</Label><Input id="mp-public" value={publicValue} required onChange={e => setPublicKey(e.target.value)} /></div>
          <div className="space-y-2"><Label htmlFor="mp-token">Access Token</Label><Input id="mp-token" type="password" value={key} required={!config.data?.accessTokenSet} autoComplete="new-password" placeholder={config.data?.accessTokenSet ? 'Token salvo' : undefined} onChange={e => setKey(e.target.value)} /></div>
        </div>
        <label className="flex items-center gap-2 text-sm"><Switch checked={sandboxValue} onCheckedChange={setSandbox} />Ambiente de teste</label>
        {config.data?.webhookUrl && <div className="space-y-2"><Label htmlFor="mp-webhook">URL de notificações</Label><Input id="mp-webhook" readOnly value={config.data.webhookUrl} onFocus={e => e.currentTarget.select()} /><p className="text-sm text-muted-foreground">{config.data.webhookSigningConfigured ? 'Chave de assinatura configurada.' : 'Configure MP_WEBHOOK_SIGNING_SECRET no servidor.'}</p></div>}
        {config.isError && <p role="alert" className="text-sm text-destructive">Não foi possível carregar a integração.</p>}
        <div className="flex flex-wrap gap-2"><Button disabled={config.isPending || save.isPending || test.isPending || (!key.trim() && (publicKey !== undefined || sandbox !== undefined))}>{key.trim() ? 'Testar e salvar' : 'Testar conexão'}</Button>
          {config.data?.accessTokenSet && <Button type="button" variant="outline" disabled={disconnect.isPending || save.isPending || test.isPending}
            onClick={() => {
              if (window.confirm('Desconectar a conta geral do Mercado Pago? As credenciais próprias dos produtos serão mantidas.')) {
                disconnect.mutate(undefined, { onSuccess: () => { setKey(''); setPublicKey(undefined); setSandbox(undefined); } });
              }
            }}>Desconectar</Button>}
        </div>
      </form>
    </CardContent>
  </Card>;
}

function StripeConnection() {
  const config = useStripeConfig();
  const save = useSaveStripeConfig();
  const disconnect = useDisconnectStripe();
  const busy = save.isPending || disconnect.isPending || config.isPending;
  const connected = config.data?.configured;
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const value = (field: string) => String(data.get(field) || '').trim();
    save.mutate({ publicKey: value('publicKey'), secretKey: value('secretKey'), webhookSecret: value('webhookSecret') },
      { onSuccess: () => form.reset() });
  }

  return <Card>
    <CardHeader><CardTitle className="flex items-center gap-2"><CreditCard className="size-5 text-primary" />Stripe</CardTitle></CardHeader>
    <CardContent>
      <form onSubmit={submit} className="grid gap-4">
        <p className="text-sm text-muted-foreground">{connected
          ? 'Chaves salvas em modo de ' + (config.data.sandbox ? 'teste.' : 'produção.')
          : 'Conecte sua conta para receber pagamentos por cartão e assinaturas. Comece com as chaves de teste.'}</p>
        {config.data && <div className="space-y-2">
          <Label htmlFor="stripe-url">URL de notificações</Label>
          <Input id="stripe-url" readOnly value={config.data.webhookUrl} onFocus={e => e.currentTarget.select()} />
          <p className="text-sm text-muted-foreground">Cadastre esta URL na Stripe. Selecione checkout.session.completed, checkout.session.expired e invoice.paid.</p>
        </div>}
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-2"><Label htmlFor="stripe-pk">Chave publicável</Label><Input required autoComplete="off" id="stripe-pk" name="publicKey" placeholder="pk_test_…" /></div>
          <div className="space-y-2"><Label htmlFor="stripe-sk">Chave secreta</Label><Input required autoComplete="new-password" type="password" id="stripe-sk" name="secretKey" placeholder="sk_test_…" /></div>
          <div className="space-y-2"><Label htmlFor="stripe-signature">Segredo de assinatura do webhook</Label><Input required autoComplete="new-password" type="password" id="stripe-signature" name="webhookSecret" placeholder="whsec_…" /></div>
        </div>
        {config.isError && <p role="alert">Não foi possível carregar a configuração da Stripe.</p>}
        <div className="flex flex-wrap gap-2">
          <Button disabled={busy || config.isError}>Validar chave secreta e salvar</Button>
          {connected && <Button type="button" variant="outline" disabled={busy} onClick={event => {
            const form = event.currentTarget.form;
            if (window.confirm('Remover as chaves da Stripe? Os pagamentos e as confirmações serão interrompidos. Assinaturas existentes continuarão na Stripe.')) {
              disconnect.mutate(undefined, { onSuccess: () => form?.reset() });
            }
          }}>Desconectar</Button>}
        </div>
      </form>
    </CardContent>
  </Card>;
}

function EmailConnection({ id, name, config, active }: { id: Provider; name: string; config: Connection | null; active: boolean }) {
  const queryClient = useQueryClient();
  const [key, setKey] = useState('');
  const [sender, setSender] = useState<string>();
  const [senderName, setSenderName] = useState<string>();
  const fromEmail = sender ?? config?.fromEmail ?? '';
  const fromName = senderName ?? config?.fromName ?? '';
  const reset = () => queryClient.invalidateQueries({ queryKey: emailKey });
  const save = useMutation({
    mutationFn: () => api.put(`/settings/email/tenant/${id}`, { apiKey: key.trim() || undefined, fromEmail, fromName }),
    onSuccess: async () => { await reset(); setKey(''); setSender(undefined); setSenderName(undefined); toast.success(`${name} salvo.`); },
    onError: error => toast.error(errorMessage(error)),
  });
  const test = useMutation({
    mutationFn: () => api.post(`/settings/email/tenant/${id}/test`),
    onSuccess: async () => { await reset(); toast.success('Teste enviado ao seu e-mail de administrador.'); },
    onError: error => toast.error(errorMessage(error)),
  });
  const activate = useMutation({
    mutationFn: () => api.put('/settings/email/tenant', { provider: id }),
    onSuccess: async () => { await reset(); toast.success(`${name} definido como provedor ativo.`); },
    onError: error => toast.error(errorMessage(error)),
  });
  const busy = save.isPending || test.isPending || activate.isPending;
  const changed = Boolean(key.trim()) || sender !== undefined || senderName !== undefined;

  return <Card>
    <CardHeader><CardTitle className="flex items-center justify-between gap-2"><span className="flex items-center gap-2"><Mail className="size-5 text-primary" />{name}</span>{active && <span className="text-sm font-medium text-primary">Ativo</span>}</CardTitle></CardHeader>
    <CardContent>
      <form className="grid gap-4" onSubmit={event => { event.preventDefault(); save.mutate(); }}>
        <div className="space-y-2"><Label htmlFor={`${id}-key`}>Chave de API</Label><Input id={`${id}-key`} type="password" value={key} onChange={e => setKey(e.target.value)} autoComplete="new-password" placeholder={config?.hasApiKey ? 'Chave salva' : undefined} required={!config?.hasApiKey} /></div>
        <div className="space-y-2"><Label htmlFor={`${id}-sender`}>E-mail do remetente</Label><Input id={`${id}-sender`} type="email" value={fromEmail} onChange={e => setSender(e.target.value)} required /></div>
        <div className="space-y-2"><Label htmlFor={`${id}-name`}>Nome do remetente</Label><Input id={`${id}-name`} value={fromName} onChange={e => setSenderName(e.target.value)} required /></div>
        <div className="flex flex-wrap gap-2">
          <Button disabled={busy || !changed}>Salvar</Button>
          <Button type="button" variant="outline" disabled={busy || changed || !config?.hasApiKey} onClick={() => test.mutate()}>Enviar teste</Button>
          {!active && <Button type="button" variant="ghost" disabled={busy || changed || !config?.hasApiKey} onClick={() => activate.mutate()}>Usar para envios</Button>}
        </div>
        {config?.verifiedAt && <p className="text-sm text-muted-foreground">Envio de teste confirmado.</p>}
      </form>
    </CardContent>
  </Card>;
}

export default function Integrations() {
  const email = useQuery({ queryKey: emailKey, queryFn: async () => (await api.get<EmailSettings>('/settings/email/tenant')).data });
  return <div className="p-page page-stack space-y-6">
    <header className="page-heading"><h1 className="page-title font-display text-2xl font-bold sm:text-3xl">Integrações</h1></header>
    <PaymentConnection />
    <StripeConnection />
    <section className="space-y-4" aria-labelledby="transacional">
      <div><h2 id="transacional" className="font-display text-xl font-semibold">E-mail transacional</h2><p className="text-sm text-muted-foreground">Escolha qual provedor envia os links de acesso e de recuperação de senha.</p></div>
      {email.isPending && <p role="status">Carregando conexões de e-mail…</p>}
      {email.isError && <div role="alert" className="flex items-center gap-4"><span>Não foi possível carregar as conexões.</span><Button variant="outline" onClick={() => email.refetch()}>Tentar novamente</Button></div>}
      {email.data && <div className="grid gap-4 lg:grid-cols-2">{providers.map(provider => <EmailConnection key={provider.id} {...provider} config={email.data.connections[provider.id]} active={email.data.provider === provider.id} />)}</div>}
    </section>
  </div>;
}
