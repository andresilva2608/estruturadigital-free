import { Router, Request, Response } from 'express';
import { authMiddleware } from '../../../middleware/auth';
import { tenantMiddleware, validateTenantAccess } from '../../../middleware/tenant';
import { getDb } from '../../../config/firebase';
import { invalidatePrefix, cacheKey } from '../../../utils/ttl-cache';
import { createProductSchema, paginationSchema } from '../../../utils/validation';
import { z } from 'zod';

const router = Router();

router.use(authMiddleware(['admin', 'superadmin']));
router.use((req, res, next) => {
  if (req.method !== 'GET') res.once('finish', () => {
    if (res.statusCode < 300 && req.companyId) invalidatePrefix(cacheKey('dash', req.companyId) + ':');
  });
  next();
});

// Helper: resolve projectId if not provided (use first project of company)
async function resolveProjectId(req: Request, res: Response): Promise<string | null> {
  if (req.projectId) return req.projectId;
  if (!req.companyId) return null;
  const db = getDb();
  const projectsSnap = await db
    .collection('companies').doc(req.companyId)
    .collection('projects')
    .limit(1)
    .get();
  if (projectsSnap.empty) return null;
  const pid = projectsSnap.docs[0].id;
  req.projectId = pid;
  return pid;
}

// Helper: count a module's lessons, including the ones nested in submodules
async function countModuleLessons(modRef: FirebaseFirestore.DocumentReference): Promise<number> {
  let count = (await modRef.collection('lessons').count().get()).data().count;
  const submodulesSnap = await modRef.collection('submodules').get();
  for (const subDoc of submodulesSnap.docs) {
    count += (await subDoc.ref.collection('lessons').count().get()).data().count;
  }
  return count;
}

// GET /api/v1/products (by project, or all projects if no projectId)
router.get('/', tenantMiddleware(false), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const { page, limit } = paginationSchema.parse(req.query);
    const db = getDb();

    // If projectId provided via query param, use it
    if (req.query.projectId) {
      req.projectId = req.query.projectId as string;
    }

    if (!req.projectId) {
      await resolveProjectId(req, res);
    }

    async function enrichProductsWithStats(products: any[]): Promise<any[]> {
      return Promise.all(products.map(async (product) => {
        const productRef = db
          .collection('companies').doc(req.companyId!)
          .collection('projects').doc(product.projectId)
          .collection('products').doc(product.id);

        let modulesCount: number | undefined = 0;
        let lessonsCount = 0;
        let effectivePrice: number | null = null;
        let effectiveOriginalPrice: number | null = null;

        try {
          const modulesSnap = await productRef.collection('modules').get();
          modulesCount = modulesSnap.size;

          for (const modDoc of modulesSnap.docs) {
            lessonsCount += await countModuleLessons(modDoc.ref);
          }
        } catch (e) {
          console.warn('Product modules stats error:', product.id, e);
        }

        try {
          const offersSnap = await productRef.collection('offers').get();
          const offers = offersSnap.docs.map(d => d.data() as any);
          const mainOffer =
            offers.find(o => o.isMain && o.isActive) ||
            offers.find(o => o.isActive) ||
            offers[0];

          if (mainOffer && typeof mainOffer.price === 'number') {
            effectivePrice = Math.round(mainOffer.price * 100);
            if (typeof mainOffer.originalPrice === 'number') {
              effectiveOriginalPrice = Math.round(mainOffer.originalPrice * 100);
            }
          }
        } catch (offerError) {
          console.warn('Product offers stats error:', product.id, offerError);
        }

        let studentsCount = 0;
        let completionRate = 0;

        try {
          let enrollSnap;
          try {
            enrollSnap = await db.collectionGroup('enrollments')
              .where('productId', '==', product.id)
              .where('companyId', '==', req.companyId)
              .get();
          } catch (enrollError) {
            console.warn('Enrollments query fallback for product:', product.id, enrollError);
            enrollSnap = await db.collectionGroup('enrollments')
              .where('productId', '==', product.id)
              .get();
          }

          let customerProductsSnap;
          try {
            customerProductsSnap = await db.collection('customer_products')
              .where('productId', '==', product.id)
              .where('companyId', '==', req.companyId)
              .where('status', '==', 'active')
              .get();
          } catch (cpError) {
            console.warn('Customer products query fallback for product:', product.id, cpError);
            customerProductsSnap = await db.collection('customer_products')
              .where('productId', '==', product.id)
              .get();
          }

          const studentIds = new Set<string>();
          customerProductsSnap.docs.forEach(doc => {
            const data = doc.data();
            if (data.customerId) {
              studentIds.add(data.customerId);
            }
          });
          enrollSnap.docs.forEach(doc => {
            const data = doc.data();
            if (data.customerId) {
              studentIds.add(data.customerId);
            }
          });

          studentsCount = studentIds.size;

          if (enrollSnap.size > 0 && lessonsCount > 0) {
            let totalCompleted = 0;
            enrollSnap.docs.forEach(enrollDoc => {
              const completedLessons = enrollDoc.data().completedLessons || [];
              totalCompleted += completedLessons.length;
            });
            completionRate = Math.round((totalCompleted / (enrollSnap.size * lessonsCount)) * 100);
          }
        } catch (statsError) {
          console.warn('Product students stats error:', product.id, statsError);
        }


        return {
          ...product,
          studentsCount,
          modulesCount,
          lessonsCount,
          completionRate,
          // Produto grátis: a flag tem prioridade sobre o preço na exibição (card, oferta, etc.)
          isFree: product.settings?.isFree === true,
          effectivePrice: effectivePrice ?? product.price ?? null,
          effectiveOriginalPrice: effectiveOriginalPrice ?? product.originalPrice ?? null,
        };
      }));
    }

    // If we have a projectId, query that specific project
    if (req.projectId) {
      const snapshot = await db
        .collection('companies').doc(req.companyId!)
        .collection('projects').doc(req.projectId!)
        .collection('products')
        .get();

      let products = snapshot.docs
        .map(doc => ({
          id: doc.id,
          ...doc.data(),
          projectId: req.projectId,
        }))
        .filter((p: any) => p.status !== 'archived');

      products.sort((a: any, b: any) => {
        const aDate = a.createdAt?._seconds || a.createdAt || 0;
        const bDate = b.createdAt?._seconds || b.createdAt || 0;
        return bDate - aDate;
      });

      const start = (page - 1) * limit;
      const paginated = products.slice(start, start + limit);
      const enriched = await enrichProductsWithStats(paginated);

      return res.json({ data: enriched, pagination: { page, limit, total: products.length } });
    }

    // No projectId at all - list products from ALL projects of this company
    const projectsSnap = await db
      .collection('companies').doc(req.companyId!)
      .collection('projects')
      .get();

    let allProducts: any[] = [];
    for (const projDoc of projectsSnap.docs) {
      const prodsSnap = await projDoc.ref.collection('products').get();
      for (const prodDoc of prodsSnap.docs) {
        const data = prodDoc.data();
        if (data.status === 'archived') continue;
        allProducts.push({ id: prodDoc.id, ...data, projectId: projDoc.id });
      }
    }

    allProducts.sort((a: any, b: any) => {
      const aDate = a.createdAt?._seconds || a.createdAt || 0;
      const bDate = b.createdAt?._seconds || b.createdAt || 0;
      return bDate - aDate;
    });

    const start = (page - 1) * limit;
    const paginated = allProducts.slice(start, start + limit);
    const enriched = await enrichProductsWithStats(paginated);

    res.json({ data: enriched, pagination: { page, limit, total: allProducts.length } });
  } catch (error) {
    console.error('Get products error:', error);
    res.status(500).json({ error: 'Failed to fetch products' });
  }
});

// Helper: find product across all projects of a company
async function findProduct(companyId: string, productId: string) {
  const db = getDb();
  const projectsSnap = await db.collection('companies').doc(companyId).collection('projects').get();
  for (const projDoc of projectsSnap.docs) {
    const prodDoc = await projDoc.ref.collection('products').doc(productId).get();
    if (prodDoc.exists) {
      return { doc: prodDoc, projectId: projDoc.id, ref: prodDoc.ref };
    }
  }
  return null;
}

// GET /api/v1/products/:id
router.get('/:id', tenantMiddleware(false), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const db = getDb();

    // Auto-resolve projectId
    if (!req.projectId) await resolveProjectId(req, res);

    let doc;
    let productProjectId = req.projectId;

    if (req.projectId) {
      doc = await db
        .collection('companies').doc(req.companyId!)
        .collection('projects').doc(req.projectId!)
        .collection('products').doc(id)
        .get();
    }

    // If not found in the specified project, search all projects
    if (!doc || !doc.exists) {
      const found = await findProduct(req.companyId!, id);
      if (!found) return res.status(404).json({ error: 'Product not found' });
      doc = found.doc;
      productProjectId = found.projectId;
      req.projectId = found.projectId;
    }

    const modulesSnapshot = await db
      .collection('companies').doc(req.companyId!)
      .collection('projects').doc(req.projectId!)
      .collection('products').doc(id)
      .collection('modules')
      .get();

    let totalLessonsCount = 0;
    const modules = await Promise.all(modulesSnapshot.docs.map(async (moduleDoc) => {
      const lessonsCount = await countModuleLessons(moduleDoc.ref);
      totalLessonsCount += lessonsCount;
      return {
        id: moduleDoc.id,
        ...moduleDoc.data(),
        lessonsCount,
      };
    }));

    let studentsCount = 0;
    let completionRate = 0;
    let totalStudents = 0;
    let totalRevenue = 0;
    let conversionRate = 0;

    const companyId = req.companyId!;

    // Students: separate try/catch per query so one failure doesn't zero everything
    try {
      const studentIds = new Set<string>();

      try {
        const enrollSnap = await db.collectionGroup('enrollments')
          .where('productId', '==', id).get();
        const companyEnrollDocs = enrollSnap.docs.filter(d => d.data().companyId === companyId);
        companyEnrollDocs.forEach(d => { if (d.data().customerId) studentIds.add(d.data().customerId); });

        if (companyEnrollDocs.length > 0 && totalLessonsCount > 0) {
          let totalCompleted = 0;
          companyEnrollDocs.forEach(d => { totalCompleted += (d.data().completedLessons || []).length; });
          completionRate = Math.round((totalCompleted / (companyEnrollDocs.length * totalLessonsCount)) * 100);
        }
      } catch (enrollErr) {
        console.warn('Enrollments collectionGroup failed (missing index?):', enrollErr);
      }

      try {
        const cpSnap = await db.collection('customer_products')
          .where('productId', '==', id).get();
        cpSnap.docs
          .filter(d => d.data().companyId === companyId && d.data().status === 'active')
          .forEach(d => { if (d.data().customerId) studentIds.add(d.data().customerId); });
      } catch (cpErr) {
        console.warn('customer_products query failed:', cpErr);
      }

      totalStudents = studentIds.size;
      studentsCount = totalStudents;
    } catch (e) {
      console.error('Students stats error:', e);
    }

    // Revenue & conversion
    try {
      const ordersSnap = await db.collection('orders')
        .where('productId', '==', id).get();

      let totalOrders = 0;
      let paidOrders = 0;
      ordersSnap.docs
        .filter(d => d.data().companyId === companyId)
        .forEach(d => {
          const order = d.data();
          totalOrders += 1;
          if (order.status === 'paid') {
            paidOrders += 1;
            totalRevenue += order.amount || 0;
          }
        });

      conversionRate = totalOrders > 0 ? Math.round((paidOrders / totalOrders) * 100) : 0;
    } catch (ordersErr) {
      console.error('Orders stats error:', ordersErr);
    }

    res.json({
      id: doc.id,
      projectId: productProjectId,
      ...doc.data(),
      modules,
      studentsCount,
      modulesCount: modulesSnapshot.size,
      lessonsCount: totalLessonsCount,
      completionRate,
      totalStudents,
      totalRevenue,
      conversionRate,
    });
  } catch (error) {
    console.error('Get product error:', error);
    res.status(500).json({ error: 'Failed to fetch product' });
  }
});

// GET /api/v1/products/:id/stats
router.get('/:id/stats', tenantMiddleware(false), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const db = getDb();
    const companyId = req.companyId!;

    // Count lessons across all modules of the product
    let totalLessonsCount = 0;
    if (!req.projectId) await resolveProjectId(req, res);
    if (req.projectId) {
      const modulesSnap = await db
        .collection('companies').doc(companyId)
        .collection('projects').doc(req.projectId!)
        .collection('products').doc(id)
        .collection('modules')
        .get();
      for (const modDoc of modulesSnap.docs) {
        totalLessonsCount += await countModuleLessons(modDoc.ref);
      }
    }

    let totalStudents = 0;
    let totalRevenue = 0;
    let conversionRate = 0;
    let completionRate = 0;

    // Students: try collectionGroup enrollments, fallback to customer_products only
    try {
      const studentIds = new Set<string>();

      try {
        const enrollSnap = await db.collectionGroup('enrollments')
          .where('productId', '==', id).get();
        const companyEnrollDocs = enrollSnap.docs.filter(d => d.data().companyId === companyId);
        companyEnrollDocs.forEach(d => { if (d.data().customerId) studentIds.add(d.data().customerId); });

        if (companyEnrollDocs.length > 0 && totalLessonsCount > 0) {
          let totalCompleted = 0;
          companyEnrollDocs.forEach(d => { totalCompleted += (d.data().completedLessons || []).length; });
          completionRate = Math.round((totalCompleted / (companyEnrollDocs.length * totalLessonsCount)) * 100);
        }
      } catch (enrollErr) {
        console.warn('Enrollments collectionGroup query failed (missing index?):', enrollErr);
      }

      try {
        const cpSnap = await db.collection('customer_products')
          .where('productId', '==', id).get();
        cpSnap.docs
          .filter(d => d.data().companyId === companyId && d.data().status === 'active')
          .forEach(d => { if (d.data().customerId) studentIds.add(d.data().customerId); });
      } catch (cpErr) {
        console.warn('customer_products query failed:', cpErr);
      }

      totalStudents = studentIds.size;
    } catch (e) {
      console.error('Students stats error:', e);
    }

    // Revenue & conversion: orders collection
    try {
      const ordersSnap = await db.collection('orders')
        .where('productId', '==', id).get();

      let totalOrders = 0;
      let paidOrders = 0;
      ordersSnap.docs
        .filter(d => d.data().companyId === companyId)
        .forEach(d => {
          const order = d.data();
          totalOrders += 1;
          if (order.status === 'paid') {
            paidOrders += 1;
            totalRevenue += order.amount || 0;
          }
        });

      conversionRate = totalOrders > 0 ? Math.round((paidOrders / totalOrders) * 100) : 0;
    } catch (ordersErr) {
      console.error('Orders stats error:', ordersErr);
    }

    res.json({ totalStudents, totalRevenue, conversionRate, completionRate });
  } catch (error) {
    console.error('Get product stats error:', error);
    res.status(500).json({ error: 'Failed to fetch product stats' });
  }
});

// POST /api/v1/products
router.post('/', tenantMiddleware(false), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const data = createProductSchema.parse(req.body);
    const db = getDb();

    // Use projectId from body or auto-resolve
    const targetProjectId = (req.body.projectId as string) || req.projectId;
    if (!targetProjectId) {
      await resolveProjectId(req, res);
    }
    const finalProjectId = targetProjectId || req.projectId;
    if (!finalProjectId) {
      return res.status(400).json({ error: 'Project ID is required. Create a project first.' });
    }

    const productData = {
      ...data,
      status: data.status || 'draft',
      companyId: req.companyId,
      projectId: finalProjectId,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    // Enforce product limit
    try {
      const { checkProductLimit } = await import('../../../middleware/limits');
      const limitCheck = await checkProductLimit(req.companyId!);
      if (!limitCheck.allowed) {
        return res.status(403).json({
          error: 'Limite de produtos atingido',
          code: 'LIMIT_EXCEEDED',
          limit: limitCheck.limit,
          used: limitCheck.used,
        });
      }
    } catch (limitError) {
      console.warn('checkProductLimit failed, skipping limit check:', limitError);
    }

    const docRef = await db
      .collection('companies').doc(req.companyId!)
      .collection('projects').doc(finalProjectId)
      .collection('products')
      .add(productData);

    res.status(201).json({ id: docRef.id, ...productData });
  } catch (error) {
    console.error('Create product error:', error);
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid request', details: error.errors });
    }
    res.status(500).json({ error: 'Failed to create product' });
  }
});

// PUT /api/v1/products/:id
router.put('/:id', tenantMiddleware(false), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const data = createProductSchema.partial().parse(req.body);
    const db = getDb();

    // Auto-resolve projectId
    if (!req.projectId) await resolveProjectId(req, res);

    let docRef;
    let doc;

    if (req.projectId) {
      docRef = db
        .collection('companies').doc(req.companyId!)
        .collection('projects').doc(req.projectId!)
        .collection('products').doc(id);
      doc = await docRef.get();
    }

    // If not found, search all projects
    if (!doc || !doc.exists) {
      const found = await findProduct(req.companyId!, id);
      if (!found) return res.status(404).json({ error: 'Product not found' });
      doc = found.doc;
      docRef = found.ref;
      req.projectId = found.projectId;
    }

    // Handle projectId change (move product to different project)
    const newProjectId = req.body.projectId;
    if (newProjectId && newProjectId !== req.projectId) {
      // Create in new project, delete from old
      const oldData = doc.data()!;
      const updateData = { ...oldData, ...data, projectId: newProjectId, updatedAt: new Date() };
      const newDocRef = db
        .collection('companies').doc(req.companyId!)
        .collection('projects').doc(newProjectId)
        .collection('products').doc(id);
      await newDocRef.set(updateData);
      await docRef!.delete();
      return res.json({ id, ...updateData });
    }

    const updateData = { ...data, updatedAt: new Date() };
    await docRef!.update(updateData);


    res.json({ id, ...doc.data(), ...updateData });
  } catch (error) {
    console.error('Update product error:', error);
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid request', details: error.errors });
    }
    res.status(500).json({ error: 'Failed to update product' });
  }
});

// POST /api/v1/products/:id/test-sso
router.post('/:id/test-sso', tenantMiddleware(false), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const found = await findProduct(req.companyId!, id);
    if (!found) return res.status(404).json({ error: 'Product not found' });

    const product = found.doc.data() as any;
    if (product.type !== 'EXTERNAL_APP') return res.status(400).json({ error: 'Not an external app product' });
    if (!product.appUrl) return res.status(400).json({ error: 'SSO URL not configured' });
    if (!product.appSecret) return res.status(400).json({ error: 'Client Secret not configured' });

    const jwt = await import('jsonwebtoken');
    const testToken = jwt.default.sign(
      { sub: 'test_user', email: 'aluno.teste@example.invalid', name: 'Test User', role: 'student', productId: id, companyId: req.companyId, test: true },
      product.appSecret,
      { expiresIn: '5m' }
    );

    const separator = product.appUrl.includes('?') ? '&' : '?';
    const testUrl = `${product.appUrl}${separator}token=${testToken}`;

    const start = Date.now();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);

    try {
      const response = await fetch(testUrl, { method: 'GET', redirect: 'manual', signal: controller.signal });
      clearTimeout(timeout);
      const latencyMs = Date.now() - start;
      return res.json({ reachable: response.status < 500, statusCode: response.status, latencyMs });
    } catch (fetchErr: any) {
      clearTimeout(timeout);
      const latencyMs = Date.now() - start;
      const isTimeout = fetchErr?.name === 'AbortError';
      return res.json({ reachable: false, statusCode: null, latencyMs, error: isTimeout ? 'Timeout (7s)' : fetchErr.message });
    }
  } catch (error) {
    console.error('Test SSO error:', error);
    res.status(500).json({ error: 'Failed to test SSO connection' });
  }
});

// DELETE /api/v1/products/:id
router.delete('/:id', tenantMiddleware(false), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    // Auto-resolve
    if (!req.projectId) await resolveProjectId(req, res);

    let ref;
    if (req.projectId) {
      const db = getDb();
      ref = db.collection('companies').doc(req.companyId!)
        .collection('projects').doc(req.projectId!)
        .collection('products').doc(id);
      const doc = await ref.get();
      if (!doc.exists) ref = null;
    }

    if (!ref) {
      const found = await findProduct(req.companyId!, id);
      if (!found) return res.status(404).json({ error: 'Product not found' });
      ref = found.ref;
    }

    // Toggle do admin: manter o produto visível para alunos já matriculados
    // mesmo após arquivar. Default = false (some para o aluno).
    const keepVisibleToStudents =
      req.query.keepVisibleToStudents === 'true' || (req.body && req.body.keepVisibleToStudents === true);

    await ref.update({
      status: 'archived',
      archivedAt: new Date(),
      updatedAt: new Date(),
      keepVisibleToStudents,
    });

    res.json({ success: true });
  } catch (error) {
    console.error('Delete product error:', error);
    res.status(500).json({ error: 'Failed to delete product' });
  }
});

// GET /api/v1/products/:id/checkout - Get checkout information
router.get('/:id/checkout', tenantMiddleware(false), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const db = getDb();

    if (!req.projectId) await resolveProjectId(req, res);

    let productDoc;
    if (req.projectId) {
      productDoc = await db
        .collection('companies').doc(req.companyId!)
        .collection('projects').doc(req.projectId!)
        .collection('products').doc(id)
        .get();
    }

    if (!productDoc || !productDoc.exists) {
      const found = await findProduct(req.companyId!, id);
      if (!found) return res.status(404).json({ error: 'Product not found' });
      productDoc = found.doc;
    }

    const productData = productDoc.data()!;

    // Return checkout information
    res.json({
      id,
      name: productData.name,
      description: productData.description,
      price: productData.price || 0,
      billingType: productData.billingType || 'one_time',
      subscriptionPeriod: productData.subscriptionPeriod,
      trialDays: productData.trialDays || 0,
      thumbnail: productData.thumbnail,
      checkoutUrl: productData.checkoutUrl || productData.checkoutConfig?.url,
      checkoutConfig: productData.checkoutConfig || {},
    });
  } catch (error) {
    console.error('Get checkout error:', error);
    res.status(500).json({ error: 'Failed to get checkout information' });
  }
});

// PUT /api/v1/products/:id/checkout - Checkout configuration
router.put('/:id/checkout', tenantMiddleware(false), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { orderBumps: _bumps, postPurchase: _postPurchase, ...checkoutConfig } = req.body;

    if (!req.projectId) await resolveProjectId(req, res);

    let ref;
    if (req.projectId) {
      const db = getDb();
      ref = db.collection('companies').doc(req.companyId!)
        .collection('projects').doc(req.projectId!)
        .collection('products').doc(id);
    }
    if (!ref) {
      const found = await findProduct(req.companyId!, id);
      if (!found) return res.status(404).json({ error: 'Product not found' });
      ref = found.ref;
    }

    await ref.update({ checkoutConfig, updatedAt: new Date() });

    // Checkout público é cacheado por oferta — bumps mudam o payload.
    try {
      const offersSnap = await ref.collection('offers').limit(50).get();
      for (const od of offersSnap.docs) {
        invalidatePrefix(cacheKey('checkout', od.id));
      }
    } catch (e) {
      console.error('checkout cache invalidate:', e);
    }

    res.json({ success: true, checkoutConfig });
  } catch (error) {
    console.error('Update checkout config error:', error);
    res.status(500).json({ error: 'Failed to update checkout config' });
  }
});

// GET /api/v1/products/:id/modules
router.get('/:id/modules', tenantMiddleware(false), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const db = getDb();

    if (!req.projectId) await resolveProjectId(req, res);

    let productRef;
    if (req.projectId) {
      productRef = db.collection('companies').doc(req.companyId!)
        .collection('projects').doc(req.projectId!)
        .collection('products').doc(id);
    }
    if (!productRef) {
      const found = await findProduct(req.companyId!, id);
      if (!found) return res.status(404).json({ error: 'Product not found' });
      productRef = found.ref;
    }

    // Get modules with submodules and lessons
    let modulesSnap;
    try {
      modulesSnap = await productRef.collection('modules').orderBy('order').get();
    } catch (e) {
      // Fallback if orderBy fails (no index or missing order field)
      console.warn('orderBy failed, fetching without order:', e);
      modulesSnap = await productRef.collection('modules').get();
    }
    
    const modules = await Promise.all(modulesSnap.docs.map(async (modDoc) => {
      const modData = modDoc.data();

      // Get direct lessons of the module
      let lessonsSnap;
      try {
        lessonsSnap = await modDoc.ref.collection('lessons').orderBy('order').get();
      } catch (e) {
        lessonsSnap = await modDoc.ref.collection('lessons').get();
      }
      const lessons = lessonsSnap.docs.map(l => ({ id: l.id, ...l.data() }));
      // Sort in memory if order field exists
      lessons.sort((a: any, b: any) => (a.order || 0) - (b.order || 0));

      // Get submodules with their lessons
      let submodules: any[] = [];
      try {
        let submodulesSnap;
        try {
          submodulesSnap = await modDoc.ref.collection('submodules').orderBy('order').get();
        } catch (e) {
          submodulesSnap = await modDoc.ref.collection('submodules').get();
        }
        submodules = await Promise.all(submodulesSnap.docs.map(async (subDoc) => {
          const subData = subDoc.data();
          let subLessonsSnap;
          try {
            subLessonsSnap = await subDoc.ref.collection('lessons').orderBy('order').get();
          } catch (e) {
            subLessonsSnap = await subDoc.ref.collection('lessons').get();
          }
          const subLessons = subLessonsSnap.docs.map(l => ({ id: l.id, ...l.data() }));
          // Sort in memory if order field exists
          subLessons.sort((a: any, b: any) => (a.order || 0) - (b.order || 0));
          return {
            id: subDoc.id,
            ...subData,
            lessons: subLessons,
          };
        }));
        // Sort submodules in memory
        submodules.sort((a: any, b: any) => (a.order || 0) - (b.order || 0));
      } catch (e) {
        // submodules collection may not exist
        console.warn('Error fetching submodules:', e);
      }

      return {
        id: modDoc.id,
        ...modData,
        lessons,
        submodules,
      };
    }));
    
    // Sort modules in memory
    modules.sort((a: any, b: any) => (a.order || 0) - (b.order || 0));

    res.json({ data: modules });
  } catch (error) {
    console.error('Get modules error:', error);
    res.status(500).json({ error: 'Failed to fetch modules' });
  }
});

// POST /api/v1/products/:id/modules
router.post('/:id/modules', tenantMiddleware(false), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    if (!req.projectId) await resolveProjectId(req, res);

    let productRef;
    if (req.projectId) {
      const db = getDb();
      productRef = db.collection('companies').doc(req.companyId!)
        .collection('projects').doc(req.projectId!)
        .collection('products').doc(id);
    }
    if (!productRef) {
      const found = await findProduct(req.companyId!, id);
      if (!found) return res.status(404).json({ error: 'Product not found' });
      productRef = found.ref;
    }

    const existingSnap = await productRef.collection('modules').get();
    const order = existingSnap.size + 1;

    const moduleData = {
      ...req.body,
      order,
      productId: id,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const docRef = await productRef.collection('modules').add(moduleData);

    res.status(201).json({ id: docRef.id, ...moduleData });
  } catch (error) {
    console.error('Create module error:', error);
    res.status(500).json({ error: 'Failed to create module' });
  }
});

// PUT /api/v1/products/:id/modules/:moduleId
router.put('/:id/modules/:moduleId', tenantMiddleware(false), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const { id, moduleId } = req.params;

    if (!req.projectId) await resolveProjectId(req, res);

    let productRef;
    if (req.projectId) {
      const db = getDb();
      productRef = db.collection('companies').doc(req.companyId!)
        .collection('projects').doc(req.projectId!)
        .collection('products').doc(id);
    }
    if (!productRef) {
      const found = await findProduct(req.companyId!, id);
      if (!found) return res.status(404).json({ error: 'Product not found' });
      productRef = found.ref;
    }

    const moduleRef = productRef.collection('modules').doc(moduleId);
    const moduleDoc = await moduleRef.get();
    if (!moduleDoc.exists) {
      return res.status(404).json({ error: 'Module not found' });
    }

    const updateData = { ...req.body, updatedAt: new Date().toISOString() };
    await moduleRef.update(updateData);

    res.json({ id: moduleId, ...moduleDoc.data(), ...updateData });
  } catch (error) {
    console.error('Update module error:', error);
    res.status(500).json({ error: 'Failed to update module' });
  }
});

// PUT /api/v1/products/:id/modules/reorder
router.put('/:id/modules/reorder', tenantMiddleware(false), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { moduleIds } = req.body;

    if (!Array.isArray(moduleIds)) {
      return res.status(400).json({ error: 'moduleIds must be an array' });
    }

    if (!req.projectId) await resolveProjectId(req, res);

    let productRef;
    if (req.projectId) {
      const db = getDb();
      productRef = db.collection('companies').doc(req.companyId!)
        .collection('projects').doc(req.projectId!)
        .collection('products').doc(id);
    }
    if (!productRef) {
      const found = await findProduct(req.companyId!, id);
      if (!found) return res.status(404).json({ error: 'Product not found' });
      productRef = found.ref;
    }

    const db = getDb();
    const batch = db.batch();

    // Update order for each module based on array position
    moduleIds.forEach((moduleId: string, index: number) => {
      const moduleRef = productRef.collection('modules').doc(moduleId);
      batch.update(moduleRef, { order: index + 1, updatedAt: new Date().toISOString() });
    });

    await batch.commit();
    res.json({ success: true });
  } catch (error) {
    console.error('Reorder modules error:', error);
    res.status(500).json({ error: 'Failed to reorder modules' });
  }
});

// DELETE /api/v1/products/:id/modules/:moduleId
router.delete('/:id/modules/:moduleId', tenantMiddleware(false), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const { id, moduleId } = req.params;

    if (!req.projectId) await resolveProjectId(req, res);

    let productRef;
    if (req.projectId) {
      const db = getDb();
      productRef = db.collection('companies').doc(req.companyId!)
        .collection('projects').doc(req.projectId!)
        .collection('products').doc(id);
    }
    if (!productRef) {
      const found = await findProduct(req.companyId!, id);
      if (!found) return res.status(404).json({ error: 'Product not found' });
      productRef = found.ref;
    }

    const moduleRef = productRef.collection('modules').doc(moduleId);
    const moduleDoc = await moduleRef.get();
    if (!moduleDoc.exists) {
      return res.status(404).json({ error: 'Module not found' });
    }

    const db = getDb();
    const batch = db.batch();

    // Delete all direct lessons in the module
    const lessonsSnap = await moduleRef.collection('lessons').get();
    lessonsSnap.docs.forEach(lessonDoc => {
      batch.delete(lessonDoc.ref);
    });

    // Delete all submodules and their lessons
    const submodulesSnap = await moduleRef.collection('submodules').get();
    for (const submoduleDoc of submodulesSnap.docs) {
      // Delete all lessons in each submodule
      const subLessonsSnap = await submoduleDoc.ref.collection('lessons').get();
      subLessonsSnap.docs.forEach(lessonDoc => {
        batch.delete(lessonDoc.ref);
      });
      // Delete the submodule itself
      batch.delete(submoduleDoc.ref);
    }

    // Delete the module itself
    batch.delete(moduleRef);

    // Commit all deletions atomically
    await batch.commit();
    res.json({ success: true });
  } catch (error) {
    console.error('Delete module error:', error);
    res.status(500).json({ error: 'Failed to delete module' });
  }
});

// PUT /api/v1/products/:id/modules/:moduleId/convert-to-submodule
router.put('/:id/modules/:moduleId/convert-to-submodule', tenantMiddleware(false), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const { id, moduleId } = req.params;
    const { targetModuleId, order } = req.body;

    if (!targetModuleId) {
      return res.status(400).json({ error: 'targetModuleId is required' });
    }

    if (!req.projectId) await resolveProjectId(req, res);

    let productRef;
    if (req.projectId) {
      const db = getDb();
      productRef = db.collection('companies').doc(req.companyId!)
        .collection('projects').doc(req.projectId!)
        .collection('products').doc(id);
    }
    if (!productRef) {
      const found = await findProduct(req.companyId!, id);
      if (!found) return res.status(404).json({ error: 'Product not found' });
      productRef = found.ref;
    }

    const db = getDb();
    const sourceModuleRef = productRef.collection('modules').doc(moduleId);
    const sourceModuleDoc = await sourceModuleRef.get();
    if (!sourceModuleDoc.exists) {
      return res.status(404).json({ error: 'Source module not found' });
    }

    const targetModuleRef = productRef.collection('modules').doc(targetModuleId);
    const targetModuleDoc = await targetModuleRef.get();
    if (!targetModuleDoc.exists) {
      return res.status(404).json({ error: 'Target module not found' });
    }

    if (moduleId === targetModuleId) {
      return res.status(400).json({ error: 'Cannot convert module to submodule of itself' });
    }

    const sourceData = sourceModuleDoc.data();
    const batch = db.batch();

    // Get all submodules and lessons from source module
    const sourceSubmodulesSnap = await sourceModuleRef.collection('submodules').get();
    const sourceLessonsSnap = await sourceModuleRef.collection('lessons').get();

    // Determine new order
    let newOrder = order;
    if (newOrder === undefined) {
      const targetSubmodulesSnap = await targetModuleRef.collection('submodules').get();
      newOrder = targetSubmodulesSnap.size + 1;
    }

    // Create submodule in target module
    const { productId: _, createdAt, updatedAt, order: __, ...submoduleData } = sourceData;
    const newSubmoduleRef = targetModuleRef.collection('submodules').doc();
    batch.set(newSubmoduleRef, {
      ...submoduleData,
      order: newOrder,
      createdAt: createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    // Move all submodules from source to new submodule
    for (const submoduleDoc of sourceSubmodulesSnap.docs) {
      const submoduleData = submoduleDoc.data();
      const newNestedSubmoduleRef = newSubmoduleRef.collection('submodules').doc();
      batch.set(newNestedSubmoduleRef, {
        ...submoduleData,
        updatedAt: new Date().toISOString(),
      });

      // Move lessons from nested submodule
      const nestedLessonsSnap = await submoduleDoc.ref.collection('lessons').get();
      for (const lessonDoc of nestedLessonsSnap.docs) {
        const lessonData = lessonDoc.data();
        const newLessonRef = newNestedSubmoduleRef.collection('lessons').doc();
        batch.set(newLessonRef, {
          ...lessonData,
          moduleId: targetModuleId,
          submoduleId: newSubmoduleRef.id,
          updatedAt: new Date().toISOString(),
        });
        batch.delete(lessonDoc.ref);
      }
      batch.delete(submoduleDoc.ref);
    }

    // Move all direct lessons from source to new submodule
    for (const lessonDoc of sourceLessonsSnap.docs) {
      const lessonData = lessonDoc.data();
      const newLessonRef = newSubmoduleRef.collection('lessons').doc();
      batch.set(newLessonRef, {
        ...lessonData,
        moduleId: targetModuleId,
        submoduleId: newSubmoduleRef.id,
        updatedAt: new Date().toISOString(),
      });
      batch.delete(lessonDoc.ref);
    }

    // Delete source module
    batch.delete(sourceModuleRef);

    await batch.commit();
    res.json({ success: true, submoduleId: newSubmoduleRef.id });
  } catch (error) {
    console.error('Convert module to submodule error:', error);
    res.status(500).json({ error: 'Failed to convert module to submodule' });
  }
});

export default router;
