import { publicStudentSettings } from '../../../utils/public-project-settings';
import { Router, Request, Response } from 'express';
import { FieldValue } from 'firebase-admin/firestore';
import { authMiddleware } from '../../../middleware/auth';
import { getDb } from '../../../config/firebase';
import { getCreditsSummary } from '../../../services/credits';
import { isProductHiddenFromStudents } from '../../../utils/productVisibility';

const router = Router();
router.use(authMiddleware('student'));

/** Conta as aulas publicadas de um produto (módulos + submódulos). */
async function countPublishedLessons(productRef: any): Promise<number> {
  let total = 0;
  const modsSnap = await productRef.collection('modules').get();
  for (const m of modsSnap.docs) {
    const lSnap = await m.ref.collection('lessons').get();
    total += lSnap.docs.filter((l: any) => {
      const ld = l.data();
      return ld.isPublished !== false && ld.status !== 'draft';
    }).length;
    const subSnap = await m.ref.collection('submodules').get();
    for (const s of subSnap.docs) {
      const slSnap = await s.ref.collection('lessons').get();
      total += slSnap.docs.filter((l: any) => {
        const ld = l.data();
        return ld.isPublished !== false && ld.status !== 'draft';
      }).length;
    }
  }
  return total;
}

/** Total de aulas + concluídas + % de um produto para o aluno. */
async function getProductProgress(
  productRef: any,
  customerId: string,
  productId: string,
  fallbackProgress = 0,
): Promise<{ lessonsCount: number; completedLessons: number; progress: number }> {
  const db = getDb();
  const lessonsCount = await countPublishedLessons(productRef);
  const progDoc = await db.collection('customers').doc(customerId)
    .collection('progress').doc(productId).get();
  const completedLessons = (progDoc.data()?.completedLessons || []).length;
  const progress = lessonsCount > 0
    ? Math.round((completedLessons / lessonsCount) * 100)
    : fallbackProgress;
  return { lessonsCount, completedLessons, progress };
}

/** Ofertas marcadas para aparecer na área de membros (pacotes/upgrades) de um produto. */
async function getMemberAreaOffers(companyId: string, projectId: string, productId: string) {
  const db = getDb();
  const snap = await db
    .collection('companies').doc(companyId)
    .collection('projects').doc(projectId)
    .collection('products').doc(productId)
    .collection('offers')
    .get();
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }) as Record<string, any>)
    .filter((o) => o.visibility?.memberArea === true && o.status !== 'inactive' && o.isActive !== false)
    .map((o) => ({
      id: o.id as string,
      slug: (o.slug || o.id) as string,
      name: (o.name || 'Pacote') as string,
      description: o.description || '',
      price: o.price ?? null,
      originalPrice: o.originalPrice ?? null,
      billingType: o.billingType || 'one_time',
      creditsGranted: Number(o.creditsGranted ?? 0),
    }))
    .sort((a, b) => (a.price ?? 0) - (b.price ?? 0));
}

// GET /api/v1/student/home
router.get('/home', async (req: Request, res: Response) => {
  try {
    const db = getDb();
    const user = req.user!;
    const customerId = user.customerId || user.id;
    const companyId = user.companyId;
    const projectId = user.projectId;

    // Get enrollments with full product data
    const enrollSnap = await db.collection('customers').doc(customerId)
      .collection('enrollments').get();

    const myProducts = await Promise.all(enrollSnap.docs.map(async (enrollDoc) => {
      const enrollment = enrollDoc.data();
      if (!enrollment.companyId || !enrollment.projectId || !enrollment.productId) {
        return null;
      }
      // Plano/assinatura expirado: mantém o produto visível (marcado), para o aluno
      // poder abrir e ver o aviso de renovação. O acesso ao conteúdo continua bloqueado.
      const isExpired = !!(enrollment.expiresAt && new Date(enrollment.expiresAt) < new Date());
      try {
        const productDoc = await db
          .collection('companies').doc(enrollment.companyId)
          .collection('projects').doc(enrollment.projectId)
          .collection('products').doc(enrollment.productId)
          .get();

        // Produtos em rascunho/fora do ar somem para alunos. Produto arquivado
        // só aparece se o admin escolheu manter visível para matriculados.
        const pData = productDoc.data();
        if (productDoc.exists && !isProductHiddenFromStudents(pData)) {
          return {
            id: productDoc.id,
            ...pData,
            progress: enrollment.progress || 0,
            lastAccessAt: enrollment.lastAccessAt,
            expired: isExpired,
            expiresAt: enrollment.expiresAt || null,
            renewalOfferId: enrollment.renewalOfferId || null,
          };
        }
      } catch (e) {
        console.error('Error fetching product:', e);
      }
      return null;
    }));

    const validProducts = myProducts.filter(Boolean);

    // Ordena por última atividade real (mais recente primeiro) — assim o "continue"
    // da Home reflete o que o aluno acessou por último, inclusive produtos tipo "app".
    const ts = (v: any) => (v?.lastAccessAt ? new Date(v.lastAccessAt).getTime() : 0);
    validProducts.sort((a: any, b: any) => ts(b) - ts(a));

    // Get recent progress for continue watching
    let continueWatching: any[] = [];
    if (validProducts.length > 0) {
      const progressSnap = await db.collection('customers').doc(customerId)
        .collection('progress').orderBy('lastAccessAt', 'desc').limit(5).get();

      continueWatching = await Promise.all(progressSnap.docs.map(async (progressDoc) => {
        const progress = progressDoc.data();
        const product = validProducts.find((p: any) => p.id === progress.productId);
        return product ? { ...product, ...progress } : null;
      }));
      continueWatching = continueWatching.filter(Boolean);
    }

    // Get showcase products (products with showInShowcase=true in the same project)
    let showcase: any[] = [];
    if (projectId && companyId) {
      const projectRef = db.collection('companies').doc(companyId).collection('projects').doc(projectId);
      const [projectDoc, showcaseSnap] = await Promise.all([
        projectRef.get(),
        projectRef.collection('products')
        .where('showInShowcase', '==', true)
        .where('status', '==', 'published')
        .get(),
      ]);
      const payDomain = String(projectDoc.data()?.payDomain || '').replace(/^https?:\/\//, '').replace(/\/$/, '');

      // Filter out already enrolled products
      const enrolledProductIds = validProducts.map((p: any) => p.id);
      const rawShowcase = showcaseSnap.docs.filter(doc => !enrolledProductIds.includes(doc.id));

      // Enrich each showcase product with checkoutUrl and price from its offers
      showcase = await Promise.all(rawShowcase.map(async (doc) => {
        const data = doc.data();
        let checkoutUrl: string | null = data.checkoutUrl || null;
        let checkoutExternalUrl: string | null = null;
        let price: number | null = data.price ?? null;

        try {
          const offersSnap = await doc.ref.collection('offers').get();
          const activeOffers = offersSnap.docs.filter(o => {
            const od = o.data();
            return od.status !== 'inactive' && od.isActive !== false;
          });

          // Use admin-selected offer or fall back to main/first active offer
          const selectedOfferDoc = data.showcaseOfferId
            ? offersSnap.docs.find(o => o.id === data.showcaseOfferId)
            : (activeOffers.find(o => o.data().isMain) || activeOffers[0]);

          if (selectedOfferDoc) {
            checkoutUrl = `/checkout/${selectedOfferDoc.id}`;
            checkoutExternalUrl = payDomain ? `https://${payDomain}${checkoutUrl}` : checkoutUrl;
            // Only expose price if showPriceInShowcase is not explicitly false
            if (data.showPriceInShowcase !== false) {
              const od = selectedOfferDoc.data();
              price = typeof od.price === 'number' ? Math.round(od.price * 100) : price;
            } else {
              price = null;
            }
          }
        } catch (e) {
          console.warn('Error fetching offers for showcase product:', doc.id, e);
        }

        // Produto grátis: calcula o progresso do aluno (sem matrícula) para mostrar no card.
        const isFree = data.settings?.isFree === true;
        let progress = 0;
        if (isFree) {
          try {
            const progDoc = await db.collection('customers').doc(customerId)
              .collection('progress').doc(doc.id).get();
            const completed = (progDoc.data()?.completedLessons || []).length;
            let total = 0;
            const modsSnap = await doc.ref.collection('modules').get();
            for (const m of modsSnap.docs) {
              const lSnap = await m.ref.collection('lessons').get();
              total += lSnap.docs.filter(l => {
                const ld = l.data();
                return ld.isPublished !== false && ld.status !== 'draft';
              }).length;
              const subSnap = await m.ref.collection('submodules').get();
              for (const s of subSnap.docs) {
                const slSnap = await s.ref.collection('lessons').get();
                total += slSnap.docs.filter(l => {
                  const ld = l.data();
                  return ld.isPublished !== false && ld.status !== 'draft';
                }).length;
              }
            }
            progress = total > 0 ? Math.round((completed / total) * 100) : 0;
          } catch (e) {
            console.warn('Error computing free product progress:', doc.id, e);
          }
        }

        const createdAt = data.createdAt?.toDate?.().toISOString() || data.createdAt || null;
        const updatedAt = data.updatedAt?.toDate?.().toISOString() || data.updatedAt || createdAt;
        const newProductNotificationAt = data.newProductNotificationAt?.toDate?.().toISOString()
          || data.newProductNotificationAt
          || null;
        return {
          id: doc.id,
          ...data,
          createdAt,
          updatedAt,
          newProductNotificationAt,
          checkoutUrl,
          checkoutExternalUrl,
          price,
          isFree,
          progress,
        };
      }));
    }

    res.json({
      welcome: true,
      myProducts: validProducts,
      continueWatching,
      showcase,
      recentLessons: [],
    });
  } catch (error) {
    console.error('Student home error:', error);
    res.status(500).json({ error: 'Failed to load home' });
  }
});

// GET /api/v1/student/products
router.get('/products', async (req: Request, res: Response) => {
  try {
    const db = getDb();
    const customerId = req.user!.customerId || req.user!.id;

    const enrollSnap = await db.collection('customers').doc(customerId)
      .collection('enrollments').get();

    const productsRaw = await Promise.all(enrollSnap.docs.map(async (enrollDoc) => {
      const enrollment = enrollDoc.data();
      // Only process enrollments with valid product references
      if (!enrollment.companyId || !enrollment.projectId || !enrollment.productId) {
        return null; // Skip invalid/legacy enrollments
      }
      try {
        const productDoc = await db
          .collection('companies').doc(enrollment.companyId)
          .collection('projects').doc(enrollment.projectId)
          .collection('products').doc(enrollment.productId)
          .get();

        // Produtos em rascunho/fora do ar somem para alunos. Produto arquivado
        // só aparece se o admin manteve visível para matriculados.
        const pData = productDoc.data();
        if (productDoc.exists && !isProductHiddenFromStudents(pData)) {
          const prog = await getProductProgress(
            productDoc.ref, customerId, productDoc.id, enrollment.progress || 0,
          );
          return {
            id: productDoc.id,
            ...pData,
            enrollmentId: enrollDoc.id,
            lessonsCount: prog.lessonsCount,
            completedLessons: prog.completedLessons,
            progress: prog.progress,
            lastAccess: enrollment.lastAccessAt,
          };
        }
      } catch (e) {
        // Product lookup failed, skip
      }
      return null; // Product doesn't exist, skip
    }));

    const products = productsRaw.filter(Boolean) as any[];

    // Produtos grátis do projeto do aluno entram em "Meus Produtos" mesmo sem
    // matrícula — o acesso é liberado a todos. (Mesma regra da home.)
    const user = req.user!;
    if (user.companyId && user.projectId) {
      try {
        const enrolledIds = new Set(products.map((p) => p.id));
        const projProductsSnap = await db
          .collection('companies').doc(user.companyId)
          .collection('projects').doc(user.projectId)
          .collection('products')
          .where('status', '==', 'published')
          .get();

        for (const doc of projProductsSnap.docs) {
          const data = doc.data();
          if (data.settings?.isFree !== true) continue;
          if (enrolledIds.has(doc.id)) continue;
          if (isProductHiddenFromStudents(data)) continue;

          const prog = await getProductProgress(doc.ref, customerId, doc.id, 0);
          products.push({
            id: doc.id,
            ...data,
            isFree: true,
            lessonsCount: prog.lessonsCount,
            completedLessons: prog.completedLessons,
            progress: prog.progress,
          });
        }
      } catch (e) {
        console.warn('Free products in /products failed:', e);
      }
    }

    res.json({ data: products });
  } catch (error) {
    console.error('Student products error:', error);
    res.status(500).json({ error: 'Failed to fetch products' });
  }
});

// GET /api/v1/student/products/:id
router.get('/products/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const db = getDb();
    const user = req.user!;

    const customerId = user.customerId || user.id;

    // Find enrollment to get product path (produto grátis dispensa matrícula)
    const enrollSnap = await db.collection('customers').doc(customerId)
      .collection('enrollments').where('productId', '==', id).limit(1).get();
    const enrollment: any = enrollSnap.empty ? null : enrollSnap.docs[0].data();

    // Sem matrícula, localiza o produto pelo tenant do próprio aluno logado.
    const companyId = enrollment?.companyId || user.companyId;
    const projectId = enrollment?.projectId || user.projectId;

    const productDoc = await db
      .collection('companies').doc(companyId)
      .collection('projects').doc(projectId)
      .collection('products').doc(id)
      .get();

    if (!productDoc.exists) return res.status(404).json({ error: 'Product not found' });

    const productData = productDoc.data() || {};
    const isFreeProduct = productData.settings?.isFree === true;

    // Produto grátis: acesso liberado para qualquer aluno logado, sem matrícula.
    // Os demais produtos continuam exigindo matrícula.
    if (!enrollment && !isFreeProduct) {
      return res.status(403).json({ error: 'Not enrolled in this product' });
    }

    // Produto em rascunho/fora do ar → tratar como inexistente para o aluno.
    // Arquivado segue a regra antiga de keepVisibleToStudents.
    if (isProductHiddenFromStudents(productData)) {
      return res.status(404).json({ error: 'Product not found' });
    }

    // Plano/assinatura expirado → bloqueia o acesso ao conteúdo.
    if (enrollment?.expiresAt && new Date(enrollment.expiresAt) < new Date()) {
      return res.status(403).json({
        error: 'subscription_expired',
        detail: 'Seu acesso a este produto expirou. Renove para continuar.',
        renewalOfferId: enrollment.renewalOfferId || null,
        expiresAt: enrollment.expiresAt,
      });
    }

    // Get modules with submodules and lessons
    let modulesSnap;
    try {
      modulesSnap = await productDoc.ref.collection('modules').orderBy('order').get();
    } catch (e) {
      // Fallback if orderBy fails (no index or missing order field)
      console.warn('orderBy failed, fetching without order:', e);
      modulesSnap = await productDoc.ref.collection('modules').get();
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
      const lessons = lessonsSnap.docs
        .map(l => ({ id: l.id, ...l.data() }))
        .filter((l: any) => l.isPublished !== false && l.status !== 'draft');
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
          const subLessons = subLessonsSnap.docs
            .map(l => ({ id: l.id, ...l.data() }))
            .filter((l: any) => l.isPublished !== false && l.status !== 'draft');
          // Sort in memory if order field exists
          subLessons.sort((a: any, b: any) => (a.order || 0) - (b.order || 0));
          return {
            id: subDoc.id,
            ...subData,
            coverImage: subData.coverImage || subData.thumbnail || null,
            thumbnail: subData.coverImage || subData.thumbnail || '/placeholder-thumbnail.svg',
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
        coverImage: modData.coverImage || modData.thumbnail || null,
        thumbnail: modData.coverImage || modData.thumbnail || '/placeholder-thumbnail.svg',
        lessons,
        submodules,
      };
    }));
    
    // Sort modules in memory
    modules.sort((a: any, b: any) => (a.order || 0) - (b.order || 0));

    // Liberação programada (drip): marca cada módulo como bloqueado conforme seu
    // releaseType/releaseDays e a data de matrícula do aluno (enrollment.createdAt).
    // 'released' (ou sem config) = liberado; 'days_after' = N dias após a matrícula;
    // 'specific_date' = a partir de uma data fixa. O bloqueio propaga para as aulas.
    const enrolledAtMs = enrollment?.createdAt ? new Date(enrollment.createdAt).getTime() : Date.now();
    const nowMs = Date.now();
    // Data de liberação (ms) de uma entidade (módulo/submódulo/aula) com release programado.
    const releaseMsOf = (x: any): number | null => {
      if (x?.releaseType === 'days_after' && typeof x.releaseDays === 'number') {
        return enrolledAtMs + x.releaseDays * 86400000;
      }
      if (x?.releaseType === 'specific_date' && x.releaseDate) {
        return new Date(x.releaseDate).getTime();
      }
      return null;
    };
    for (const mod of modules as any[]) {
      const modMs = releaseMsOf(mod);
      const modLocked = modMs !== null && nowMs < modMs;
      mod.locked = modLocked;
      mod.releaseAt = modMs !== null ? new Date(modMs).toISOString() : null;
      // Liberação por AULA: bloqueada se o módulo está bloqueado OU se a própria
      // aula tem liberação programada ainda não atingida.
      const applyLesson = (l: any, parentLocked: boolean, parentReleaseAt: string | null) => {
        const lMs = releaseMsOf(l);
        const lLocked = parentLocked || (lMs !== null && nowMs < lMs);
        l.locked = lLocked;
        l.releaseAt = parentLocked ? parentReleaseAt : (lMs !== null ? new Date(lMs).toISOString() : null);
      };
      (mod.lessons || []).forEach((l: any) => applyLesson(l, modLocked, mod.releaseAt));
      (mod.submodules || []).forEach((s: any) => {
        const sMs = releaseMsOf(s);
        s.locked = modLocked || (sMs !== null && nowMs < sMs);
        s.releaseAt = modLocked ? mod.releaseAt : (sMs !== null ? new Date(sMs).toISOString() : null);
        (s.lessons || []).forEach((l: any) => applyLesson(l, s.locked, s.releaseAt));
      });
    }

    // Créditos (se o produto cobra) + ofertas disponíveis na área de membros
    const creditsCfg = (productData?.settings?.credits || {}) as { enabled?: boolean };
    const [creditsSummary, memberOffers] = await Promise.all([
      creditsCfg.enabled
        ? getCreditsSummary(customerId, id)
        : Promise.resolve(null),
      getMemberAreaOffers(companyId, projectId, id),
    ]);

    // Progresso: matriculados usam o enrollment; produto grátis (sem matrícula) lê a
    // coleção de progresso do aluno e calcula a % sobre o total de aulas publicadas.
    let progress: number = enrollment?.progress || 0;
    let completedLessons: string[] = enrollment?.completedLessons || [];
    if (!enrollment) {
      const progDoc = await db.collection('customers').doc(customerId)
        .collection('progress').doc(id).get();
      completedLessons = progDoc.data()?.completedLessons || [];
      const totalLessons = (modules as any[]).reduce(
        (sum, m) =>
          sum +
          (m.lessons?.length || 0) +
          (m.submodules || []).reduce((s: number, sm: any) => s + (sm.lessons?.length || 0), 0),
        0,
      );
      progress = totalLessons > 0 ? Math.round((completedLessons.length / totalLessons) * 100) : 0;
    }

    res.json({
      id: productDoc.id,
      ...productData,
      modules,
      progress,
      completedLessons,
      credits: creditsSummary, // { balance, totalGranted, totalUsed } ou null se produto não cobra
      memberOffers, // ofertas (pacotes) para comprar dentro da área de membros
    });
  } catch (error) {
    console.error('Student product detail error:', error);
    res.status(500).json({ error: 'Failed to fetch product' });
  }
});

// GET /api/v1/student/lessons/:id
router.get('/lessons/:id', async (req: Request, res: Response) => {
  try {
    const db = getDb();
    const lessonId = req.params.id;

    // Fast path: indexed lookup by the denormalized `id` field (collection-group scoped),
    // returning a single doc instead of scanning every lesson in the database.
    // Falls back to a full scan only if the indexed query is unavailable or the lesson
    // predates the `id` backfill — keeps behavior correct in every case.
    let doc: FirebaseFirestore.QueryDocumentSnapshot | undefined;
    try {
      const fast = await db.collectionGroup('lessons').where('id', '==', lessonId).limit(1).get();
      doc = fast.docs[0];
    } catch (e) {
      console.warn('Lesson fast lookup unavailable, falling back to full scan:', (e as Error).message);
    }
    if (!doc) {
      const snapshot = await db.collectionGroup('lessons').get();
      doc = snapshot.docs.find(d => d.id === lessonId);
    }

    if (!doc) {
      return res.status(404).json({ error: 'Lesson not found' });
    }

    // Get lesson data with content blocks
    const lessonData = doc.data();

    // Block access to unpublished lessons
    if (lessonData.isPublished === false || lessonData.status === 'draft') {
      return res.status(403).json({ error: 'Lesson not available' });
    }

    // Exige matrícula ativa e não-expirada no produto dono da aula.
    // Caminho: companies/{c}/projects/{p}/products/{prod}/.../lessons/{id}
    const pathParts = doc.ref.path.split('/');
    const prodIdx = pathParts.indexOf('products');
    const lessonProductId = prodIdx >= 0 ? pathParts[prodIdx + 1] : null;
    if (lessonProductId) {
      const productDoc = await db.doc(pathParts.slice(0, prodIdx + 2).join('/')).get();
      if (!productDoc.exists || isProductHiddenFromStudents(productDoc.data())) {
        return res.status(403).json({ error: 'Lesson not available' });
      }

      // Produto grátis: qualquer aluno logado acessa a aula sem matrícula.
      const isFreeProduct = productDoc.data()?.settings?.isFree === true;
      const user = req.user!;
      const enrollDoc = await db.collection('customers').doc(user.customerId || user.id)
        .collection('enrollments').doc(lessonProductId).get();
      const enroll = enrollDoc.data();
      if (!isFreeProduct && (!enrollDoc.exists || enroll?.status === 'inactive')) {
        return res.status(403).json({ error: 'Not enrolled in this product' });
      }
      if (enroll?.expiresAt && new Date(enroll.expiresAt) < new Date()) {
        return res.status(403).json({ error: 'subscription_expired', detail: 'Seu acesso a este produto expirou. Renove para continuar.' });
      }

      // Liberação programada (drip): impede abrir direto (via URL) uma aula cujo
      // módulo ainda não foi liberado para este aluno, conforme releaseType/releaseDays.
      const modIdx = pathParts.indexOf('modules');
      if (modIdx >= 0 && enroll?.createdAt) {
        const moduleDoc = await db.doc(pathParts.slice(0, modIdx + 2).join('/')).get();
        const m = moduleDoc.data();
        let releaseAtMs: number | null = null;
        if (m?.releaseType === 'days_after' && typeof m.releaseDays === 'number') {
          releaseAtMs = new Date(enroll.createdAt).getTime() + m.releaseDays * 86400000;
        } else if (m?.releaseType === 'specific_date' && m.releaseDate) {
          releaseAtMs = new Date(m.releaseDate).getTime();
        }
        if (releaseAtMs !== null && Date.now() < releaseAtMs) {
          return res.status(403).json({
            error: 'content_locked',
            detail: 'Este conteúdo ainda não foi liberado.',
            releaseAt: new Date(releaseAtMs).toISOString(),
          });
        }
      }

      // Liberação programada em nível de AULA (drip por aula dentro de um módulo).
      if (enroll?.createdAt) {
        let lRelMs: number | null = null;
        if (lessonData.releaseType === 'days_after' && typeof lessonData.releaseDays === 'number') {
          lRelMs = new Date(enroll.createdAt).getTime() + lessonData.releaseDays * 86400000;
        } else if (lessonData.releaseType === 'specific_date' && lessonData.releaseDate) {
          lRelMs = new Date(lessonData.releaseDate).getTime();
        }
        if (lRelMs !== null && Date.now() < lRelMs) {
          return res.status(403).json({
            error: 'content_locked',
            detail: 'Este conteúdo ainda não foi liberado.',
            releaseAt: new Date(lRelMs).toISOString(),
          });
        }
      }
    }

    const contentBlocks = lessonData.contentBlocks || [];

    res.json({
      id: doc.id,
      ...lessonData,
      contentBlocks
    });
  } catch (error) {
    console.error('Student lesson error:', error);
    res.status(500).json({ error: 'Failed to fetch lesson' });
  }
});

// POST /api/v1/student/lessons/:id/complete
router.post('/lessons/:id/complete', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { productId } = req.body;
    const db = getDb();
    const customerId = req.user!.customerId || req.user!.id;

    if (!productId) return res.status(400).json({ error: 'productId is required' });

    const progressRef = db.collection('customers').doc(customerId)
      .collection('progress').doc(productId);

    const progressDoc = await progressRef.get();
    const completedLessons: string[] = progressDoc.exists
      ? (progressDoc.data()?.completedLessons || [])
      : [];

    if (!completedLessons.includes(id)) {
      completedLessons.push(id);
    }

    await progressRef.set({
      productId,
      completedLessons,
      lastLessonId: id,
      lastAccessAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }, { merge: true });

    // Registro leve de estudo (não altera conclusão). Falha não bloqueia o aluno.
    try {
      const today = new Date().toISOString().slice(0, 10);
      await db.collection('customers').doc(customerId).set({
        [`studyLog.${today}`]: FieldValue.increment(15),
        lastStudyAt: new Date().toISOString(),
      }, { merge: true });
    } catch (e) {
      console.warn('studyLog update skipped:', e);
    }

    // Update enrollment progress too
    const enrollSnap = await db.collection('customers').doc(customerId)
      .collection('enrollments').where('productId', '==', productId).limit(1).get();

    if (!enrollSnap.empty) {
      await enrollSnap.docs[0].ref.update({
        completedLessons,
        lastAccessAt: new Date().toISOString(),
      });
    }

    res.json({ success: true, completedLessons });
  } catch (error) {
    console.error('Complete lesson error:', error);
    res.status(500).json({ error: 'Failed to mark lesson complete' });
  }
});

router.post('/lessons/:id/uncomplete', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { productId } = req.body;
    const db = getDb();
    const customerId = req.user!.customerId || req.user!.id;

    if (!productId) return res.status(400).json({ error: 'productId is required' });

    const progressRef = db.collection('customers').doc(customerId)
      .collection('progress').doc(productId);

    const progressDoc = await progressRef.get();
    const completedLessons: string[] = progressDoc.exists
      ? (progressDoc.data()?.completedLessons || [])
      : [];

    const updatedLessons = completedLessons.filter(lessonId => lessonId !== id);

    await progressRef.set({
      productId,
      completedLessons: updatedLessons,
      lastLessonId: updatedLessons[updatedLessons.length - 1] || null,
      lastAccessAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }, { merge: true });

    const enrollSnap = await db.collection('customers').doc(customerId)
      .collection('enrollments').where('productId', '==', productId).limit(1).get();

    if (!enrollSnap.empty) {
      await enrollSnap.docs[0].ref.update({
        completedLessons: updatedLessons,
        lastAccessAt: new Date().toISOString(),
      });
    }

    res.json({ success: true, completedLessons: updatedLessons });
  } catch (error) {
    console.error('Uncomplete lesson error:', error);
    res.status(500).json({ error: 'Failed to uncomplete lesson' });
  }
});

// GET /api/v1/student/progress
router.get('/progress', async (req: Request, res: Response) => {
  try {
    const db = getDb();
    const user = req.user!;
    const customerId = user.customerId || user.id;
    const companyId = user.companyId;

    const progressSnap = await db.collection('customers').doc(customerId)
      .collection('progress').get();

    let products = progressSnap.docs.map(d => ({ id: d.id, ...d.data() }));

    // Enrich with product names from enrollments or products collection
    if (companyId) {
      const projectsSnap = await db.collection('companies').doc(companyId).collection('projects').get();
      const productNameMap: Record<string, string> = {};
      const visibleProductIds = new Set<string>();
      for (const projDoc of projectsSnap.docs) {
        const productsSnap = await projDoc.ref.collection('products').get();
        productsSnap.docs.forEach(pd => {
          const product = pd.data();
          if (!isProductHiddenFromStudents(product)) {
            productNameMap[pd.id] = product.name || pd.id;
            visibleProductIds.add(pd.id);
          }
        });
      }
      products = products.filter((p: any) => !p.productId || visibleProductIds.has(p.productId));
      products.forEach((p: any) => {
        if (p.productId && productNameMap[p.productId]) {
          p.productName = productNameMap[p.productId];
        }
      });
    }

    // `overall` permanece CONTAGEM (compatível com telas que já usam esse campo).
    const totalCompleted = products.reduce((sum: number, p: any) => {
      const done = p.completedLessons;
      return sum + (Array.isArray(done) ? done.length : (typeof done === 'number' ? done : 0));
    }, 0);
    const totalLessons = products.reduce((sum: number, p: any) => {
      const n = Number(p.totalLessons || p.lessonsCount || 0);
      return sum + (Number.isFinite(n) ? n : 0);
    }, 0);
    const overallPercent = totalLessons > 0
      ? Math.round((totalCompleted / totalLessons) * 100)
      : 0;

    let studyLog: Record<string, number> = {};
    try {
      const customerDoc = await db.collection('customers').doc(customerId).get();
      studyLog = (customerDoc.data()?.studyLog || {}) as Record<string, number>;
    } catch { /* optional */ }

    const weekdayLabels = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
    const weeklyStudyTime = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setHours(12, 0, 0, 0);
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const minutes = Number(studyLog[key] || 0);
      weeklyStudyTime.push({
        day: weekdayLabels[d.getDay()],
        hours: Math.round((minutes / 60) * 10) / 10,
      });
    }

    let streak = 0;
    const cursor = new Date();
    cursor.setHours(12, 0, 0, 0);
    for (let i = 0; i < 60; i++) {
      const key = cursor.toISOString().slice(0, 10);
      if (Number(studyLog[key] || 0) > 0) {
        streak += 1;
        cursor.setDate(cursor.getDate() - 1);
      } else if (i === 0) {
        cursor.setDate(cursor.getDate() - 1);
      } else {
        break;
      }
    }
    if (streak === 0) {
      const accessDays = new Set(
        products
          .map((p: any) => String(p.lastAccessAt || '').slice(0, 10))
          .filter((d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d))
      );
      const c2 = new Date();
      c2.setHours(12, 0, 0, 0);
      for (let i = 0; i < 30; i++) {
        const key = c2.toISOString().slice(0, 10);
        if (accessDays.has(key)) {
          streak += 1;
          c2.setDate(c2.getDate() - 1);
        } else if (i === 0) {
          c2.setDate(c2.getDate() - 1);
        } else {
          break;
        }
      }
    }

    const finishedCourse = products.some((p: any) => Number(p.progress) === 100);
    const achievements = [
      { id: 'first_lesson', name: 'Primeira aula', icon: 'play', unlocked: totalCompleted >= 1 },
      { id: 'ten_lessons', name: '10 aulas', icon: 'target', unlocked: totalCompleted >= 10 },
      { id: 'streak_3', name: '3 dias seguidos', icon: 'flame', unlocked: streak >= 3 },
      { id: 'streak_7', name: '7 dias seguidos', icon: 'flame', unlocked: streak >= 7 },
      { id: 'first_course', name: 'Curso concluído', icon: 'award', unlocked: finishedCourse },
    ];

    res.json({
      overall: totalCompleted,
      overallPercent,
      products,
      weeklyStudyTime,
      streak,
      achievements,
    });
  } catch (error) {
    console.error('Student progress error:', error);
    res.json({ overall: 0, products: [] });
  }
});

// GET /api/v1/student/certificates
router.get('/certificates', async (req: Request, res: Response) => {
  try {
    const db = getDb();
    const customerId = req.user!.customerId || req.user!.id;

    let docs: any[] = [];
    try {
      const snapshot = await db.collection('certificates')
        .where('customerId', '==', customerId)
        .orderBy('issuedAt', 'desc')
        .get();
      docs = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
    } catch (indexError) {
      // Fallback without orderBy (composite index may not exist)
      const snapshot = await db.collection('certificates')
        .where('customerId', '==', customerId)
        .get();
      docs = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
    }

    res.json({ data: docs });
  } catch (error) {
    console.error('Student certificates error:', error);
    res.json({ data: [] });
  }
});

// GET /api/v1/student/certificates/:id/download
router.get('/certificates/:id/download', async (req: Request, res: Response) => {
  try {
    const db = getDb();
    const doc = await db.collection('certificates').doc(req.params.id).get();
    if (!doc.exists) return res.status(404).json({ error: 'Certificate not found' });

    const cert = doc.data()!;
    if (cert.customerId !== (req.user!.customerId || req.user!.id)) {
      return res.status(403).json({ error: 'Access denied' });
    }

    if (!cert.pdfStoragePath) {
      return res.status(404).json({ error: 'PDF not yet generated' });
    }

    const { generateSignedUrl } = await import('../../../config/storage');
    const url = await generateSignedUrl(
      process.env.GCS_BUCKET_FILES || '',
      cert.pdfStoragePath, 'read', 30
    );

    res.json({ url, expiresIn: '30 minutes' });
  } catch (error) {
    console.error('Download certificate error:', error);
    res.status(500).json({ error: 'Failed to download certificate' });
  }
});

// GET /api/v1/student/favorites
router.get('/favorites', async (req: Request, res: Response) => {
  try {
    const db = getDb();
    const customerId = req.user!.customerId || req.user!.id;

    const snapshot = await db.collection('customers').doc(customerId)
      .collection('favorites').orderBy('addedAt', 'desc').get();

    res.json({ data: snapshot.docs.map(d => ({ id: d.id, ...d.data() })) });
  } catch (error) {
    console.error('Get favorites error:', error);
    res.status(500).json({ error: 'Failed to fetch favorites' });
  }
});

// POST /api/v1/student/favorites
router.post('/favorites', async (req: Request, res: Response) => {
  try {
    const { lessonId, productId } = req.body;
    if (!lessonId) return res.status(400).json({ error: 'lessonId is required' });

    const db = getDb();
    const customerId = req.user!.customerId || req.user!.id;

    // Check if already favorited
    const existing = await db.collection('customers').doc(customerId)
      .collection('favorites').where('lessonId', '==', lessonId).limit(1).get();

    if (!existing.empty) {
      return res.json({ success: true, message: 'Already favorited' });
    }

    await db.collection('customers').doc(customerId).collection('favorites').add({
      lessonId,
      productId: productId || null,
      addedAt: new Date().toISOString(),
    });

    res.json({ success: true });
  } catch (error) {
    console.error('Add favorite error:', error);
    res.status(500).json({ error: 'Failed to add favorite' });
  }
});

// DELETE /api/v1/student/favorites/:id
router.delete('/favorites/:id', async (req: Request, res: Response) => {
  try {
    const db = getDb();
    const customerId = req.user!.customerId || req.user!.id;

    await db.collection('customers').doc(customerId)
      .collection('favorites').doc(req.params.id).delete();

    res.json({ success: true });
  } catch (error) {
    console.error('Remove favorite error:', error);
    res.status(500).json({ error: 'Failed to remove favorite' });
  }
});

// GET /api/v1/student/profile
router.get('/profile', async (req: Request, res: Response) => {
  try {
    const db = getDb();
    const doc = await db.collection('customers').doc(req.user!.customerId || req.user!.id).get();

    if (!doc.exists) return res.status(404).json({ error: 'Profile not found' });

    const { password, ...safeData } = doc.data()!;
    res.json({ id: doc.id, ...safeData, hasPassword: Boolean(password) });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ error: 'Failed to fetch profile' });
  }
});

// PUT /api/v1/student/profile
router.put('/profile', async (req: Request, res: Response) => {
  try {
    const { name, phone, avatar, notificationPrefs } = req.body;
    const db = getDb();
    const customerId = req.user!.customerId || req.user!.id;

    const updateData: any = { updatedAt: new Date().toISOString() };
    if (name) updateData.name = name;
    if (phone) updateData.phone = phone;
    if (avatar) updateData.avatar = avatar;
    if (notificationPrefs && typeof notificationPrefs === 'object') {
      updateData.notificationPrefs = {
        email: !!notificationPrefs.email,
        push: !!notificationPrefs.push,
      };
      if (notificationPrefs.push === false) {
        updateData.pushRevokedAt = new Date().toISOString();
      }
    }

    await db.collection('customers').doc(customerId).update(updateData);
    res.json({ success: true });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

// GET /api/v1/student/purchases
router.get('/purchases', async (req: Request, res: Response) => {
  try {
    const db = getDb();
    const customerId = req.user!.customerId || req.user!.id;
    const email = req.user!.email;
    let docs: FirebaseFirestore.QueryDocumentSnapshot[] = [];

    try {
      const snap = await db.collection('orders')
        .where('customerId', '==', customerId)
        .limit(50)
        .get();
      docs = snap.docs;
    } catch { /* fallback below */ }

    if (docs.length === 0 && email) {
      try {
        const snap = await db.collection('orders')
          .where('customerEmail', '==', email)
          .limit(50)
          .get();
        docs = snap.docs;
      } catch { /* empty */ }
    }

    const data = docs.map(d => {
      const o = d.data() as any;
      return {
        id: d.id,
        productName: o.productName || o.productId || 'Produto',
        amount: o.amount ?? o.total ?? 0,
        status: o.status || 'unknown',
        createdAt: o.createdAt || o.paidAt || null,
        billingType: o.billingType || o.paymentType || 'one_time',
        paymentMethod: o.paymentMethod || o.method || null,
      };
    }).sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));

    res.json({ data });
  } catch (error) {
    console.error('Student purchases error:', error);
    res.json({ data: [] });
  }
});

// GET /api/v1/student/subscriptions
router.get('/subscriptions', async (req: Request, res: Response) => {
  try {
    const db = getDb();
    const customerId = req.user!.customerId || req.user!.id;
    const email = req.user!.email;
    let docs: FirebaseFirestore.QueryDocumentSnapshot[] = [];

    try {
      const snap = await db.collection('orders')
        .where('customerId', '==', customerId)
        .limit(50)
        .get();
      docs = snap.docs;
    } catch { /* fallback */ }

    if (docs.length === 0 && email) {
      try {
        const snap = await db.collection('orders')
          .where('customerEmail', '==', email)
          .limit(50)
          .get();
        docs = snap.docs;
      } catch { /* empty */ }
    }

    const data = docs
      .map(d => ({ id: d.id, ...d.data() } as any))
      .filter((o) =>
        o.billingType === 'subscription' ||
        o.subscriptionId ||
        o.subscriptionStatus ||
        o.paymentType === 'subscription'
      )
      .map((o) => ({
        id: o.id,
        productName: o.productName || o.productId || 'Assinatura',
        amount: o.amount ?? o.recurringPrice ?? 0,
        status: o.subscriptionStatus || o.status || 'unknown',
        createdAt: o.createdAt || null,
        period: o.subscriptionPeriod || o.period || null,
      }));

    res.json({ data });
  } catch (error) {
    console.error('Student subscriptions error:', error);
    res.json({ data: [] });
  }
});

// GET /api/v1/student/lessons/:id/rating
router.get('/lessons/:id/rating', async (req: Request, res: Response) => {
  try {
    const productId = String(req.query.productId || '');
    if (!productId) return res.json({ rating: 0 });
    const db = getDb();
    const customerId = req.user!.customerId || req.user!.id;
    const doc = await db.collection('customers').doc(customerId)
      .collection('progress').doc(productId).get();
    const ratings = doc.data()?.lessonRatings || {};
    res.json({ rating: Number(ratings[req.params.id] || 0) });
  } catch {
    res.json({ rating: 0 });
  }
});

// POST /api/v1/student/lessons/:id/rate
router.post('/lessons/:id/rate', async (req: Request, res: Response) => {
  try {
    const lessonId = req.params.id;
    const { productId, rating } = req.body || {};
    const n = Number(rating);
    if (!productId || !Number.isFinite(n) || n < 1 || n > 5) {
      return res.status(400).json({ error: 'productId and rating (1-5) are required' });
    }

    const db = getDb();
    const customerId = req.user!.customerId || req.user!.id;
    await db.collection('customers').doc(customerId)
      .collection('progress').doc(productId)
      .set({
        productId,
        [`lessonRatings.${lessonId}`]: Math.round(n),
        updatedAt: new Date().toISOString(),
      }, { merge: true });

    res.json({ success: true, rating: Math.round(n) });
  } catch (error) {
    console.error('Rate lesson error:', error);
    res.status(500).json({ error: 'Failed to save rating' });
  }
});

// GET /api/v1/student/tickets
router.get('/tickets', async (req: Request, res: Response) => {
  try {
    const db = getDb();
    const customerId = req.user!.customerId || req.user!.id;

    let docs: any[] = [];
    try {
      const snapshot = await db.collection('tickets')
        .where('customerId', '==', customerId)
        .orderBy('createdAt', 'desc')
        .get();
      docs = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
    } catch (indexError) {
      const snapshot = await db.collection('tickets')
        .where('customerId', '==', customerId)
        .get();
      docs = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
    }

    // Include messages for each ticket
    const ticketsWithMessages = await Promise.all(docs.map(async (ticket: any) => {
      const messagesSnap = await db.collection('tickets').doc(ticket.id)
        .collection('messages')
        .orderBy('createdAt', 'asc')
        .get();
      const messages = messagesSnap.docs.map(d => ({ id: d.id, ...d.data() }));
      return { ...ticket, messages };
    }));

    res.json({ data: ticketsWithMessages });
  } catch (error) {
    console.error('Student tickets error:', error);
    res.json({ data: [] });
  }
});

// POST /api/v1/student/tickets
router.post('/tickets', async (req: Request, res: Response) => {
  try {
    const { subject, message, type } = req.body;
    if (!subject || !message) return res.status(400).json({ error: 'subject and message are required' });

    const db = getDb();
    const user = req.user!;

    const ticketData = {
      subject,
      type: type || 'support',
      priority: 'medium',
      status: 'open',
      customerId: user.customerId || user.id,
      customerEmail: user.email,
      companyId: user.companyId,
      projectId: user.projectId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const docRef = await db.collection('tickets').add(ticketData);

    await db.collection('tickets').doc(docRef.id).collection('messages').add({
      content: message,
      sender: 'customer',
      senderEmail: user.email,
      createdAt: new Date().toISOString(),
    });

    res.status(201).json({ id: docRef.id, ...ticketData });
  } catch (error) {
    console.error('Create student ticket error:', error);
    res.status(500).json({ error: 'Failed to create ticket' });
  }
});

// GET /api/v1/student/project-config - public branding/theme for student area
router.get('/project-config', async (req: Request, res: Response) => {
  res.set('Cache-Control', 'private, no-store');
  try {
    const db = getDb();
    const user = req.user!;
    const projectId = user.projectId;
    const companyId = user.companyId;

    if (!projectId || !companyId) {
      return res.json({ theme: {}, settings: {}, branding: {} });
    }

    const projectDoc = await db.collection('companies').doc(companyId)
      .collection('projects').doc(projectId).get();

    if (!projectDoc.exists) {
      return res.json({ theme: {}, settings: {}, branding: {} });
    }

    const project = projectDoc.data()!;
    res.json({
      name: project.name,
      theme: project.theme || {},
      settings: publicStudentSettings(project.settings),
      branding: project.branding || {},
    });
  } catch (error) {
    console.error('Student project-config error:', error);
    res.json({ theme: {}, settings: {}, branding: {} });
  }
});

export default router;
