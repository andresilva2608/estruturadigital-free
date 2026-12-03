import { Router, Request, Response } from 'express';
import { getDb } from '../../../config/firebase';
import { syncAdAccount } from '../../../services/skyads-sync';

const router = Router();

// GET /api/v1/skyads/accounts
router.get('/', async (req: Request, res: Response) => {
  try {
    const companyId = req.companyId!;
    const db = getDb();
    const snapshot = await db.collection('companies').doc(companyId)
      .collection('skyads').doc('data').collection('ad_accounts')
      .orderBy('createdAt', 'desc').get();

    const accounts = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    res.json({ data: accounts });
  } catch (error) {
    console.error('Get Estrutura Digital Ads accounts error:', error);
    res.status(500).json({ error: 'Failed to fetch accounts' });
  }
});

// DELETE /api/v1/skyads/accounts/:id
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const companyId = req.companyId!;
    const { id } = req.params;
    const db = getDb();

    await db.collection('companies').doc(companyId)
      .collection('skyads').doc('data').collection('ad_accounts')
      .doc(id).delete();

    res.json({ success: true });
  } catch (error) {
    console.error('Delete Estrutura Digital Ads account error:', error);
    res.status(500).json({ error: 'Failed to delete account' });
  }
});

// POST /api/v1/skyads/accounts/:id/sync — Force sync account data
router.post('/:id/sync', async (req: Request, res: Response) => {
  try {
    const companyId = req.companyId!;
    const { id } = req.params;
    console.log(`Syncing account ${id} for company ${companyId}...`);
    const result = await syncAdAccount(companyId, id);
    console.log(`Sync complete: ${result.counts.campaigns}C, ${result.counts.adsets}AS, ${result.counts.ads}A — dominant objective: ${result.defaultObjective}`);
    res.json({
      success: true,
      counts: result.counts,
      defaultObjective: result.defaultObjective,
    });
  } catch (error: any) {
    console.error('Sync account error:', error);
    if (error?.code === 'not_found') {
      return res.status(404).json({ error: 'Account not found or token missing' });
    }
    res.status(500).json({ error: 'Failed to sync account', details: error.message });
  }
});

export default router;
