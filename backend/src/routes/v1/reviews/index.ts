import { Router, Request, Response } from 'express';
import { authMiddleware } from '../../../middleware/auth';
import { getDb } from '../../../config/firebase';
import { paginationSchema } from '../../../utils/validation';
import { z } from 'zod';

const router = Router();
router.use(authMiddleware(['admin', 'superadmin', 'student']));

const reviewSchema = z.object({
  productId: z.string().min(1),
  rating: z.number().min(1).max(5),
  content: z.string().optional().default(''),
});

// GET /api/v1/reviews
router.get('/', async (req: Request, res: Response) => {
  try {
    const { page, limit } = paginationSchema.parse(req.query);
    const { productId, status } = req.query;
    const db = getDb();
    const user = req.user!;

    let query: FirebaseFirestore.Query = db.collection('reviews');

    if (user.role === 'student') {
      query = query.where('customerId', '==', user.customerId || user.id);
    } else if (user.companyId) {
      query = query.where('companyId', '==', user.companyId);
    }

    if (productId) query = query.where('productId', '==', productId);
    if (status && status !== 'all') query = query.where('status', '==', status);

    query = query.orderBy('createdAt', 'desc').limit(limit).offset((page - 1) * limit);
    const snapshot = await query.get();

    res.json({ data: snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) });
  } catch (error) {
    console.error('Get reviews error:', error);
    res.status(500).json({ error: 'Failed to fetch reviews' });
  }
});

// POST /api/v1/reviews
router.post('/', authMiddleware('student'), async (req: Request, res: Response) => {
  try {
    const data = reviewSchema.parse(req.body);
    const db = getDb();
    const user = req.user!;

    // Check for existing review
    const existing = await db.collection('reviews')
      .where('customerId', '==', user.customerId || user.id)
      .where('productId', '==', data.productId)
      .limit(1).get();

    if (!existing.empty) {
      return res.status(400).json({ error: 'You have already reviewed this product' });
    }

    const reviewData = {
      ...data,
      customerId: user.customerId || user.id,
      customerName: user.email,
      companyId: user.companyId,
      projectId: user.projectId,
      status: 'pending',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const docRef = await db.collection('reviews').add(reviewData);
    res.status(201).json({ id: docRef.id, ...reviewData });
  } catch (error) {
    console.error('Create review error:', error);
    if (error instanceof z.ZodError) return res.status(400).json({ error: 'Invalid request', details: error.errors });
    res.status(500).json({ error: 'Failed to create review' });
  }
});

// PUT /api/v1/reviews/:id/status (admin approve/reject)
router.put('/:id/status', authMiddleware(['admin', 'superadmin']), async (req: Request, res: Response) => {
  try {
    const { status } = req.body;
    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'Status must be approved or rejected' });
    }

    const db = getDb();
    await db.collection('reviews').doc(req.params.id).update({
      status,
      updatedAt: new Date().toISOString(),
    });

    res.json({ success: true });
  } catch (error) {
    console.error('Update review status error:', error);
    res.status(500).json({ error: 'Failed to update review' });
  }
});

export default router;
