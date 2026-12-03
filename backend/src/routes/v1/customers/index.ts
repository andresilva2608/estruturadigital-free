import { Router, Request, Response } from 'express';
import { authMiddleware } from '../../../middleware/auth';
import { tenantMiddleware, validateTenantAccess } from '../../../middleware/tenant';
import { getDb } from '../../../config/firebase';
import { paginationSchema } from '../../../utils/validation';
import { hashPassword } from '../../../utils/password';
import { decryptSecret } from '../../../utils/encryption';
import { getOrSet, invalidatePrefix, cacheKey } from '../../../utils/ttl-cache';
import { z } from 'zod';

const router = Router();
router.use(authMiddleware(['admin', 'superadmin']));

const createCustomerSchema = z.object({
  name: z.string().min(1),
  email: z.string().trim().toLowerCase().email(),
  phone: z.string().optional(),
  cpf: z.string().optional(),
  password: z.string().min(8).optional(),
  status: z.enum(['active', 'inactive', 'blocked']).optional().default('active'),
  tags: z.array(z.string()).optional().default([]),
  products: z.array(z.string()).optional().default([]),
});

const updateCustomerSchema = createCustomerSchema.partial();

// Prefixo de invalidação do cache da listagem (mutações de customer/enrollment
// do tenant devem chamar isto para a lista refletir na hora). O ':' final
// evita casar tenants cujo ID começa igual.
export const customersListCachePrefix = (companyId: string, projectId?: string) =>
  (projectId ? cacheKey('customers', companyId, projectId) : cacheKey('customers', companyId)) + ':';
export const invalidateCustomersList = (companyId?: string | null, projectId?: string) => {
  if (companyId) {
    invalidatePrefix(customersListCachePrefix(companyId, projectId));
    invalidatePrefix((projectId ? cacheKey('dash', companyId, projectId) : cacheKey('dash', companyId)) + ':');
  }
};

// GET /api/v1/customers
router.get('/', tenantMiddleware(true), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const { page, limit } = paginationSchema.parse(req.query);
    const { search, status } = req.query;
    const db = getDb();

    // A tela de Alunos (busca client-side) pede limit=5000 e é reaberta a cada
    // atendimento de suporte; 60s de cache elimina recargas repetidas. A chave
    // inclui tenant + todos os params (chave sem tenant vazaria entre tenants).
    const payload = await getOrSet(
      cacheKey('customers', req.companyId, req.projectId, String(status || ''), String(search || ''), page, limit),
      60_000,
      async () => {

    let query: FirebaseFirestore.Query = db.collection('customers')
      .where('companyId', '==', req.companyId)
      .where('projectId', '==', req.projectId);

    if (status && status !== 'all') {
      query = query.where('status', '==', status);
    }

    const snapshot = await query.get();

    // Sort in memory to avoid Firestore composite index requirement
    let customers = snapshot.docs.map(doc => {
      const { password, currentPassword, ...safeData } = doc.data() as any;
      return { id: doc.id, ...safeData };
    });
    // createdAt may be an ISO string or a legacy Firestore Timestamp
    const createdAtISO = (v: any): string =>
      typeof v === 'string' ? v : (v?.toDate ? v.toDate().toISOString() : '');
    customers.sort((a: any, b: any) => createdAtISO(b.createdAt).localeCompare(createdAtISO(a.createdAt)));

    // Client-side search filter (Firestore doesn't support full-text search)
    if (search) {
      const s = String(search);
      const fold = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      const sFolded = fold(s);
      const sDigits = s.replace(/\D/g, '');
      const national = (raw: string) => {
        let d = String(raw || '').replace(/\D/g, '');
        if (d.startsWith('55') && d.length >= 12) d = d.slice(2);
        if (!d) return [] as string[];
        const keys = [d];
        if (d.length === 11 && d[2] === '9') keys.push(d.slice(0, 2) + d.slice(3));
        if (d.length === 10) keys.push(d.slice(0, 2) + '9' + d.slice(2));
        return keys;
      };
      const phonesMatch = (stored: string, query: string) => {
        const q = String(query || '').replace(/\D/g, '');
        if (q.length < 8) return false;
        const a = national(stored);
        const b = national(query);
        const tails = new Set(a.filter((n) => n.length >= 8).map((n) => n.slice(-8)));
        if (b.filter((n) => n.length >= 8).some((n) => tails.has(n.slice(-8)))) return true;
        return a.some((x) => b.some((y) => x.includes(y) || y.includes(x)));
      };
      customers = customers.filter((c: any) => {
        if (fold(c.name || '').includes(sFolded) || String(c.email || '').toLowerCase().includes(s.toLowerCase())) return true;
        if (sDigits.length >= 8 && phonesMatch(String(c.phone || ''), s)) return true;
        if (sDigits.length >= 3) {
          const pd = String(c.phone || '').replace(/\D/g, '');
          const cd = String(c.cpf || '').replace(/\D/g, '');
          return pd.includes(sDigits) || cd.includes(sDigits);
        }
        return false;
      });
    }

    const total = customers.length;
    // Paginate in memory
    const start = (page - 1) * limit;
    customers = customers.slice(start, start + limit);

    // Enrich with enrollment count and product IDs.
    // Caminho barato: UMA query collectionGroup por tenant (exige índice
    // composto enrollments(companyId, projectId) escopo collection group no
    // db-estruturadigital). Fallback: 1 query por customer (caminho legado), caso o
    // índice ainda não exista.
    try {
      const enrollSnap = await db.collectionGroup('enrollments')
        .where('companyId', '==', req.companyId)
        .where('projectId', '==', req.projectId)
        .get();
      const byCustomer = new Map<string, string[]>();
      enrollSnap.docs.forEach(d => {
        const customerId = d.ref.parent.parent?.id;
        if (!customerId) return;
        const list = byCustomer.get(customerId) || [];
        list.push(d.data().productId || d.id);
        byCustomer.set(customerId, list);
      });
      customers.forEach((customer: any) => {
        const products = byCustomer.get(customer.id) || [];
        customer.products = products;
        customer.productsCount = products.length;
      });
    } catch (idxErr: any) {
      console.error('[customers] collectionGroup falhou (índice?), usando caminho legado:', idxErr?.message);
      await Promise.all(customers.map(async (customer: any) => {
        try {
          const enrollSnap = await db.collection('customers').doc(customer.id)
            .collection('enrollments').get();
          customer.productsCount = enrollSnap.size;
          customer.products = enrollSnap.docs.map(d => d.data().productId || d.id);
        } catch {
          customer.productsCount = (customer.products || []).length;
        }
      }));
    }

    return {
      data: customers,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
    });

    res.json(payload);
  } catch (error) {
    console.error('Get customers error:', error);
    res.status(500).json({ error: 'Failed to fetch customers' });
  }
});

// GET /api/v1/customers/:id
router.get('/:id', tenantMiddleware(true), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const db = getDb();
    const doc = await db.collection('customers').doc(req.params.id).get();
    if (!doc.exists) return res.status(404).json({ error: 'Customer not found' });

    const data = doc.data()!;

    // Tenant isolation: ensure customer belongs to the requesting tenant
    if (data.companyId !== req.companyId || data.projectId !== req.projectId) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    // Get enrollments
    const enrollments = await db.collection('customers').doc(req.params.id)
      .collection('enrollments').get();

    // Strip sensitive fields before returning
    const { password, currentPassword, ...safeData } = data;

    res.json({
      id: doc.id,
      ...safeData,
      enrollments: enrollments.docs.map(d => ({ id: d.id, ...d.data() })),
    });
  } catch (error) {
    console.error('Get customer error:', error);
    res.status(500).json({ error: 'Failed to fetch customer' });
  }
});

router.get('/:id/enrollments', tenantMiddleware(false), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    // Students can only view their own enrollments
    if (req.user?.role === 'student' && req.user.customerId !== req.params.id) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const db = getDb();
    const customerDoc = await db.collection('customers').doc(req.params.id).get();
    if (!customerDoc.exists) return res.status(404).json({ error: 'Customer not found' });

    const customer = customerDoc.data()!;
    if (customer.companyId !== req.companyId || customer.projectId !== req.projectId) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    const enrollmentsSnap = await db.collection('customers').doc(req.params.id)
      .collection('enrollments').get();

    const enrollments = enrollmentsSnap.docs.map(d => ({ id: d.id, ...d.data() } as any));

    // Enrich with product names
    await Promise.all(enrollments.map(async (e: any) => {
      try {
        const cId = e.companyId || customer.companyId;
        const pId = e.projectId || customer.projectId;
        const prodId = e.productId || e.id;
        if (cId && pId && prodId) {
          const prodDoc = await db.collection('companies').doc(cId)
            .collection('projects').doc(pId)
            .collection('products').doc(prodId).get();
          e.productName = prodDoc.exists ? (prodDoc.data()?.name || prodId) : prodId;
          e.productThumbnail = prodDoc.exists ? (prodDoc.data()?.thumbnail || null) : null;
        }
      } catch { /* ignore */ }
    }));

    res.json({ data: enrollments });
  } catch (error) {
    console.error('Get customer enrollments error:', error);
    res.status(500).json({ error: 'Failed to fetch enrollments' });
  }
});

router.get('/:id/purchases', tenantMiddleware(false), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    // Students can only view their own purchases
    if (req.user?.role === 'student' && req.user.customerId !== req.params.id) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const db = getDb();
    const customerDoc = await db.collection('customers').doc(req.params.id).get();
    if (!customerDoc.exists) return res.status(404).json({ error: 'Customer not found' });

    const customer = customerDoc.data()!;
    if (customer.companyId !== req.companyId || customer.projectId !== req.projectId) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    const ordersSnap = await db.collection('orders')
      .where('companyId', '==', req.companyId)
      .where('projectId', '==', req.projectId)
      .where('customerEmail', '==', customer.email)
      .get();

    let orders = ordersSnap.docs.map(d => ({ id: d.id, ...d.data() } as any));
    orders.sort((a: any, b: any) => (b.createdAt || '').localeCompare(a.createdAt || ''));

    // Enrich orders with product names (main product + orderBumps)
    await Promise.all(orders.map(async (order: any) => {
      try {
        const cId = order.companyId || req.companyId;
        const pId = order.projectId || req.projectId;
        if (cId && pId && order.productId) {
          const prodDoc = await db.collection('companies').doc(cId)
            .collection('projects').doc(pId)
            .collection('products').doc(order.productId).get();
          order.productName = prodDoc.exists ? (prodDoc.data()?.name || order.productId) : order.productId;
        }
        // Enrich orderBumps with product names
        if (Array.isArray(order.orderBumps)) {
          await Promise.all(order.orderBumps.map(async (bump: any) => {
            if (bump.productId && cId && pId) {
              try {
                const bumpDoc = await db.collection('companies').doc(cId)
                  .collection('projects').doc(pId)
                  .collection('products').doc(bump.productId).get();
                bump.productName = bumpDoc.exists ? (bumpDoc.data()?.name || bump.name || bump.productId) : (bump.name || bump.productId);
              } catch { /* ignore */ }
            } else {
              bump.productName = bump.name || bump.id;
            }
          }));
        }
      } catch { /* ignore */ }
    }));

    res.json({ data: orders });
  } catch (error) {
    console.error('Get customer purchases error:', error);
    res.status(500).json({ error: 'Failed to fetch purchases' });
  }
});

router.get('/:id/refunds', tenantMiddleware(false), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const db = getDb();
    const customerDoc = await db.collection('customers').doc(req.params.id).get();
    if (!customerDoc.exists) return res.status(404).json({ error: 'Customer not found' });

    const customer = customerDoc.data()!;
    if (customer.companyId !== req.companyId || customer.projectId !== req.projectId) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    const refundsSnap = await db.collection('refunds')
      .where('companyId', '==', req.companyId)
      .where('projectId', '==', req.projectId)
      .where('customerId', '==', req.params.id)
      .get();

    let refunds = refundsSnap.docs.map(d => ({ id: d.id, ...d.data() } as any));
    refunds.sort((a: any, b: any) => (b.createdAt || '').localeCompare(a.createdAt || ''));

    // Enrich refunds with product names
    await Promise.all(refunds.map(async (r: any) => {
      try {
        const cId = r.companyId || req.companyId;
        const pId = r.projectId || req.projectId;
        if (cId && pId && r.productId) {
          const prodDoc = await db.collection('companies').doc(cId)
            .collection('projects').doc(pId)
            .collection('products').doc(r.productId).get();
          r.productName = prodDoc.exists ? (prodDoc.data()?.name || r.productId) : r.productId;
        }
      } catch { /* ignore */ }
    }));

    res.json({ data: refunds });
  } catch (error) {
    console.error('Get customer refunds error:', error);
    res.status(500).json({ error: 'Failed to fetch refunds' });
  }
});

router.post('/:id/refunds', tenantMiddleware(false), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const schema = z.object({
      productIds: z.array(z.string()).optional(),
      refundAll: z.boolean().optional().default(false),
      reason: z.string().optional(),
    });

    const { productIds, refundAll, reason } = schema.parse(req.body);

    const db = getDb();
    const customerDoc = await db.collection('customers').doc(req.params.id).get();
    if (!customerDoc.exists) return res.status(404).json({ error: 'Customer not found' });

    const customer = customerDoc.data()!;
    if (customer.companyId !== req.companyId || customer.projectId !== req.projectId) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    const enrollSnap = await db.collection('customers').doc(req.params.id)
      .collection('enrollments').get();

    const enrolledProductIds = enrollSnap.docs
      .map(d => d.data().productId || d.id)
      .filter(Boolean);

    const targets = refundAll ? enrolledProductIds : (productIds || []);
    const uniqueTargets = Array.from(new Set(targets)).filter((p) => enrolledProductIds.includes(p));

    if (!uniqueTargets.length) {
      return res.status(400).json({ error: 'No products selected' });
    }

    const companyDoc = await db.collection('companies').doc(req.companyId!).get();
    const rawToken = companyDoc.data()?.integrations?.mercadoPago?.accessToken;
    const mpAccessToken = rawToken ? decryptSecret(rawToken) : null;

    const results: any[] = [];

    for (const productId of uniqueTargets) {
      const ordersSnap = await db.collection('orders')
        .where('companyId', '==', req.companyId)
        .where('projectId', '==', req.projectId)
        .where('customerEmail', '==', customer.email)
        .where('productId', '==', productId)
        .get();

      let orders = ordersSnap.docs.map(d => ({ id: d.id, ...d.data() } as any));
      orders.sort((a: any, b: any) => (b.createdAt || '').localeCompare(a.createdAt || ''));

      const order = orders.find((o) => o.status === 'paid') || orders[0];

      let refundStatus: 'refunded' | 'failed' | 'manual' = 'manual';
      let provider: string | null = null;
      let providerRefundId: string | null = null;
      let providerError: string | null = null;

      if (order?.paymentProvider === 'mercadopago' && order?.paymentId && mpAccessToken) {
        provider = 'mercadopago';
        try {
          const mpRes = await fetch(`https://api.mercadopago.com/v1/payments/${order.paymentId}/refunds`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${mpAccessToken}`,
            },
          });
          const mpJson = await mpRes.json().catch(() => ({}));
          if (mpRes.ok) {
            refundStatus = 'refunded';
            providerRefundId = String((mpJson as any).id || '');
            await db.collection('orders').doc(order.id).update({
              status: 'refunded',
              refundedAt: new Date().toISOString(),
              refundReason: reason || null,
              ...(order.invoiceStatus === 'scheduled' ? {
                invoiceStatus: 'cancelled',
                invoiceEligibleAt: null,
                invoiceCancelledAt: new Date().toISOString(),
                invoiceCancelReason: 'order_refunded',
              } : {}),
              updatedAt: new Date().toISOString(),
            });
          } else {
            refundStatus = 'failed';
            providerError = (mpJson as any).message || JSON.stringify(mpJson);
          }
        } catch (e: any) {
          refundStatus = 'failed';
          providerError = e?.message || 'Refund failed';
        }
      }

      await db.collection('customers').doc(req.params.id)
        .collection('enrollments').doc(productId).delete().catch(() => {});

      const refundRecord: any = {
        customerId: req.params.id,
        companyId: req.companyId,
        projectId: req.projectId,
        productId,
        orderId: order?.id || null,
        paymentId: order?.paymentId || null,
        amount: order?.amount || null,
        currency: order?.currency || 'BRL',
        status: refundStatus,
        provider,
        providerRefundId,
        providerError,
        reason: reason || null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const refundRef = await db.collection('refunds').add(refundRecord);
      results.push({ id: refundRef.id, ...refundRecord });
    }

    res.json({ success: true, data: results });
  } catch (error) {
    console.error('Refund customer products error:', error);
    if (error instanceof z.ZodError) return res.status(400).json({ error: 'Invalid request', details: error.errors });
    res.status(500).json({ error: 'Failed to refund' });
  }
});

// POST /api/v1/customers
router.post('/', tenantMiddleware(true), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const data = createCustomerSchema.parse(req.body);
    const db = getDb();

    // Check duplicate email within project
    const existing = await db.collection('customers')
      .where('email', '==', data.email)
      .where('projectId', '==', req.projectId)
      .limit(1).get();

    if (!existing.empty) {
      return res.status(400).json({ error: 'Email already registered in this project' });
    }

    const customerData: any = {
      ...data,
      companyId: req.companyId,
      projectId: req.projectId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    if (data.password) {
      customerData.password = await hashPassword(data.password);
    }

    // Enforce customer limit
    const { checkCustomerLimit } = await import('../../../middleware/limits');
    const limitCheck = await checkCustomerLimit(req.companyId!);
    if (!limitCheck.allowed) {
      return res.status(403).json({
        error: 'Limite de clientes atingido',
        code: 'LIMIT_EXCEEDED',
        limit: limitCheck.limit,
        used: limitCheck.used,
      });
    }

    const docRef = await db.collection('customers').add(customerData);

    // Create enrollment documents for assigned products
    if (data.products && data.products.length > 0) {
      const batch = db.batch();
      for (const productId of data.products) {
        const enrollRef = db.collection('customers').doc(docRef.id)
          .collection('enrollments').doc(productId);
        batch.set(enrollRef, {
          customerId: docRef.id,
          productId,
          projectId: req.projectId,
          companyId: req.companyId,
          status: 'active',
          progress: 0,
          completedLessons: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      }
      await batch.commit();
    }

    const { password: _, ...safeData } = customerData;

    invalidateCustomersList(req.companyId, req.projectId);
    res.status(201).json({ id: docRef.id, ...safeData });
  } catch (error) {
    console.error('Create customer error:', error);
    if (error instanceof z.ZodError) return res.status(400).json({ error: 'Invalid request', details: error.errors });
    res.status(500).json({ error: 'Failed to create customer' });
  }
});

// PUT /api/v1/customers/:id
router.put('/:id', tenantMiddleware(false), async (req: Request, res: Response) => {
  try {
    const data = updateCustomerSchema.parse(req.body);
    const db = getDb();
    const docRef = db.collection('customers').doc(req.params.id);
    const doc = await docRef.get();
    if (!doc.exists) return res.status(404).json({ error: 'Customer not found' });

    const existingData = doc.data()!;
    const updateData: any = { ...data, updatedAt: new Date().toISOString() };
    if (data.password) {
      updateData.password = await hashPassword(data.password);
    }

    await docRef.update(updateData);

    // Sync enrollments if products changed
    if (data.products !== undefined) {
      const companyId = existingData.companyId || req.companyId;
      const projectId = existingData.projectId || req.projectId;
      const newProductIds = data.products || [];

      // Get existing enrollments
      const existingEnrollments = await db.collection('customers').doc(req.params.id)
        .collection('enrollments').get();
      const existingProductIds = existingEnrollments.docs.map(d => d.data().productId || d.id);

      const batch = db.batch();

      // Delete removed enrollments
      for (const enrollDoc of existingEnrollments.docs) {
        const pid = enrollDoc.data().productId || enrollDoc.id;
        if (!newProductIds.includes(pid)) {
          batch.delete(enrollDoc.ref);
        }
      }

      // Add new enrollments
      for (const productId of newProductIds) {
        if (!existingProductIds.includes(productId)) {
          const enrollRef = db.collection('customers').doc(req.params.id)
            .collection('enrollments').doc(productId);
          batch.set(enrollRef, {
            customerId: req.params.id,
            productId,
            projectId,
            companyId,
            status: 'active',
            progress: 0,
            completedLessons: [],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          });
        }
      }

      await batch.commit();
    }

    const { password: _, ...safeData } = updateData;
    invalidateCustomersList(existingData.companyId || req.companyId, existingData.projectId || req.projectId);
    res.json({ id: req.params.id, ...existingData, ...safeData });
  } catch (error) {
    console.error('Update customer error:', error);
    res.status(500).json({ error: 'Failed to update customer' });
  }
});

// POST /api/v1/customers/:id/repair-enrollments
// Detects enrollments with invalid productId (leftover from old bump UUID bug) and fixes them
// by cross-referencing the customer's paid orders and the product's checkoutConfig.orderBumps
router.post('/:id/repair-enrollments', tenantMiddleware(false), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const db = getDb();
    const customerDoc = await db.collection('customers').doc(req.params.id).get();
    if (!customerDoc.exists) return res.status(404).json({ error: 'Customer not found' });

    const customer = customerDoc.data()!;
    if (customer.companyId !== req.companyId || customer.projectId !== req.projectId) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    const companyId = customer.companyId;
    const projectId = customer.projectId;

    // 1. Get all enrollments
    const enrollSnap = await db.collection('customers').doc(req.params.id)
      .collection('enrollments').get();

    // 2. For each enrollment, verify the productId exists as a real product
    const invalidEnrollments: any[] = [];
    await Promise.all(enrollSnap.docs.map(async (enrollDoc) => {
      const enrollment = enrollDoc.data();
      const productId = enrollment.productId || enrollDoc.id;
      if (!productId || !companyId || !projectId) return;
      const productDoc = await db.collection('companies').doc(companyId)
        .collection('projects').doc(projectId)
        .collection('products').doc(productId).get();
      if (!productDoc.exists) {
        // This productId doesn't resolve to a real product — likely a bump config UUID
        invalidEnrollments.push({ enrollDoc, configUUID: productId });
      }
    }));

    if (invalidEnrollments.length === 0) {
      return res.json({ success: true, fixed: 0, message: 'No broken enrollments found' });
    }

    // 3. Get all paid orders for this customer to find the real productIds
    const ordersSnap = await db.collection('orders')
      .where('companyId', '==', companyId)
      .where('projectId', '==', projectId)
      .where('customerEmail', '==', customer.email)
      .where('status', '==', 'paid')
      .get();

    // Build a map: configUUID → real productId from order's main product checkoutConfig
    const uuidToProductId: Record<string, string> = {};
    await Promise.all(ordersSnap.docs.map(async (orderDoc) => {
      const order = orderDoc.data();
      if (!order.productId) return;
      try {
        const productDoc = await db.collection('companies').doc(companyId)
          .collection('projects').doc(projectId)
          .collection('products').doc(order.productId).get();
        const configBumps: any[] = productDoc.data()?.checkoutConfig?.orderBumps || [];
        configBumps.forEach((b: any) => {
          if (b.id && b.productId) {
            uuidToProductId[b.id] = b.productId;
          }
        });
      } catch { /* ignore */ }
    }));

    // 4. Fix each invalid enrollment
    const fixed: string[] = [];
    const notFixed: string[] = [];
    for (const { enrollDoc, configUUID } of invalidEnrollments) {
      const realProductId = uuidToProductId[configUUID];
      if (!realProductId) {
        notFixed.push(configUUID);
        continue;
      }
      // Delete bad enrollment, create correct one
      try {
        await enrollDoc.ref.delete();
        const newEnrollRef = db.collection('customers').doc(req.params.id)
          .collection('enrollments').doc(realProductId);
        const existing = await newEnrollRef.get();
        if (!existing.exists) {
          await newEnrollRef.set({
            customerId: req.params.id,
            productId: realProductId,
            projectId,
            companyId,
            status: 'active',
            progress: 0,
            completedLessons: [],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          });
        } else {
          await newEnrollRef.update({ status: 'active', updatedAt: new Date().toISOString() });
        }
        fixed.push(`${configUUID} → ${realProductId}`);
      } catch (e) {
        notFixed.push(configUUID);
      }
    }

    invalidateCustomersList(req.companyId, req.projectId);
    res.json({ success: true, fixed: fixed.length, details: fixed, unresolved: notFixed });
  } catch (error) {
    console.error('Repair enrollments error:', error);
    res.status(500).json({ error: 'Failed to repair enrollments' });
  }
});

// DELETE /api/v1/customers/:id (soft delete)
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const db = getDb();
    const docRef = db.collection('customers').doc(req.params.id);
    const doc = await docRef.get();
    await docRef.update({
      status: 'blocked',
      blockedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    invalidateCustomersList(doc.data()?.companyId, doc.data()?.projectId);
    res.json({ success: true });
  } catch (error) {
    console.error('Delete customer error:', error);
    res.status(500).json({ error: 'Failed to delete customer' });
  }
});

export default router;
