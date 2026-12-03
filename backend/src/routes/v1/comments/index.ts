import { Router, Request, Response } from 'express';
import { authMiddleware } from '../../../middleware/auth';
import { tenantMiddleware, validateTenantAccess } from '../../../middleware/tenant';
import { getDb } from '../../../config/firebase';
import { paginationSchema } from '../../../utils/validation';
import { z } from 'zod';

const router = Router();
router.use(authMiddleware(['admin', 'superadmin', 'student']));

const createCommentSchema = z.object({
  lessonId: z.string().min(1),
  productId: z.string().min(1),
  content: z.string().min(1),
});

// GET /api/v1/comments
router.get('/', async (req: Request, res: Response) => {
  try {
    const { page, limit } = paginationSchema.parse(req.query);
    const { status, productId, lessonId } = req.query;
    const db = getDb();
    const user = req.user!;

    let query: FirebaseFirestore.Query = db.collection('comments');

    if (user.role === 'student') {
      query = query.where('customerId', '==', user.customerId || user.id);
    } else if (user.companyId) {
      query = query.where('companyId', '==', user.companyId);
    }

    if (status && status !== 'all') query = query.where('status', '==', status);
    if (productId) query = query.where('productId', '==', productId);
    if (lessonId) query = query.where('lessonId', '==', lessonId);

    const snapshot = await query.get();

    // Sort in memory to avoid Firestore composite index requirement
    let comments = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as any));
    comments.sort((a: any, b: any) => (b.createdAt || '').localeCompare(a.createdAt || ''));

    // Paginate in memory
    const start = (page - 1) * limit;
    const paginated = comments.slice(start, start + limit);

    res.json({ data: paginated, pagination: { page, limit, total: comments.length, totalPages: Math.ceil(comments.length / limit) } });
  } catch (error) {
    console.error('Get comments error:', error);
    res.status(500).json({ error: 'Failed to fetch comments' });
  }
});

// GET /api/v1/comments/:id
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const db = getDb();
    const doc = await db.collection('comments').doc(req.params.id).get();
    if (!doc.exists) return res.status(404).json({ error: 'Comment not found' });

    const comment = doc.data() as any;
    const user = req.user!;

    // Authorization: students see only their own; admins only within their company
    if (user.role === 'student') {
      if (comment.customerId !== (user.customerId || user.id)) {
        return res.status(404).json({ error: 'Comment not found' });
      }
    } else if (user.companyId && comment.companyId && comment.companyId !== user.companyId) {
      return res.status(404).json({ error: 'Comment not found' });
    }

    res.json({ id: doc.id, ...comment });
  } catch (error) {
    console.error('Get comment error:', error);
    res.status(500).json({ error: 'Failed to fetch comment' });
  }
});

// POST /api/v1/comments
router.post('/', async (req: Request, res: Response) => {
  try {
    const data = createCommentSchema.parse(req.body);
    const db = getDb();
    const user = req.user!;

    // Check product-level default for comment privacy
    let isPrivate = false;
    try {
      const productDoc = await db.collection('products').doc(data.productId).get();
      if (productDoc.exists) {
        isPrivate = !!(productDoc.data() as any)?.settings?.commentsPrivateByDefault;
      }
    } catch { /* non-blocking */ }

    const commentData = {
      ...data,
      customerId: user.customerId || user.id,
      customerName: user.email, // Will be enriched
      companyId: user.companyId,
      projectId: user.projectId,
      status: 'pending',
      isPrivate,
      reply: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const docRef = await db.collection('comments').add(commentData);
    res.status(201).json({ id: docRef.id, ...commentData });
  } catch (error) {
    console.error('Create comment error:', error);
    if (error instanceof z.ZodError) return res.status(400).json({ error: 'Invalid request', details: error.errors });
    res.status(500).json({ error: 'Failed to create comment' });
  }
});

// POST /api/v1/comments/:id/reply (admin only)
router.post('/:id/reply', authMiddleware(['admin', 'superadmin']), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { content } = req.body;
    if (!content) return res.status(400).json({ error: 'content is required' });

    const db = getDb();
    const docRef = db.collection('comments').doc(id);
    const doc = await docRef.get();
    if (!doc.exists) return res.status(404).json({ error: 'Comment not found' });

    const comment = doc.data() as any;
    const user = req.user!;

    if (comment.companyId && user.companyId && comment.companyId !== user.companyId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const repliedAt = new Date().toISOString();

    await docRef.update({
      reply: content,
      repliedBy: user.email,
      repliedAt,
      status: 'approved',
      updatedAt: repliedAt,
    });

    const updatedDoc = await docRef.get();
    const updatedComment = { id: updatedDoc.id, ...updatedDoc.data() };

    res.status(201).json(updatedComment);
  } catch (error) {
    console.error('Reply comment error:', error);
    res.status(500).json({ error: 'Failed to reply to comment' });
  }
});

// PUT /api/v1/comments/:id/approve
router.put('/:id/approve', authMiddleware(['admin', 'superadmin']), async (req: Request, res: Response) => {
  try {
    const db = getDb();
    await db.collection('comments').doc(req.params.id).update({
      status: 'approved',
      updatedAt: new Date().toISOString(),
    });
    res.json({ success: true });
  } catch (error) {
    console.error('Approve comment error:', error);
    res.status(500).json({ error: 'Failed to approve comment' });
  }
});

// PUT /api/v1/comments/:id — update status or isPrivate (admin only)
router.put('/:id', authMiddleware(['admin', 'superadmin']), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const db = getDb();
    const docRef = db.collection('comments').doc(id);
    const doc = await docRef.get();
    if (!doc.exists) return res.status(404).json({ error: 'Comment not found' });

    const comment = doc.data() as any;
    const user = req.user!;

    if (comment.companyId && user.companyId && comment.companyId !== user.companyId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const updates: Record<string, any> = { updatedAt: new Date().toISOString() };
    if (req.body.status !== undefined) updates.status = req.body.status;
    if (req.body.isPrivate !== undefined) updates.isPrivate = req.body.isPrivate;

    await docRef.update(updates);
    const updated = await docRef.get();
    res.json({ id: updated.id, ...updated.data() });
  } catch (error) {
    console.error('Update comment error:', error);
    res.status(500).json({ error: 'Failed to update comment' });
  }
});

// DELETE /api/v1/comments/:id
router.delete('/:id', authMiddleware(['admin', 'superadmin']), async (req: Request, res: Response) => {
  try {
    const db = getDb();
    await db.collection('comments').doc(req.params.id).delete();
    res.json({ success: true });
  } catch (error) {
    console.error('Delete comment error:', error);
    res.status(500).json({ error: 'Failed to delete comment' });
  }
});

export default router;
