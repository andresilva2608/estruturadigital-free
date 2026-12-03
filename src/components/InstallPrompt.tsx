import { useEffect, useState } from "react";
import { Download, Share, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";

const DISMISS_KEY = "estruturadigital:install-dismissed";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function isStandalone(): boolean {
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    // iOS Safari
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function isIOS(): boolean {
  const ua = window.navigator.userAgent;
  return /iphone|ipad|ipod/i.test(ua) && !/crios|fxios|edgios/i.test(ua);
}

/**
 * Banner amigável "Instalar app" para o PWA do a área de membros.
 * - Android/Chrome: usa o evento beforeinstallprompt e dispara o prompt nativo.
 * - iOS Safari: mostra instruções (Compartilhar → Adicionar à Tela de Início).
 * Não aparece se já instalado (standalone) nem se o usuário dispensou antes.
 */
export function InstallPrompt() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [show, setShow] = useState(false);
  const [iosHint, setIosHint] = useState(false);

  useEffect(() => {
    if (isStandalone()) return;
    if (localStorage.getItem(DISMISS_KEY) === "1") return;

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
      setShow(true);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);

    // iOS não dispara beforeinstallprompt — oferecemos instruções manuais.
    if (isIOS()) {
      setIosHint(true);
      setShow(true);
    }

    const onInstalled = () => {
      setShow(false);
      localStorage.setItem(DISMISS_KEY, "1");
    };
    window.addEventListener("appinstalled", onInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const dismiss = () => {
    setShow(false);
    localStorage.setItem(DISMISS_KEY, "1");
  };

  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    const choice = await deferred.userChoice;
    if (choice.outcome === "accepted") {
      setShow(false);
    }
    setDeferred(null);
    localStorage.setItem(DISMISS_KEY, "1");
  };

  if (!show) return null;

  return (
    <div className="relative flex items-start gap-3 rounded-2xl border border-primary/30 bg-primary/5 p-4 sm:p-5">
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
        <Download className="h-6 w-6" />
      </div>

      <div className="flex-1 pr-6">
        <p className="font-display text-base font-bold text-foreground sm:text-lg">
          Instale o app na sua tela inicial
        </p>
        {iosHint ? (
          <p className="mt-1 flex flex-wrap items-center gap-1 text-sm leading-relaxed text-muted-foreground">
            Toque em
            <Share className="inline h-4 w-4 align-middle text-primary" />
            <span className="font-medium text-foreground">Compartilhar</span>
            e depois em
            <Plus className="inline h-4 w-4 align-middle text-primary" />
            <span className="font-medium text-foreground">Adicionar à Tela de Início</span>.
          </p>
        ) : (
          <>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              Acesse a a área de membros e seus conteúdos com um toque, como um aplicativo.
            </p>
            <Button onClick={install} size="lg" className="mt-3 h-12 gap-2 text-base">
              <Download className="h-5 w-5" /> Instalar app
            </Button>
          </>
        )}
      </div>

      <button
        onClick={dismiss}
        aria-label="Dispensar"
        className="absolute right-2 top-2 flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted active:scale-90"
      >
        <X className="h-5 w-5" />
      </button>
    </div>
  );
}

export default InstallPrompt;
