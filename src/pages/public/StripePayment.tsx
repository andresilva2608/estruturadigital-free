import { useEffect, useRef, useState } from 'react';
import { loadStripe } from '@stripe/stripe-js/pure';
import type { StripeEmbeddedCheckout } from '@stripe/stripe-js';
import type { StripeSession } from '@/lib/api/payments';

type Props = {
  session: StripeSession;
  onComplete: () => void;
  onBack: () => void;
};

export function StripePayment({ session, onComplete, onBack }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');

  useEffect(() => {
    let active = true;
    let checkout: StripeEmbeddedCheckout | undefined;
    async function mount() {
      const stripe = await loadStripe(session.publicKey);
      if (!active) return;
      if (!stripe) throw new Error('Stripe unavailable');
      checkout = await stripe.createEmbeddedCheckoutPage({
        clientSecret: session.clientSecret,
        onComplete: () => { if (active) onComplete(); },
      });
      if (!active || !container.current) return checkout.destroy();
      checkout.mount(container.current);
      setState('ready');
    }
    window.scrollTo(0, 0);
    mount().catch(() => { if (active) setState('failed'); });
    return () => { active = false; checkout?.destroy(); };
  }, [session, onComplete]);

  return <main className="mx-auto max-w-5xl space-y-4 px-4 py-8">
    <button type="button" className="text-sm underline underline-offset-4" onClick={onBack}>Voltar aos dados da compra</button>
    {state === 'loading' && <p role="status">Carregando o formulário seguro da Stripe…</p>}
    {state === 'failed' && <p role="alert">Não foi possível carregar a Stripe. Volte aos dados da compra e tente novamente.</p>}
    <div ref={container} />
  </main>;
}
