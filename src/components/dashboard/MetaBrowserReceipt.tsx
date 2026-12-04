import type { Order } from '@/lib/api/payments';

const browserReasons: Record<string, string> = {
  purchase_disabled: 'Evento Compra desativado', pixel_missing: 'Pixel não configurado',
  sdk_missing: 'Pixel indisponível', privacy: 'Preferência de privacidade',
  buyer_unavailable: 'Dados de correspondência indisponíveis', init_error: 'Erro ao configurar a correspondência',
  track_error: 'Erro ao chamar o Pixel',
};

export function MetaBrowserReceipt({ receipt }: { receipt?: NonNullable<Order['conversionDelivery']>['metaBrowser'] }) {
  if (!receipt) return <p className="mt-1 text-xs text-muted-foreground">Navegador · Aguardando registro</p>;
  const labels = { called: 'Pixel chamado', queued: 'Chamada na fila do Pixel', skipped: 'Pixel não chamado', error: 'Falha na chamada' };
  return <details className="mt-1 text-xs text-muted-foreground" onClick={event => event.stopPropagation()}>
    <summary className="cursor-pointer">Navegador · {labels[receipt.status]}</summary>
    <div className="mt-2 space-y-1 break-words">
      <p>O checkout detectou o pagamento. Registro em {new Date(receipt.observedAt).toLocaleString('pt-BR')}.</p>
      <p>Campos passados ao Pixel {receipt.fields.join(', ') || 'nenhum'}</p>
      {receipt.reason && <p>{browserReasons[receipt.reason]}</p>}
      <p>ID do evento {receipt.eventId}</p>
      <p>O Gerenciador de Eventos da Meta mostra o recebimento pelo navegador.</p>
    </div>
  </details>;
}
