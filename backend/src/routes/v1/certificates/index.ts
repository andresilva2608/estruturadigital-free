import { Router, Request, Response } from 'express';
import { authMiddleware } from '../../../middleware/auth';
import { getDb } from '../../../config/firebase';
import { generateSignedUrl } from '../../../config/storage';
import { publishEvent, TOPICS } from '../../../config/pubsub';

const router = Router();
router.use(authMiddleware(['admin', 'student']));

const BUCKET_FILES = process.env.GCS_BUCKET_FILES || '';

// GET /api/v1/certificates - List certificates for the current user
router.get('/', async (req: Request, res: Response) => {
  try {
    const db = getDb();
    const user = req.user!;

    let query = db.collection('certificates').orderBy('issuedAt', 'desc');

    if (user.role === 'student') {
      query = query.where('customerId', '==', user.customerId || user.id) as any;
    } else if (user.companyId) {
      query = query.where('companyId', '==', user.companyId) as any;
    }

    const snapshot = await query.limit(100).get();
    const certificates = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    res.json({ data: certificates });
  } catch (error) {
    console.error('Get certificates error:', error);
    res.status(500).json({ error: 'Failed to fetch certificates' });
  }
});

// GET /api/v1/certificates/:id/download - Download certificate PDF
router.get('/:id/download', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const db = getDb();

    const doc = await db.collection('certificates').doc(id).get();
    if (!doc.exists) {
      return res.status(404).json({ error: 'Certificate not found' });
    }

    const cert = doc.data()!;

    // Verify access
    const user = req.user!;
    if (user.role === 'student' && cert.customerId !== (user.customerId || user.id)) {
      return res.status(403).json({ error: 'Access denied' });
    }

    if (!cert.pdfStoragePath) {
      return res.status(404).json({ error: 'Certificate PDF not yet generated' });
    }

    const url = await generateSignedUrl(BUCKET_FILES, cert.pdfStoragePath, 'read', 30);
    res.json({ url, expiresIn: '30 minutes' });
  } catch (error) {
    console.error('Download certificate error:', error);
    res.status(500).json({ error: 'Failed to generate download URL' });
  }
});

// POST /api/v1/certificates/request - Request certificate generation (triggers worker)
router.post('/request', async (req: Request, res: Response) => {
  try {
    const { productId } = req.body;
    const user = req.user!;

    if (!productId) {
      return res.status(400).json({ error: 'productId is required' });
    }

    // Publish to certificate generation topic
    const messageId = await publishEvent(TOPICS.CERTIFICATES, {
      customerId: user.customerId || user.id,
      companyId: user.companyId,
      projectId: user.projectId,
      productId,
    });

    res.json({ success: true, message: 'Certificate generation requested', messageId });
  } catch (error) {
    console.error('Request certificate error:', error);
    res.status(500).json({ error: 'Failed to request certificate' });
  }
});

export default router;
