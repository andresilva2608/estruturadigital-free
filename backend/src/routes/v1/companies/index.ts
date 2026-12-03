import { Router, Request, Response } from 'express';
import { authMiddleware } from '../../../middleware/auth';
import { getDb } from '../../../config/firebase';
import { createCompanySchema, updateCompanySchema, paginationSchema } from '../../../utils/validation';
import { z } from 'zod';

const router = Router();

// GET /api/v1/companies/me - Admin can get their own company
router.get('/me', authMiddleware(['admin', 'superadmin']), async (req: Request, res: Response) => {
  try {
    const user = req.user!;
    if (!user.companyId) return res.status(400).json({ error: 'No company associated' });

    const db = getDb();
    const doc = await db.collection('companies').doc(user.companyId).get();
    if (!doc.exists) return res.status(404).json({ error: 'Company not found' });

    res.json({ id: doc.id, ...doc.data() });
  } catch (error) {
    console.error('Get my company error:', error);
    res.status(500).json({ error: 'Failed to fetch company' });
  }
});

// PUT /api/v1/companies/me - Admin can update their own company
router.put('/me', authMiddleware(['admin', 'superadmin']), async (req: Request, res: Response) => {
  try {
    const user = req.user!;
    if (!user.companyId) return res.status(400).json({ error: 'No company associated' });

    const data = updateCompanySchema.parse(req.body);
    const db = getDb();
    const docRef = db.collection('companies').doc(user.companyId);
    const doc = await docRef.get();
    if (!doc.exists) return res.status(404).json({ error: 'Company not found' });

    const updateData = { ...data, updatedAt: new Date() };
    await docRef.update(updateData);

    res.json({ id: user.companyId, ...doc.data(), ...updateData });
  } catch (error) {
    console.error('Update my company error:', error);
    if (error instanceof z.ZodError) return res.status(400).json({ error: 'Invalid request', details: error.errors });
    res.status(500).json({ error: 'Failed to update company' });
  }
});

export default router;
