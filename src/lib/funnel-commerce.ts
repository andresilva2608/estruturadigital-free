// Adiciona apenas os bumps configurados na oferta; não modifica o checkout real.
export function withOfferBumps(nodes: any[], edges: any[], checkout: any, offer: any, conversionId?: string) {
  const next = [...nodes], links = [...edges];
  const conversion = nodes.find(n => n.id === conversionId);
  const bumpX = conversion && conversion.position.x > checkout.position.x
    ? Math.max(checkout.position.x, Math.min(checkout.position.x + 320, conversion.position.x - 260)) : checkout.position.x + 320;
  const connect = (source: string, target: string) => {
    if (!links.some(e => e.source === source && e.target === target)) links.push({ id: crypto.randomUUID(), source, target, type: 'smoothstep' });
  };
  for (const [i, bump] of (offer.orderBumps || []).entries()) {
    let n = next.find(n => n.data.nodeType === 'order_bump' && n.data.parentOfferId === offer.id && n.data.orderBumpId === bump.id);
    if (!n) {
      n = { id: crypto.randomUUID(), type: 'funnel-node', position: { x: bumpX, y: checkout.position.y + 240 + i * 200 },
        data: { nodeType: 'order_bump', label: bump.name.slice(0, 120), parentOfferId: offer.id, orderBumpId: bump.id,
          ...(bump.productId ? { productId: bump.productId } : {}), ...(bump.offerId ? { offerId: bump.offerId } : {}) } };
      next.push(n);
    }
    connect(checkout.id, n.id);
    if (conversionId) connect(n.id, conversionId);
  }
  if (next.length > 100 || links.length > 200) throw new Error('Importação excede o limite de 100 nós ou 200 conexões');
  return { nodes: next, edges: links };
}
