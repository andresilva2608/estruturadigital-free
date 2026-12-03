import { useEffect, useState } from 'react';
import { BellRing } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useAuth } from '@/contexts/AuthContext';
import { enablePush, isPushSubscribed, isPushSupported } from '@/lib/web-push';

/** Explica o benefício antes do prompt nativo, que só pode abrir após um clique. */
export function StudentPushPrompt() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const storageKey = `estruturadigitalFree_push_prompt_seen:${user?.id || 'student'}`;

  useEffect(() => {
    if (!user || !isPushSupported() || Notification.permission !== 'default') return;
    const seenAt = Date.parse(localStorage.getItem(storageKey) || '');
    if (Number.isFinite(seenAt) && Date.now() - seenAt < 7 * 24 * 60 * 60 * 1000) return;
    let canceled = false;
    isPushSubscribed().then(subscribed => { if (!canceled && !subscribed) setOpen(true); });
    return () => { canceled = true; };
  }, [storageKey, user]);

  const close = () => {
    localStorage.setItem(storageKey, new Date().toISOString());
    setOpen(false);
  };

  const activate = async () => {
    setBusy(true);
    const result = await enablePush();
    setBusy(false);
    if (result.ok || result.reason === 'denied') close();
  };

  return <Dialog open={open} onOpenChange={value => value ? setOpen(true) : close()}>
    <DialogContent className="max-w-md">
      <DialogHeader>
        <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-primary/15"><BellRing className="h-7 w-7 text-primary" /></div>
        <DialogTitle className="text-center">Não perca seus conteúdos</DialogTitle>
        <DialogDescription className="text-center leading-relaxed">
          Ative as notificações para receber lembretes de aulas, novos conteúdos, novidades e ofertas. Você poderá desativar quando quiser no seu perfil.
        </DialogDescription>
      </DialogHeader>
      <DialogFooter className="sm:flex-col gap-2">
        <Button className="w-full" disabled={busy} onClick={() => void activate()}>{busy ? 'Ativando…' : 'Ativar notificações'}</Button>
        <Button variant="ghost" className="w-full" disabled={busy} onClick={close}>Agora não</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}
