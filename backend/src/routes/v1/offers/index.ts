import { Router, Request, Response } from 'express';
import { authMiddleware } from '../../../middleware/auth';
import { tenantMiddleware, validateTenantAccess } from '../../../middleware/tenant';
import { getDb } from '../../../config/firebase';
import { invalidatePrefix, cacheKey } from '../../../utils/ttl-cache';
import { z } from 'zod';

const router = Router();
router.use(authMiddleware(['admin', 'superadmin']));

// Campos numéricos opcionais: um input limpo no front chega como null/"" e o Zod
// (que só aceita number|undefined) rejeitava a oferta inteira (POST 400 → não persistia).
// Tratamos null/"" como ausente para não bloquear o salvamento.
const optionalNumber = (schema: z.ZodNumber = z.number()) =>
  z.preprocess((v) => (v === null || v === '' ? undefined : v), schema.optional());

// Firestore rejeita valores undefined no .add()/.update(). Como campos opcionais
// podem virar undefined após o parse, removemos as chaves undefined antes de gravar.
const stripUndefined = <T extends Record<string, any>>(obj: T): T =>
  Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as T;

const offerSchema = z.object({
  name: z.string().min(1),
  price: z.number().min(0),
  originalPrice: optionalNumber(),
  // 'monthly'/'yearly' são aceitos por compatibilidade com ofertas antigas; a UI usa one_time|subscription
  billingType: z.enum(['one_time', 'subscription', 'monthly', 'yearly']).default('one_time'),
  status: z.enum(['active', 'inactive', 'expired']).default('active'),
  maxUses: optionalNumber(),
  expiresAt: z.string().optional(),
  couponCode: z.string().optional(),
  checkoutUrl: z.string().optional(),
  description: z.string().optional(),
  installments: optionalNumber(),
  pixDiscount: optionalNumber(z.number().min(0).max(100)),
  isMain: z.boolean().optional(),
  isActive: z.boolean().optional(),
  slug: z.string().optional(),
  // Onde a oferta aparece. Default: só no checkout público.
  visibility: z.object({
    checkout: z.boolean().default(true),
    memberArea: z.boolean().default(false),
  }).optional(),
  // Pacote que concede créditos ao aluno (0 = não concede). Consumidos por uso de IA.
  creditsGranted: optionalNumber(z.number().min(0)),
  subscriptionConfig: z.object({
    period: z.enum(['monthly', 'quarterly', 'semiannual', 'annual']).optional(),
    recurringPrice: optionalNumber(),
    setupFee: optionalNumber(),
    trialDays: optionalNumber(),
    cancelPolicy: z.string().optional(),
    // Plano com validade fixa: cobra uma vez, expira ao fim do período e envia
    // o cliente para uma nova compra, inclusive quando o pagamento é no cartão.
    manualRenewal: z.boolean().optional(),
  }).optional(),
  // Bumps deste checkout (IDs em checkoutConfig.orderBumps). Ausente = todos os bumps do produto.
  orderBumpIds: z.array(z.string()).optional(),
});

// GET /api/v1/offers?productId=xxx
router.get('/', tenantMiddleware(true), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const { productId } = req.query;
    if (!productId) return res.status(400).json({ error: 'productId is required' });

    const db = getDb();
    const snapshot = await db
      .collection('companies').doc(req.companyId!)
      .collection('projects').doc(req.projectId!)
      .collection('products').doc(productId as string)
      .collection('offers')
      .orderBy('createdAt', 'desc')
      .get();

    const offers = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    res.json({ data: offers });
  } catch (error) {
    console.error('Get offers error:', error);
    res.status(500).json({ error: 'Failed to fetch offers' });
  }
});

// POST /api/v1/offers
router.post('/', tenantMiddleware(true), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const { productId } = req.query;
    if (!productId) return res.status(400).json({ error: 'productId query param is required' });

    const data = offerSchema.parse(req.body);
    const db = getDb();

    const offerData = stripUndefined({
      ...data,
      productId,
      companyId: req.companyId,
      projectId: req.projectId,
      usesCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    const docRef = await db
      .collection('companies').doc(req.companyId!)
      .collection('projects').doc(req.projectId!)
      .collection('products').doc(productId as string)
      .collection('offers')
      .add(offerData);

    // Ponteiro p/ lookup O(1) no checkout (findOffer). Best-effort: se falhar,
    // a varredura legada encontra a oferta e faz o backfill sozinha.
    await db.collection('offer_index').doc(docRef.id).set({
      companyId: req.companyId,
      projectId: req.projectId,
      productId,
      createdAt: new Date().toISOString(),
    }).catch((e: unknown) => console.error('offer_index set error:', e));

    res.status(201).json({ id: docRef.id, ...offerData });
  } catch (error) {
    console.error('Create offer error:', error);
    if (error instanceof z.ZodError) return res.status(400).json({ error: 'Invalid request', details: error.errors });
    res.status(500).json({ error: 'Failed to create offer' });
  }
});

// PUT /api/v1/offers/:id
router.put('/:id', tenantMiddleware(true), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { productId } = req.query;
    if (!productId) return res.status(400).json({ error: 'productId query param is required' });

    const data = offerSchema.partial().parse(req.body);
    const db = getDb();

    const docRef = db
      .collection('companies').doc(req.companyId!)
      .collection('projects').doc(req.projectId!)
      .collection('products').doc(productId as string)
      .collection('offers').doc(id);

    const doc = await docRef.get();
    if (!doc.exists) return res.status(404).json({ error: 'Offer not found' });

    const updateData = stripUndefined({ ...data, updatedAt: new Date().toISOString() });
    await docRef.update(updateData);

    // O ponteiro do offer_index não muda numa edição, mas o payload cacheado
    // do checkout público sim (preço, status).
    invalidatePrefix(cacheKey('checkout', id));

    res.json({ id, ...doc.data(), ...updateData });
  } catch (error) {
    console.error('Update offer error:', error);
    res.status(500).json({ error: 'Failed to update offer' });
  }
});

// DELETE /api/v1/offers/:id
router.delete('/:id', tenantMiddleware(true), validateTenantAccess(), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { productId } = req.query;
    if (!productId) return res.status(400).json({ error: 'productId query param is required' });

    const db = getDb();
    await db
      .collection('companies').doc(req.companyId!)
      .collection('projects').doc(req.projectId!)
      .collection('products').doc(productId as string)
      .collection('offers').doc(id)
      .delete();

    await db.collection('offer_index').doc(id).delete()
      .catch((e: unknown) => console.error('offer_index delete error:', e));
    invalidatePrefix(cacheKey('offeridx', id));
    invalidatePrefix(cacheKey('checkout', id));

    res.json({ success: true });
  } catch (error) {
    console.error('Delete offer error:', error);
    res.status(500).json({ error: 'Failed to delete offer' });
  }
});

export default router;
