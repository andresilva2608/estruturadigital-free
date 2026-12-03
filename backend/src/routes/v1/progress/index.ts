import { Router, Request, Response } from 'express';
import { authMiddleware } from '../../../middleware/auth';
import { getDb } from '../../../config/firebase';
import { publishEvent, TOPICS } from '../../../config/pubsub';

const router = Router();
router.use(authMiddleware(['admin', 'student']));

// GET /api/v1/progress - Get progress for the authenticated student
router.get('/', async (req: Request, res: Response) => {
  try {
    const db = getDb();
    const user = req.user!;
    const customerId = user.role === 'student' ? (user.customerId || user.id) : req.query.customerId as string;

    if (!customerId) return res.status(400).json({ error: 'customerId is required for admin' });

    const progressSnap = await db.collection('customers').doc(customerId)
      .collection('progress').get();

    const products = progressSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    const totalCompleted = products.reduce((sum: number, p: any) => sum + (p.completedLessons?.length || 0), 0);

    res.json({ overall: totalCompleted, products });
  } catch (error) {
    console.error('Get progress error:', error);
    res.status(500).json({ error: 'Failed to fetch progress' });
  }
});

// POST /api/v1/progress/complete - Mark a lesson as complete
router.post('/complete', authMiddleware('student'), async (req: Request, res: Response) => {
  try {
    const { lessonId, productId } = req.body;
    if (!lessonId || !productId) return res.status(400).json({ error: 'lessonId and productId are required' });

    const db = getDb();
    const customerId = req.user!.customerId || req.user!.id;

    const progressRef = db.collection('customers').doc(customerId)
      .collection('progress').doc(productId);

    const progressDoc = await progressRef.get();
    const completedLessons: string[] = progressDoc.exists
      ? (progressDoc.data()?.completedLessons || [])
      : [];

    if (!completedLessons.includes(lessonId)) {
      completedLessons.push(lessonId);
    }

    await progressRef.set({
      productId,
      completedLessons,
      lastLessonId: lessonId,
      lastAccessAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }, { merge: true });

    // Track lesson completion event
    try {
      await publishEvent(TOPICS.TRACKING, {
        type: 'lesson_complete',
        companyId: req.user!.companyId,
        projectId: req.user!.projectId,
        customerId,
        productId,
        lessonId,
        timestamp: new Date().toISOString(),
      });
    } catch (e) {
      console.warn('Failed to publish tracking event:', e);
    }

    res.json({ success: true, completedLessons });
  } catch (error) {
    console.error('Complete lesson error:', error);
    res.status(500).json({ error: 'Failed to complete lesson' });
  }
});

export default router;
