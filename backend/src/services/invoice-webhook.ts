const INVOICE_DELAY_MS = 7 * 24 * 60 * 60 * 1000;

export const INVOICE_DELAY_DAYS = 7;

/**
 * Campos gravados somente quando um pagamento novo passa para `paid`.
 * Pedidos antigos, anteriores ao deploy, não recebem estes campos e portanto
 * nunca entram na fila fiscal automaticamente.
 */
export function scheduleInvoiceWebhook(paidAt: string) {
  const paidAtDate = new Date(paidAt);
  const eligibleAt = new Date(paidAtDate.getTime() + INVOICE_DELAY_MS).toISOString();

  return {
    invoiceStatus: 'scheduled',
    invoiceEligibleAt: eligibleAt,
    invoiceScheduledAt: new Date().toISOString(),
    invoiceAttempts: 0,
  };
}

export function cancelScheduledInvoiceWebhook(reason: string) {
  return {
    invoiceStatus: 'cancelled',
    invoiceEligibleAt: null,
    invoiceCancelledAt: new Date().toISOString(),
    invoiceCancelReason: reason,
  };
}

type ClaimedOrder = {
  id: string;
  ref: FirebaseFirestore.DocumentReference;
  data: any;
};

type InvoiceRunResult = {
  found: number;
  submitted: number;
  cancelled: number;
  notConfigured: number;
  failed: number;
  skipped: number;
};

function projectPath(order: any): string | null {
  if (!order.companyId || !order.projectId) return null;
  return `companies/${order.companyId}/projects/${order.projectId}`;
}

function productPath(order: any): string | null {
  const project = projectPath(order);
  if (!project || !order.productId) return null;
  return `${project}/products/${order.productId}`;
}

function findDigisanWebhook(project: any): { url: string } | null {
  const webhooks = [
    ...(Array.isArray(project?.settings?.webhooks) ? project.settings.webhooks : []),
    ...(Array.isArray(project?.webhooks) ? project.webhooks : []),
  ];

  for (const webhook of webhooks) {
    if (webhook?.enabled === false || webhook?.active === false || typeof webhook?.url !== 'string') continue;

    try {
      const url = new URL(webhook.url);
      const host = url.hostname.toLowerCase();
      const isDigisanHost = host === 'digisan.com.br' || host.endsWith('.digisan.com.br');
      if (url.protocol === 'https:' && isDigisanHost) return { url: url.toString() };
    } catch {
      // Configuração inválida: ignora e procura outra integração DIGISAN.
    }
  }

  return null;
}

function firstNonEmpty(...values: any[]): string {
  for (const value of values) {
    if (value !== undefined && value !== null && String(value).trim()) return String(value).trim();
  }
  return '';
}

function buildDigisanPayload(orderId: string, order: any, product: any) {
  const address = order.customerAddress || order.billingAddress || order.address || {};
  const productName = firstNonEmpty(product?.name, product?.title, order.productName, 'Venda Estrutura Digital');
  const bumpNames = Array.isArray(order.orderBumps)
    ? order.orderBumps.map((bump: any) => bump?.name).filter(Boolean)
    : [];
  const description = bumpNames.length ? `${productName} + ${bumpNames.join(' + ')}` : productName;
  const serviceCode = firstNonEmpty(
    product?.settings?.invoiceServiceCode,
    product?.invoiceServiceCode,
    order.productId,
  );

  return {
    cod_transacao: `ESTRUTURA DIGITAL-${orderId}`,
    descricao_servico: description,
    valor: Number(order.amount) || 0,
    codigo_servico: serviceCode,
    evento: 'PAGAMENTO',
    nome: firstNonEmpty(order.customerName),
    cpf_cnpj: firstNonEmpty(order.customerCpf, order.customerDocument),
    telefone: firstNonEmpty(order.customerPhone),
    email: firstNonEmpty(order.customerEmail),
    cep: firstNonEmpty(address.cep, address.zipCode, address.zip_code),
    cidade: firstNonEmpty(address.cidade, address.city),
    uf: firstNonEmpty(address.uf, address.state),
    logradouro: firstNonEmpty(address.logradouro, address.street, address.addressLine),
    complemento: firstNonEmpty(address.complemento, address.complement),
    numero: firstNonEmpty(address.numero, address.number),
    bairro: firstNonEmpty(address.bairro, address.neighborhood),
    inscricao_municipal: firstNonEmpty(order.inscricaoMunicipal, order.municipalRegistration),
  };
}

async function markTerminal(ref: FirebaseFirestore.DocumentReference, fields: Record<string, any>) {
  await ref.update({
    ...fields,
    invoiceEligibleAt: null,
    updatedAt: new Date().toISOString(),
  });
}

/**
 * Processa no máximo `max` pedidos vencidos. O claim ocorre em transação e o
 * campo de elegibilidade é removido antes do request externo: dois schedulers não
 * enviam o mesmo pedido. Em falha ambígua de rede não há retry automático,
 * pois uma segunda chamada poderia emitir nota duplicada.
 */
export async function processDueInvoiceWebhooks(db: FirebaseFirestore.Firestore, max = 25): Promise<InvoiceRunResult> {
  const safeMax = Math.min(Math.max(Math.floor(max) || 25, 1), 100);
  const nowIso = new Date().toISOString();
  const result: InvoiceRunResult = {
    found: 0,
    submitted: 0,
    cancelled: 0,
    notConfigured: 0,
    failed: 0,
    skipped: 0,
  };

  const dueSnap = await db.collection('orders')
    .where('invoiceEligibleAt', '<=', nowIso)
    .orderBy('invoiceEligibleAt', 'asc')
    .limit(safeMax)
    .get();
  result.found = dueSnap.size;

  const claimed: ClaimedOrder[] = [];
  for (const dueDoc of dueSnap.docs) {
    let claimedData: any = null;

    await db.runTransaction(async (tx) => {
      const fresh = await tx.get(dueDoc.ref);
      const order = fresh.data();
      if (!order || order.invoiceStatus !== 'scheduled' || !order.invoiceEligibleAt || order.invoiceEligibleAt > nowIso) {
        return;
      }

      // Emissão fiscal automática é exclusiva das vendas processadas pelo
      // Mercado Pago dentro da Estrutura Digital. Pedidos importados ou de plataformas
      // externas nunca seguem para a DIGISAN.
      if (order.paymentProvider !== 'mercadopago') {
        tx.update(dueDoc.ref, {
          ...cancelScheduledInvoiceWebhook('payment_provider_not_mercadopago'),
          updatedAt: new Date().toISOString(),
        });
        claimedData = { cancelled: true };
        return;
      }

      if (order.status !== 'paid') {
        tx.update(dueDoc.ref, {
          ...cancelScheduledInvoiceWebhook(`order_${order.status || 'unknown'}`),
          updatedAt: new Date().toISOString(),
        });
        claimedData = { cancelled: true };
        return;
      }

      tx.update(dueDoc.ref, {
        invoiceStatus: 'processing',
        invoiceEligibleAt: null,
        invoiceProcessingAt: new Date().toISOString(),
        invoiceAttempts: Number(order.invoiceAttempts || 0) + 1,
        updatedAt: new Date().toISOString(),
      });
      claimedData = order;
    });

    if (claimedData?.cancelled) result.cancelled++;
    else if (claimedData) claimed.push({ id: dueDoc.id, ref: dueDoc.ref, data: claimedData });
    else result.skipped++;
  }

  // Uma única leitura em lote para todos os projetos/produtos do tick; sem N+1.
  const refsByPath = new Map<string, FirebaseFirestore.DocumentReference>();
  for (const order of claimed) {
    const project = projectPath(order.data);
    const product = productPath(order.data);
    if (project) refsByPath.set(project, db.doc(project));
    if (product) refsByPath.set(product, db.doc(product));
  }
  const refs = Array.from(refsByPath.values());
  const configByPath = new Map<string, any>();
  if (refs.length) {
    const docs = await db.getAll(...refs);
    for (const doc of docs) configByPath.set(doc.ref.path, doc.exists ? doc.data() : null);
  }

  for (const order of claimed) {
    const project = configByPath.get(projectPath(order.data) || '');
    const product = configByPath.get(productPath(order.data) || '') || {};
    const webhook = findDigisanWebhook(project);

    if (!webhook) {
      await markTerminal(order.ref, {
        invoiceStatus: 'not_configured',
        invoiceError: 'Integração DIGISAN ativa não encontrada no projeto',
        invoiceFailedAt: new Date().toISOString(),
      });
      result.notConfigured++;
      continue;
    }

    const payload = buildDigisanPayload(order.id, order.data, product);
    try {
      const response = await fetch(webhook.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'Estrutura Digital-Invoice-Webhook/1.0',
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(20_000),
      });
      const responseText = await response.text();
      let responseBody: any = null;
      try { responseBody = responseText ? JSON.parse(responseText) : null; } catch { responseBody = responseText.slice(0, 500); }

      if (!response.ok) {
        await markTerminal(order.ref, {
          invoiceStatus: 'failed',
          invoiceHttpStatus: response.status,
          invoiceError: typeof responseBody === 'string'
            ? responseBody.slice(0, 500)
            : firstNonEmpty(responseBody?.message, responseBody?.error, JSON.stringify(responseBody || {})).slice(0, 500),
          invoiceFailedAt: new Date().toISOString(),
        });
        result.failed++;
        continue;
      }

      await markTerminal(order.ref, {
        invoiceStatus: 'submitted',
        invoiceHttpStatus: response.status,
        invoiceSubmittedAt: new Date().toISOString(),
        invoiceTransactionCode: payload.cod_transacao,
        invoiceProviderEventId: firstNonEmpty(responseBody?.id, responseBody?.data?.id) || null,
        invoiceError: null,
      });
      result.submitted++;
    } catch (error: any) {
      await markTerminal(order.ref, {
        invoiceStatus: 'failed',
        invoiceError: firstNonEmpty(error?.message, 'Falha de rede ao enviar para a DIGISAN').slice(0, 500),
        invoiceFailedAt: new Date().toISOString(),
      });
      result.failed++;
    }
  }

  return result;
}
